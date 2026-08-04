/**
 * 🛠️ Serverless Agent Tools Suite — Full Autonomous Dev Agent Engine
 * 100% Client-side execution via Tauri Rust native commands and Web APIs.
 *
 * Phase 5 additions:
 *  - [5.1] MCP tool routing (mcp:* names dispatched via serverlessMCPBridge)
 *  - [5.3] Git-aware tools (git_smart_commit, git_get_diff, git_get_status, git_get_log, git_stage_files)
 *  - [5.4] UI automation tools (ui_open_preview, ui_close_preview, ui_list_windows, ui_eval_in_window)
 */

import { invoke } from '@tauri-apps/api/core';
import { appendToolLog } from './serverlessDevAgent';
// [5.1] MCP bridge
import { callMCPTool, isMCPTool } from './serverlessMCPBridge';
// [5.3] Git-aware agent
import {
  gitSmartCommit, gitGetDiff, gitGetStatus, gitGetLog, gitStageFiles,
  GIT_TOOL_DEFINITIONS,
} from './serverlessGitAgent';
// [5.4] UI automation
import {
  uiOpenPreview, uiClosePreview, uiListWindows, uiEvalInWindow,
  UI_AUTOMATION_TOOL_DEFINITIONS,
} from './serverlessUIAutomation';

export interface AgentToolResult {
  tool_name: string;
  success: boolean;
  output: string;
  error?: string;
  duration_ms: number;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, { type: string; description: string }>;
    required?: string[];
  };
}

export const SERVERLESS_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'list_project_files',
    description: 'Recursively lists all workspace project files and directories ignoring node_modules, git, and build outputs.',
    parameters: {
      type: 'object',
      properties: { workspace_path: { type: 'string', description: 'Workspace root directory path' } }
    }
  },
  {
    name: 'read_specific_file',
    description: 'Reads precise content of a file with optional 1-indexed start_line and end_line parameters.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        start_line: { type: 'string', description: 'Optional starting line number (1-based)' },
        end_line: { type: 'string', description: 'Optional ending line number (1-based)' }
      },
      required: ['path']
    }
  },
  {
    name: 'read_file_tail',
    description: 'Reads the last N lines of a specified file (useful for viewing terminal logs or recent outputs).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        tail_lines: { type: 'string', description: 'Number of lines from end of file (default 100)' }
      },
      required: ['path']
    }
  },
  {
    name: 'grep_codebase',
    description: 'Searches for a text pattern or regex query across all codebase files in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Text pattern or regex to search for' },
        is_regex: { type: 'string', description: 'Set to "true" for regular expressions' },
        workspace_path: { type: 'string', description: 'Workspace path (optional)' }
      },
      required: ['query']
    }
  },
  {
    name: 'find_file_by_name',
    description: 'Finds workspace files matching a name pattern or wildcard.',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'File name pattern to search for' },
        workspace_path: { type: 'string', description: 'Workspace path (optional)' }
      },
      required: ['pattern']
    }
  },
  {
    name: 'edit_file',
    description: 'Creates or updates a file with full text content. Auto-creates parent directories as needed.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        content: { type: 'string', description: 'Complete file text content' }
      },
      required: ['path', 'content']
    }
  },
  {
    name: 'replace_lines',
    description: 'Replaces a specific range of lines in a file with new replacement content.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        start_line: { type: 'string', description: 'Starting line number (1-based)' },
        end_line: { type: 'string', description: 'Ending line number (1-based)' },
        replacement_content: { type: 'string', description: 'Replacement text' }
      },
      required: ['path', 'start_line', 'end_line', 'replacement_content']
    }
  },
  {
    name: 'search_and_replace',
    description: 'Searches for a target string in a file and replaces all occurrences with replacement string.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        target: { type: 'string', description: 'Exact string to match' },
        replacement: { type: 'string', description: 'Replacement string' }
      },
      required: ['path', 'target', 'replacement']
    }
  },
  {
    name: 'get_file_organizer_tools',
    description: 'Provides clean folder scaffolding templates and structural organization recommendations.',
    parameters: {
      type: 'object',
      properties: { project_type: { type: 'string', description: 'Type of project (e.g. react, node, python, tauri)' } }
    }
  },
  {
    name: 'read_file_lines',
    description: 'Reads specific line ranges from a file.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        start_line: { type: 'string', description: 'Starting line number' },
        end_line: { type: 'string', description: 'Ending line number' }
      },
      required: ['path']
    }
  },
  {
    name: 'execute_terminal_command',
    description: 'Executes a non-interactive terminal command (e.g. npm install, cargo build, npx, git, python).',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Shell command string to execute' },
        working_dir: { type: 'string', description: 'Working directory path (optional)' }
      },
      required: ['command']
    }
  },
  {
    name: 'search_web',
    description: 'Searches the web for documentation, solutions, packages, or error resolutions.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Web search query' } },
      required: ['query']
    }
  },
  {
    name: 'fetch_url_content',
    description: 'Fetches content from a documentation or web page URL and converts it into clean readable text.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Target HTTP/HTTPS URL' } },
      required: ['url']
    }
  },
  {
    name: 'search_github_repos',
    description: 'Searches GitHub repositories for open-source reference implementations.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Repository topic or feature query' } },
      required: ['query']
    }
  },
  {
    name: 'get_pypi_package_info',
    description: 'Fetches metadata and package details from PyPI registry.',
    parameters: {
      type: 'object',
      properties: { package_name: { type: 'string', description: 'PyPI package name (e.g. fastapi, pydantic)' } },
      required: ['package_name']
    }
  },
  {
    name: 'get_npm_package_info',
    description: 'Fetches version and dependency details for an NPM package.',
    parameters: {
      type: 'object',
      properties: { package_name: { type: 'string', description: 'NPM package name (e.g. react, tailwindcss)' } },
      required: ['package_name']
    }
  },
  {
    name: 'check_package_vulnerabilities',
    description: 'Queries OSV database for security advisories on a package.',
    parameters: {
      type: 'object',
      properties: { package_name: { type: 'string', description: 'Package name to check' } },
      required: ['package_name']
    }
  },
  {
    name: 'ast_get_symbols',
    description: 'Extracts function, class, interface, type, and variable definitions from a source file — returns name, kind, and line number.',
    parameters: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Source file path to extract symbols from' } },
      required: ['path']
    }
  },
  {
    name: 'apply_patch',
    description: 'Applies a GNU unified diff patch to a file. Safer than full rewrites for targeted code modifications.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Target file path' },
        patch: { type: 'string', description: 'Unified diff patch string (@@-header format)' }
      },
      required: ['path', 'patch']
    }
  },
  {
    name: 'run_tests',
    description: 'Auto-detects test framework (vitest, jest, pytest, cargo) and runs tests in the workspace. Returns pass/fail status and output.',
    parameters: {
      type: 'object',
      properties: {
        working_dir: { type: 'string', description: 'Workspace directory to run tests in' },
        test_filter: { type: 'string', description: 'Optional test name filter pattern' }
      },
      required: ['working_dir']
    }
  },
  {
    name: 'task_complete',
    description: 'Signals that all project files are written, syntax is verified, and the autonomous task is completed.',
    parameters: {
      type: 'object',
      properties: { summary: { type: 'string', description: 'Completion summary of all features implemented' } },
      required: ['summary']
    }
  }
];

/** [5.3][5.4] Extended tool definitions — merged at runtime */
const EXTENDED_TOOL_DEFINITIONS: ToolDefinition[] = [
  ...(GIT_TOOL_DEFINITIONS as unknown as ToolDefinition[]),
  ...(UI_AUTOMATION_TOOL_DEFINITIONS as unknown as ToolDefinition[]),
];

export function getFormattedToolPromptList(): string {
  const allTools = [...SERVERLESS_TOOL_DEFINITIONS, ...EXTENDED_TOOL_DEFINITIONS];
  return allTools.map(t =>
    `- **${t.name}**: ${t.description}\n  Parameters: ${JSON.stringify(t.parameters.properties)}`
  ).join('\n');
}

/** Helper: Clean HTML entities in search snippets */
function decodeHTMLEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]*>/g, '');
}

/** Helper: Format byte sizes into human readable units */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const serverlessAgentTools = {
  /** 📂 List Project Files */
  listProjectFiles: async (workspacePath: string = '.'): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await invoke<{ files: any[]; total_files: number }>('dev_scan_workspace', { workspacePath });
      if (!res.files || res.files.length === 0) {
        return { tool_name: 'list_project_files', success: true, output: `Workspace "${workspacePath}" is empty or has no project files.`, duration_ms: Date.now() - t0 };
      }
      const filesList = res.files.slice(0, 150).map(f => `${f.is_dir ? '📁' : '📄'} ${f.relative_path} (${formatBytes(f.size_bytes)})`).join('\n');
      return { tool_name: 'list_project_files', success: true, output: `📂 Project Files (${res.total_files} files):\n${filesList}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'list_project_files', success: false, output: '', error: `Failed to list files: ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 📄 Read Specific File */
  readSpecificFile: async (path: string, startLine?: number, endLine?: number): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const content = await invoke<string>('dev_read_specific_file', { path, startLine: startLine || null, endLine: endLine || null });
      return { tool_name: 'read_specific_file', success: true, output: `📄 Content of "${path}":\n\`\`\`\n${content}\n\`\`\``, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'read_specific_file', success: false, output: '', error: `Failed to read file "${path}": ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 📄 Read File Tail */
  readFileTail: async (path: string, tailLines = 100): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const content = await invoke<string>('dev_read_file_tail', { path, tailLines });
      return { tool_name: 'read_file_tail', success: true, output: `📄 Tail (${tailLines} lines) of "${path}":\n\`\`\`\n${content}\n\`\`\``, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'read_file_tail', success: false, output: '', error: `Failed to read tail of "${path}": ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 🔍 Grep Codebase */
  grepCodebase: async (query: string, isRegex = false, workspacePath: string = '.'): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const matches = await invoke<any[]>('dev_grep_codebase', { workspacePath, query, isRegex });
      if (!matches || matches.length === 0) {
        return { tool_name: 'grep_codebase', success: true, output: `No matches found for "${query}".`, duration_ms: Date.now() - t0 };
      }
      const formatted = matches.map(m => `${m.file}:${m.line_number} -> ${m.content}`).join('\n');
      return { tool_name: 'grep_codebase', success: true, output: `🔍 Search results for "${query}" (${matches.length} matches):\n${formatted}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'grep_codebase', success: false, output: '', error: `Grep failed: ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 🔎 Find File By Name */
  findFileByName: async (pattern: string, workspacePath: string = '.'): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const files = await invoke<string[]>('dev_find_file_by_name', { workspacePath, pattern });
      if (!files || files.length === 0) {
        return { tool_name: 'find_file_by_name', success: true, output: `No files found matching pattern "${pattern}".`, duration_ms: Date.now() - t0 };
      }
      return { tool_name: 'find_file_by_name', success: true, output: `🔎 Files matching "${pattern}":\n${files.join('\n')}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'find_file_by_name', success: false, output: '', error: `Find failed: ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** ✏️ Edit File */
  editFile: async (path: string, content: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      await invoke<boolean>('dev_write_file_native', { payload: { path, content, create_dirs: true } });
      const lineCount = content.split('\n').length;
      return { tool_name: 'edit_file', success: true, output: `✅ Successfully saved file: ${path} (${lineCount} lines, ${formatBytes(content.length)})`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'edit_file', success: false, output: '', error: `Failed to write file "${path}": ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** ✂️ Replace Lines */
  replaceLines: async (path: string, startLine: number, endLine: number, replacementContent: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      await invoke<boolean>('dev_replace_lines', { path, startLine, endLine, replacementContent });
      return { tool_name: 'replace_lines', success: true, output: `✅ Successfully replaced lines ${startLine}-${endLine} in "${path}".`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'replace_lines', success: false, output: '', error: `Failed to replace lines in "${path}": ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 🔄 Search And Replace */
  searchAndReplace: async (path: string, target: string, replacement: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const count = await invoke<number>('dev_search_and_replace', { path, target, replacement });
      return { tool_name: 'search_and_replace', success: true, output: `✅ Replaced ${count} occurrences of target string in "${path}".`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'search_and_replace', success: false, output: '', error: `Search & replace failed for "${path}": ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 📁 Get File Organizer Tools */
  getFileOrganizerTools: async (projectType = 'react'): Promise<AgentToolResult> => {
    const t0 = Date.now();
    const structure = `📁 Recommended Workspace Structure for "${projectType}":
- /src
  - /components (Reusable UI components)
  - /hooks (Custom state & logic hooks)
  - /services (API & backend connectors)
  - /types (TypeScript types & interfaces)
  - /utils (Utility functions & helpers)
- package.json
- tsconfig.json
- vite.config.ts`;
    return { tool_name: 'get_file_organizer_tools', success: true, output: structure, duration_ms: Date.now() - t0 };
  },

  /** ⚡ Execute Terminal Command */
  executeTerminalCommand: async (command: string, workingDir: string = '.'): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await invoke<{ stdout: string; stderr: string; exit_code: number }>('dev_execute_terminal_command', { workingDir, command });
      const statusStr = res.exit_code === 0 ? 'SUCCESS' : `FAILED (Exit code ${res.exit_code})`;
      const output = `🖥️ Terminal Command: \`${command}\` [${statusStr}]\nSTDOUT:\n${res.stdout || '(empty)'}\nSTDERR:\n${res.stderr || '(empty)'}`;
      return { tool_name: 'execute_terminal_command', success: res.exit_code === 0, output, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'execute_terminal_command', success: false, output: '', error: `Command execution error: ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 🌐 Search Web */
  searchWeb: async (query: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const results: string[] = [];
      try {
        const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
        const res = await fetch(ddgUrl);
        const data = await res.json();
        if (data.AbstractText) {
          results.push(`[DuckDuckGo] ${data.Heading || query}: ${decodeHTMLEntities(data.AbstractText)}`);
        }
      } catch {}

      try {
        const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
        const res = await fetch(wikiUrl);
        const data = await res.json();
        if (data?.query?.search) {
          data.query.search.slice(0, 3).forEach((item: any) => {
            results.push(`[Wiki: ${item.title}] ${decodeHTMLEntities(item.snippet)}`);
          });
        }
      } catch {}

      const output = results.length > 0 ? results.join('\n\n') : `Search completed for "${query}".`;
      return { tool_name: 'search_web', success: true, output, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'search_web', success: false, output: '', error: e.message || String(e), duration_ms: Date.now() - t0 };
    }
  },

  /** 🌐 Fetch URL Content */
  fetchUrlContent: async (url: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const content = await invoke<string>('dev_fetch_url_content', { url });
      return { tool_name: 'fetch_url_content', success: true, output: `🌐 Content from "${url}":\n${content}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'fetch_url_content', success: false, output: '', error: `Failed to fetch URL: ${e.message || String(e)}`, duration_ms: Date.now() - t0 };
    }
  },

  /** 🐙 Search GitHub Repos */
  searchGithubRepos: async (query: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=5`);
      const data = await res.json();
      if (!data.items || data.items.length === 0) {
        return { tool_name: 'search_github_repos', success: true, output: `No GitHub repositories found for "${query}".`, duration_ms: Date.now() - t0 };
      }
      const repos = data.items.map((r: any) => `- ⭐ ${r.full_name} (${r.stargazers_count} stars): ${r.description} [${r.html_url}]`).join('\n');
      return { tool_name: 'search_github_repos', success: true, output: `🐙 GitHub Repositories for "${query}":\n${repos}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'search_github_repos', success: false, output: '', error: e.message || String(e), duration_ms: Date.now() - t0 };
    }
  },

  /** 📦 Get PyPI Package Info */
  getPypiPackageInfo: async (packageName: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await fetch(`https://pypi.org/pypi/${encodeURIComponent(packageName)}/json`);
      if (!res.ok) {
        return { tool_name: 'get_pypi_package_info', success: false, output: '', error: `PyPI package "${packageName}" not found.`, duration_ms: Date.now() - t0 };
      }
      const data = await res.json();
      const info = data.info;
      const summary = `📦 PyPI Package: ${info.name} (v${info.version})\nSummary: ${info.summary}\nLicense: ${info.license}\nHomepage: ${info.home_page || info.project_url}`;
      return { tool_name: 'get_pypi_package_info', success: true, output: summary, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'get_pypi_package_info', success: false, output: '', error: e.message || String(e), duration_ms: Date.now() - t0 };
    }
  },

  /** 📦 Get NPM Package Info */
  getNpmPackageInfo: async (packageName: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}`);
      if (!res.ok) {
        return { tool_name: 'get_npm_package_info', success: false, output: '', error: `NPM package "${packageName}" not found.`, duration_ms: Date.now() - t0 };
      }
      const data = await res.json();
      const latestVersion = data['dist-tags']?.latest || 'unknown';
      const description = data.description || '';
      const summary = `📦 NPM Package: ${data.name} (v${latestVersion})\nDescription: ${description}\nLicense: ${data.license || 'N/A'}`;
      return { tool_name: 'get_npm_package_info', success: true, output: summary, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'get_npm_package_info', success: false, output: '', error: e.message || String(e), duration_ms: Date.now() - t0 };
    }
  },

  /** 🔒 Check Package Vulnerabilities */
  checkPackageVulnerabilities: async (packageName: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    try {
      const res = await fetch('https://api.osv.dev/v1/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ package: { name: packageName } })
      });
      const data = await res.json();
      if (!data.vulns || data.vulns.length === 0) {
        return { tool_name: 'check_package_vulnerabilities', success: true, output: `✅ No known OSV vulnerabilities found for package "${packageName}".`, duration_ms: Date.now() - t0 };
      }
      const vulns = data.vulns.slice(0, 5).map((v: any) => `- ⚠️ [${v.id}] ${v.summary || 'Vulnerability reported'}`).join('\n');
      return { tool_name: 'check_package_vulnerabilities', success: true, output: `🔒 Vulnerability Advisories for "${packageName}":\n${vulns}`, duration_ms: Date.now() - t0 };
    } catch (e: any) {
      return { tool_name: 'check_package_vulnerabilities', success: false, output: '', error: e.message || String(e), duration_ms: Date.now() - t0 };
    }
  },

  /** ✅ Task Complete Signal */
  taskComplete: async (summary: string): Promise<AgentToolResult> => {
    const t0 = Date.now();
    return {
      tool_name: 'task_complete',
      success: true,
      output: `🎉 TASK COMPLETE SUCCESS: ${summary}`,
      duration_ms: Date.now() - t0
    };
  }
};

/** Universal Agent Tool Dispatcher with Robust Alias Normalization */
export async function executeAgentTool(
  sessionId: string,
  agentId: string,
  workerType: string,
  toolName: string,
  rawToolArgs: Record<string, any>,
  workspacePath: string = '.'
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const toolArgs = rawToolArgs || {};
  const pathArg = toolArgs.path || toolArgs.file || toolArgs.file_path || toolArgs.filepath || toolArgs.filename || toolArgs.dir || toolArgs.directory || '';
  const contentArg = toolArgs.content || toolArgs.code || toolArgs.text || toolArgs.body || toolArgs.data || '';
  const queryArg = toolArgs.query || toolArgs.q || toolArgs.search || toolArgs.pattern || toolArgs.term || '';
  const startLineArg = parseInt(toolArgs.start_line || toolArgs.startLine || toolArgs.from_line || '0', 10);
  const endLineArg = parseInt(toolArgs.end_line || toolArgs.endLine || toolArgs.to_line || '0', 10);
  const tailLinesArg = parseInt(toolArgs.tail_lines || toolArgs.tailLines || toolArgs.n || '100', 10);
  const wsPathArg = toolArgs.workspace_path || toolArgs.workspacePath || toolArgs.working_dir || workspacePath || '.';

  let result: AgentToolResult;

  switch (toolName.toLowerCase().trim()) {
    case 'list_project_files':
    case 'list_files':
    case 'list_directory':
    case 'list_dir':
      result = await serverlessAgentTools.listProjectFiles(wsPathArg);
      break;

    case 'read_specific_file':
    case 'read_file_lines':
    case 'read_file':
    case 'readfile':
      result = await serverlessAgentTools.readSpecificFile(pathArg, startLineArg, endLineArg);
      break;

    case 'read_file_tail':
    case 'read_tail':
      result = await serverlessAgentTools.readFileTail(pathArg, tailLinesArg);
      break;

    case 'grep_codebase':
    case 'grep':
    case 'search_codebase':
      result = await serverlessAgentTools.grepCodebase(queryArg, toolArgs.is_regex === 'true' || toolArgs.is_regex === true, wsPathArg);
      break;

    case 'find_file_by_name':
    case 'find_file':
    case 'locate_file':
      result = await serverlessAgentTools.findFileByName(toolArgs.pattern || queryArg, wsPathArg);
      break;

    case 'edit_file':
    case 'write_file':
    case 'save_file':
      result = await serverlessAgentTools.editFile(pathArg, contentArg);
      break;

    case 'replace_lines':
      result = await serverlessAgentTools.replaceLines(pathArg, startLineArg, endLineArg, toolArgs.replacement_content || toolArgs.replacement || '');
      break;

    case 'search_and_replace':
      result = await serverlessAgentTools.searchAndReplace(pathArg, toolArgs.target || '', toolArgs.replacement || '');
      break;

    case 'get_file_organizer_tools':
      result = await serverlessAgentTools.getFileOrganizerTools(toolArgs.project_type || 'react');
      break;

    case 'execute_terminal_command':
    case 'run_terminal_command':
    case 'run_command':
    case 'exec':
      result = await serverlessAgentTools.executeTerminalCommand(toolArgs.command || '', toolArgs.working_dir || wsPathArg);
      break;

    case 'search_web':
    case 'web_search':
      result = await serverlessAgentTools.searchWeb(queryArg);
      break;

    case 'fetch_url_content':
    case 'fetch_url':
      result = await serverlessAgentTools.fetchUrlContent(toolArgs.url || queryArg);
      break;

    case 'search_github_repos':
      result = await serverlessAgentTools.searchGithubRepos(queryArg);
      break;

    case 'get_pypi_package_info':
      result = await serverlessAgentTools.getPypiPackageInfo(toolArgs.package_name || queryArg);
      break;

    case 'get_npm_package_info':
      result = await serverlessAgentTools.getNpmPackageInfo(toolArgs.package_name || queryArg);
      break;

    case 'check_package_vulnerabilities':
      result = await serverlessAgentTools.checkPackageVulnerabilities(toolArgs.package_name || queryArg);
      break;

    case 'ast_get_symbols':
    case 'get_symbols': {
      const t1 = Date.now();
      try {
        const symbols = await invoke<any[]>('dev_ast_get_symbols', { path: pathArg });
        result = { tool_name: 'ast_get_symbols', success: true, output: `🔍 Symbols in "${pathArg}":\n${JSON.stringify(symbols, null, 2)}`, duration_ms: Date.now() - t1 };
      } catch (e: any) {
        result = { tool_name: 'ast_get_symbols', success: false, output: '', error: e.message, duration_ms: Date.now() - t1 };
      }
      break;
    }

    case 'apply_patch': {
      const t1 = Date.now();
      try {
        const msg = await invoke<string>('dev_apply_patch', { path: pathArg, patch: toolArgs.patch || '' });
        result = { tool_name: 'apply_patch', success: true, output: msg, duration_ms: Date.now() - t1 };
      } catch (e: any) {
        result = { tool_name: 'apply_patch', success: false, output: '', error: e.message, duration_ms: Date.now() - t1 };
      }
      break;
    }

    case 'run_tests': {
      const t1 = Date.now();
      try {
        const res = await invoke<{ passed: boolean; stdout: string; stderr: string; exit_code: number; test_framework: string }>('dev_run_tests', {
          workingDir: toolArgs.working_dir || wsPathArg,
          testFilter: toolArgs.test_filter || null
        });
        const status = res.passed ? '✅ PASSED' : '❌ FAILED';
        result = {
          tool_name: 'run_tests',
          success: res.passed,
          output: `${status} [${res.test_framework}]\nSTDOUT:\n${res.stdout.slice(0, 2000)}\nSTDERR:\n${res.stderr.slice(0, 500)}`,
          duration_ms: Date.now() - t1
        };
      } catch (e: any) {
        result = { tool_name: 'run_tests', success: false, output: '', error: e.message, duration_ms: Date.now() - t1 };
      }
      break;
    }

    case 'task_complete':
    case 'complete_task':
      result = await serverlessAgentTools.taskComplete(toolArgs.summary || 'Task completed successfully');
      break;

    // ── [5.3] Git-aware commit agent tools ──────────────────────────────────

    case 'git_smart_commit': {
      const filesToStage = (toolArgs.files_to_stage || '.')
        .split(',').map((f: string) => f.trim()).filter(Boolean);
      result = await gitSmartCommit(
        toolArgs.repo_path || wsPathArg,
        toolArgs.model || 'gemini-1.5-flash',
        toolArgs.provider,
        filesToStage,
        toolArgs.custom_message || undefined
      );
      break;
    }

    case 'git_get_diff': {
      result = await gitGetDiff(toolArgs.repo_path || wsPathArg, toolArgs.file || undefined);
      break;
    }

    case 'git_get_status': {
      result = await gitGetStatus(toolArgs.repo_path || wsPathArg);
      break;
    }

    case 'git_get_log': {
      const maxCount = parseInt(toolArgs.max_count || '20', 10);
      result = await gitGetLog(toolArgs.repo_path || wsPathArg, maxCount);
      break;
    }

    case 'git_stage_files': {
      const files = (toolArgs.files || '.')
        .split(',').map((f: string) => f.trim()).filter(Boolean);
      result = await gitStageFiles(toolArgs.repo_path || wsPathArg, files);
      break;
    }

    // ── [5.4] UI automation tools ────────────────────────────────────────────

    case 'ui_open_preview': {
      const width  = parseInt(toolArgs.width  || '1200', 10);
      const height = parseInt(toolArgs.height || '800',  10);
      result = await uiOpenPreview(
        toolArgs.name  || 'preview',
        toolArgs.url   || 'http://localhost:5173',
        width, height
      );
      break;
    }

    case 'ui_close_preview': {
      result = await uiClosePreview(toolArgs.name || 'preview');
      break;
    }

    case 'ui_list_windows': {
      result = await uiListWindows();
      break;
    }

    case 'ui_eval_in_window': {
      result = await uiEvalInWindow(
        toolArgs.name   || 'preview',
        toolArgs.script || 'document.title'
      );
      break;
    }

    // ── [5.1] MCP tool server routing — fallback for any mcp:* name ─────────

    default:
      if (isMCPTool(toolName)) {
        result = await callMCPTool(toolName, toolArgs);
      } else {
        result = {
          tool_name: toolName,
          success: false,
          output: '',
          error: `Unknown tool "${toolName}". Available tools: list_project_files, read_specific_file, read_file_tail, grep_codebase, find_file_by_name, edit_file, replace_lines, search_and_replace, ast_get_symbols, apply_patch, run_tests, execute_terminal_command, search_web, fetch_url_content, git_smart_commit, git_get_diff, git_get_status, ui_open_preview, ui_eval_in_window, task_complete.`,
          duration_ms: Date.now() - t0
        };
      }
      break;
  }

  // Auto-log tool execution
  try {
    appendToolLog(sessionId, {
      session_id: sessionId,
      agent_id: agentId,
      worker_type: workerType,
      task_id: `task-${Date.now()}`,
      tool_name: toolName,
      tool_args: toolArgs,
      status: result.success ? 'success' : 'error',
      result_summary: (result.output || result.error || '').slice(0, 200),
      duration_ms: result.duration_ms,
      error: result.error,
    });
  } catch {}

  return result;
}
