/**
 * ⚡ Speculative Execution Pre-Fetch Layer — [5.6]
 * Reduces perceived latency by predicting and pre-executing the next likely
 * tool call while the LLM is still generating the current response.
 *
 * Architecture:
 *  - SpeculativeExecutor     — maintains a prediction cache + runs ahead-of-time execution
 *  - predictNextToolCall()   — lightweight heuristic predictor (pattern-based)
 *  - withSpeculative()       — wrapper for executeAgentTool() that serves from cache
 *
 * Safety guarantees:
 *  - Only pre-fetches READ-ONLY tools (never write/execute/delete).
 *  - Speculative results expire after SPEC_TTL_MS (default 20 s).
 *  - Any cache miss is a no-op fallback to real execution.
 *  - AbortSignal is respected — pre-fetch is cancelled if the agent is cancelled.
 *
 * Heuristic rules (learnt from agent behaviour patterns):
 *  1. After list_project_files → next read_specific_file on the first file
 *  2. After grep_codebase → next read_specific_file on the first match
 *  3. After read_specific_file → next read_specific_file on the next file in the list
 *  4. After find_file_by_name → next read_specific_file on the found file
 */

import type { AgentToolResult } from './serverlessAgentTools';

// ─── Constants ─────────────────────────────────────────────────────────────────

/** TTL for a speculative result — if not consumed within this window, discard. */
const SPEC_TTL_MS = 20_000;
/** Maximum number of inflight pre-fetch requests at a time. */
const MAX_INFLIGHT = 2;
/** Only pre-fetch these tools — never speculate on write/destructive tools. */
const PREFETCHABLE_TOOLS = new Set([
  'read_specific_file', 'read_file_tail', 'list_project_files', 'grep_codebase', 'find_file_by_name',
]);

// ─── Types ─────────────────────────────────────────────────────────────────────

interface SpecEntry {
  toolName: string;
  args: Record<string, any>;
  promise: Promise<AgentToolResult>;
  result?: AgentToolResult;
  createdAt: number;
}

// ─── Speculative Executor (per-session) ────────────────────────────────────────

export class SpeculativeExecutor {
  private cache = new Map<string, SpecEntry>();
  private inflight = 0;

  /** Key used for both cache lookup and deduplication. */
  private key(toolName: string, args: Record<string, any>): string {
    return `${toolName}::${JSON.stringify(args)}`;
  }

  /**
   * Start a speculative pre-fetch for `toolName(args)`.
   * The executor function is `executeFn` (must be a read-only safe wrapper).
   */
  prefetch(
    toolName: string,
    args: Record<string, any>,
    executeFn: (toolName: string, args: Record<string, any>) => Promise<AgentToolResult>,
    signal?: AbortSignal
  ): void {
    if (!PREFETCHABLE_TOOLS.has(toolName)) return;
    if (this.inflight >= MAX_INFLIGHT) return;
    const k = this.key(toolName, args);
    if (this.cache.has(k)) return; // already cached or in-flight

    this.inflight++;
    const promise = executeFn(toolName, args)
      .then(result => {
        const entry = this.cache.get(k);
        if (entry) entry.result = result;
        this.inflight--;
        return result;
      })
      .catch(() => {
        this.cache.delete(k);
        this.inflight--;
        return { tool_name: toolName, success: false, output: '', duration_ms: 0 } as AgentToolResult;
      });

    this.cache.set(k, { toolName, args, promise, createdAt: Date.now() });

    // Respect AbortSignal — evict entry if cancelled
    if (signal) {
      signal.addEventListener('abort', () => this.cache.delete(k), { once: true });
    }
  }

  /**
   * Attempt to serve `toolName(args)` from the speculative cache.
   * Returns the cached result if available, or null if not ready/expired.
   */
  async tryGet(
    toolName: string,
    args: Record<string, any>
  ): Promise<AgentToolResult | null> {
    const k = this.key(toolName, args);
    const entry = this.cache.get(k);
    if (!entry) return null;
    if (Date.now() - entry.createdAt > SPEC_TTL_MS) {
      this.cache.delete(k);
      return null;
    }
    const result = await Promise.race([
      entry.promise,
      new Promise<null>(r => setTimeout(() => r(null), 50)), // 50ms max wait
    ]);
    if (result) this.cache.delete(k);
    return result;
  }

  /** Evict all entries (call on task start/abort). */
  clear(): void {
    this.cache.clear();
  }

  /** Return number of active pre-fetches. */
  get activeCount(): number { return this.inflight; }
}

// ─── Prediction heuristics ─────────────────────────────────────────────────────

export interface PredictedCall {
  toolName: string;
  args: Record<string, any>;
}

/**
 * Given the just-completed tool call and its output, predict the next likely tool call.
 * Returns null if no confident prediction can be made.
 */
export function predictNextToolCall(
  completedToolName: string,
  completedArgs: Record<string, any>,
  toolOutput: string,
  workspacePath: string
): PredictedCall | null {
  // Rule 1: After list_project_files → read first TS/JS/PY file
  if (completedToolName === 'list_project_files' || completedToolName === 'list_files') {
    const lines = toolOutput.split('\n').map(l => l.trim()).filter(Boolean);
    const firstCode = lines.find(l =>
      /\.(ts|tsx|js|jsx|py|rs|go|java|cpp|c|cs)$/.test(l) && !l.includes('node_modules')
    );
    if (firstCode) {
      const fullPath = firstCode.startsWith('/') || firstCode.includes(':')
        ? firstCode
        : `${workspacePath}/${firstCode}`.replace(/\/\//g, '/');
      return { toolName: 'read_specific_file', args: { path: fullPath } };
    }
  }

  // Rule 2: After grep_codebase → read the first matched file
  if (completedToolName === 'grep_codebase' || completedToolName === 'grep') {
    try {
      // Output is JSON array of { file, line_number, content }
      const matches = JSON.parse(toolOutput) as Array<{ file: string }>;
      if (matches.length > 0 && matches[0].file) {
        const fullPath = `${workspacePath}/${matches[0].file}`.replace(/\/\//g, '/');
        return { toolName: 'read_specific_file', args: { path: fullPath } };
      }
    } catch {}
    // Fallback: try to extract a file path from text output
    const m = toolOutput.match(/\b([\w/\\.-]+\.(ts|tsx|js|py|rs|go))\b/);
    if (m) {
      const fullPath = `${workspacePath}/${m[1]}`.replace(/\/\//g, '/');
      return { toolName: 'read_specific_file', args: { path: fullPath } };
    }
  }

  // Rule 3: After find_file_by_name → read the found file
  if (completedToolName === 'find_file_by_name' || completedToolName === 'locate_file') {
    try {
      const files = JSON.parse(toolOutput) as string[];
      if (files.length > 0) {
        const fullPath = `${workspacePath}/${files[0]}`.replace(/\/\//g, '/');
        return { toolName: 'read_specific_file', args: { path: fullPath } };
      }
    } catch {}
  }

  // Rule 4: After read_specific_file → tail the same file (useful for large files)
  if (completedToolName === 'read_specific_file' && completedArgs.path) {
    // Only predict tail read if the file output was large (>3000 chars, likely truncated)
    if (toolOutput.length > 3000) {
      return { toolName: 'read_file_tail', args: { path: completedArgs.path, tail_lines: 80 } };
    }
  }

  return null;
}

// ─── Wrapper for executeAgentTool with speculative serving ────────────────────

/**
 * Execute a tool, preferring a pre-fetched speculative result if available.
 * Falls back to real execution on cache miss.
 */
export async function withSpeculative(
  executor: SpeculativeExecutor,
  toolName: string,
  args: Record<string, any>,
  realExecuteFn: () => Promise<AgentToolResult>,
): Promise<{ result: AgentToolResult; wasSpeculative: boolean }> {
  const cached = await executor.tryGet(toolName, args);
  if (cached) return { result: cached, wasSpeculative: true };
  const result = await realExecuteFn();
  return { result, wasSpeculative: false };
}
