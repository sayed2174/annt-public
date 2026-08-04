/**
 * 🔌 Serverless MCP Tool-Server Bridge — [5.1]
 * Model Context Protocol (MCP) integration layer for the DevAgent.
 *
 * Architecture:
 *  - MCPToolServer  — configuration record for an external MCP server endpoint
 *  - MCPToolRegistry— singleton that manages all registered servers + their tools
 *  - callMCPTool()  — uniform dispatcher invoked by executeAgentTool() for mcp:* tools
 *
 * MCP servers are configured via localStorage key "awms-mcp-servers" (JSON array).
 * Each server defines its base_url and the list of tools it exposes.
 * The DevAgent system prompt is augmented dynamically with registered MCP tools.
 *
 * Wire-format: POST {base_url}/call  → { tool: string, arguments: Record<string,any> }
 *              Response: { result: any, error?: string }
 */

import type { AgentToolResult } from './serverlessAgentTools';

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface MCPToolParam {
  name: string;
  type: string;
  description: string;
  required?: boolean;
}

export interface MCPToolSchema {
  name: string;
  description: string;
  parameters: MCPToolParam[];
}

export interface MCPToolServer {
  id: string;
  name: string;
  base_url: string;
  enabled: boolean;
  auth_token?: string;
  /** Tools exposed by this server (populated on first fetchTools() call) */
  tools: MCPToolSchema[];
  last_fetched?: string;
}

// ─── Registry ──────────────────────────────────────────────────────────────────

const MCP_STORAGE_KEY = 'awms-mcp-servers';

function loadServers(): MCPToolServer[] {
  try {
    const s = localStorage.getItem(MCP_STORAGE_KEY);
    return s ? JSON.parse(s) : [];
  } catch { return []; }
}

function saveServers(servers: MCPToolServer[]): void {
  try { localStorage.setItem(MCP_STORAGE_KEY, JSON.stringify(servers)); } catch {}
}

class MCPToolRegistry {
  private servers: MCPToolServer[] = loadServers();

  // ─── Server management ─────────────────────────────────────────────────────

  getServers(): MCPToolServer[] { return this.servers; }

  addServer(server: Omit<MCPToolServer, 'tools' | 'last_fetched'>): MCPToolServer {
    const entry: MCPToolServer = { ...server, tools: [], last_fetched: undefined };
    // Replace if same id exists, otherwise append
    const idx = this.servers.findIndex(s => s.id === server.id);
    if (idx >= 0) this.servers[idx] = entry;
    else this.servers.push(entry);
    saveServers(this.servers);
    return entry;
  }

  removeServer(id: string): void {
    this.servers = this.servers.filter(s => s.id !== id);
    saveServers(this.servers);
  }

  updateServer(id: string, patch: Partial<MCPToolServer>): void {
    const idx = this.servers.findIndex(s => s.id === id);
    if (idx >= 0) {
      this.servers[idx] = { ...this.servers[idx], ...patch };
      saveServers(this.servers);
    }
  }

  // ─── Tool discovery ────────────────────────────────────────────────────────

  /** Fetch the /tools endpoint from a server and update the registry. */
  async fetchTools(serverId: string): Promise<MCPToolSchema[]> {
    const srv = this.servers.find(s => s.id === serverId);
    if (!srv) throw new Error(`MCP server "${serverId}" not found.`);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (srv.auth_token) headers['Authorization'] = `Bearer ${srv.auth_token}`;
    const res = await fetch(`${srv.base_url}/tools`, { method: 'GET', headers });
    if (!res.ok) throw new Error(`MCP /tools returned ${res.status}`);
    const data = await res.json();
    const tools: MCPToolSchema[] = Array.isArray(data.tools) ? data.tools : Array.isArray(data) ? data : [];
    this.updateServer(serverId, { tools, last_fetched: new Date().toISOString() });
    return tools;
  }

  /** Fetch tools from ALL enabled servers (best-effort, ignores individual failures). */
  async refreshAllTools(): Promise<void> {
    const enabled = this.servers.filter(s => s.enabled);
    await Promise.allSettled(enabled.map(s => this.fetchTools(s.id)));
  }

  // ─── Dynamic tool list for LLM system prompt ──────────────────────────────

  /** Returns tool definitions for ALL registered tools across enabled servers. */
  getToolDescriptions(): string {
    const lines: string[] = [];
    for (const srv of this.servers) {
      if (!srv.enabled || srv.tools.length === 0) continue;
      for (const tool of srv.tools) {
        const paramList = tool.parameters.map(p => `${p.name}(${p.type})${p.required ? '*' : ''}: ${p.description}`).join(', ');
        lines.push(`- mcp:${srv.id}:${tool.name} — [MCP:${srv.name}] ${tool.description}. Params: ${paramList || 'none'}`);
      }
    }
    return lines.length > 0 ? lines.join('\n') : '';
  }

  /** Find which server owns a given qualified tool name (mcp:<serverId>:<toolName>). */
  resolveServerAndTool(qualifiedName: string): { server: MCPToolServer; toolName: string } | null {
    // Format: mcp:<serverId>:<toolName>
    const parts = qualifiedName.split(':');
    if (parts.length < 3 || parts[0] !== 'mcp') return null;
    const serverId = parts[1];
    const toolName = parts.slice(2).join(':'); // support colons in tool names
    const server = this.servers.find(s => s.id === serverId && s.enabled);
    return server ? { server, toolName } : null;
  }
}

/** Singleton registry — shared across the entire app. */
export const mcpRegistry = new MCPToolRegistry();

// ─── Call dispatcher ────────────────────────────────────────────────────────────

/**
 * Invoke an MCP tool via its server's HTTP endpoint.
 * Qualified name format: `mcp:<serverId>:<toolName>`
 */
export async function callMCPTool(
  qualifiedName: string,
  toolArgs: Record<string, any>
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const resolved = mcpRegistry.resolveServerAndTool(qualifiedName);
  if (!resolved) {
    return {
      tool_name: qualifiedName,
      success: false,
      output: '',
      error: `MCP tool "${qualifiedName}" could not be resolved. Check server registration.`,
      duration_ms: Date.now() - t0,
    };
  }

  const { server, toolName } = resolved;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (server.auth_token) headers['Authorization'] = `Bearer ${server.auth_token}`;

  try {
    const res = await fetch(`${server.base_url}/call`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ tool: toolName, arguments: toolArgs }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        tool_name: qualifiedName,
        success: false,
        output: '',
        error: data.error ?? `MCP server returned HTTP ${res.status}`,
        duration_ms: Date.now() - t0,
      };
    }

    const output = typeof data.result === 'string'
      ? data.result
      : JSON.stringify(data.result, null, 2);

    return {
      tool_name: qualifiedName,
      success: true,
      output,
      duration_ms: Date.now() - t0,
    };
  } catch (e: any) {
    return {
      tool_name: qualifiedName,
      success: false,
      output: '',
      error: `MCP network error: ${e.message}`,
      duration_ms: Date.now() - t0,
    };
  }
}

// ─── Convenience helpers ────────────────────────────────────────────────────────

/** Return true if the tool name is an MCP-qualified name. */
export function isMCPTool(toolName: string): boolean {
  return toolName.startsWith('mcp:');
}
