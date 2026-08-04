/**
 * 🖥️ Agent UI Automation — [5.4]
 * Browser/UI automation via Tauri WebviewWindow API.
 *
 * Enables the DevAgent to:
 *  - Open preview windows for HTML/React output verification
 *  - Navigate and capture screenshots of running dev servers
 *  - Inject evaluation scripts into webview windows
 *  - Run headless UI acceptance checks
 *
 * Tool names exposed to the agent:
 *  - ui_open_preview   — opens a WebviewWindow showing a local URL or file
 *  - ui_close_preview  — closes a named WebviewWindow
 *  - ui_list_windows   — lists open agent-managed WebviewWindows
 *  - ui_eval_in_window — evaluates JS in a named window (returns JSON result)
 */

import type { AgentToolResult } from './serverlessAgentTools';

// ─── Window registry ───────────────────────────────────────────────────────────
// Maps label → whether the window is open (we track this client-side because
// the Tauri WebviewWindow API only exposes getByLabel synchronously).

const _openWindows = new Map<string, { label: string; url: string; openedAt: string }>();

// ─── Helpers ───────────────────────────────────────────────────────────────────

function agentWindowLabel(name: string): string {
  // Tauri window labels must be alphanumeric + dash/underscore
  return `agent-preview-${name.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40)}`;
}

// ─── Tool: ui_open_preview ─────────────────────────────────────────────────────

/**
 * Open a Tauri WebviewWindow to preview a URL or local HTML file.
 * If a window with the same label is already open it is reused (navigated).
 */
export async function uiOpenPreview(
  name: string,
  url: string,
  width = 1200,
  height = 800
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const label = agentWindowLabel(name);

  try {
    // Dynamic import keeps this tree-shaken when the Tauri API is unavailable
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');

    // Check if window already exists (getByLabel is async in Tauri v2)
    const existing = await (WebviewWindow as any).getByLabel(label);
    if (existing) {
      // Tauri does not expose navigate(); close and reopen
      await (existing as any).close();
    }

    const win = new WebviewWindow(label, {
      url,
      title: `Agent Preview — ${name}`,
      width,
      height,
      resizable: true,
      decorations: true,
      focus: true,
    });

    await new Promise<void>((resolve, reject) => {
      win.once('tauri://created', () => resolve());
      win.once('tauri://error', (e: any) => reject(new Error(String(e))));
      // Fallback: resolve after 2 s even if no event fires (some Tauri versions omit it)
      setTimeout(resolve, 2000);
    });

    _openWindows.set(label, { label, url, openedAt: new Date().toISOString() });

    return {
      tool_name: 'ui_open_preview',
      success: true,
      output: `✅ Preview window "${name}" opened at ${url} (label: ${label})`,
      duration_ms: Date.now() - t0,
    };
  } catch (e: any) {
    return {
      tool_name: 'ui_open_preview',
      success: false,
      output: '',
      error: `Failed to open preview window: ${e.message ?? String(e)}`,
      duration_ms: Date.now() - t0,
    };
  }
}

// ─── Tool: ui_close_preview ────────────────────────────────────────────────────

export async function uiClosePreview(name: string): Promise<AgentToolResult> {
  const t0 = Date.now();
  const label = agentWindowLabel(name);
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    const win = await (WebviewWindow as any).getByLabel(label) as any;
    if (win) {
      await win.close();
      _openWindows.delete(label);
      return { tool_name: 'ui_close_preview', success: true, output: `Preview window "${name}" closed.`, duration_ms: Date.now() - t0 };
    }
    return { tool_name: 'ui_close_preview', success: false, output: '', error: `Window "${name}" not found.`, duration_ms: Date.now() - t0 };
  } catch (e: any) {
    return { tool_name: 'ui_close_preview', success: false, output: '', error: e.message, duration_ms: Date.now() - t0 };
  }
}

// ─── Tool: ui_list_windows ─────────────────────────────────────────────────────

export async function uiListWindows(): Promise<AgentToolResult> {
  const t0 = Date.now();
  const entries = Array.from(_openWindows.values());
  const output = entries.length > 0
    ? entries.map(w => `- ${w.label} → ${w.url} (opened ${w.openedAt})`).join('\n')
    : 'No agent preview windows are currently open.';
  return { tool_name: 'ui_list_windows', success: true, output, duration_ms: Date.now() - t0 };
}

// ─── Tool: ui_eval_in_window ──────────────────────────────────────────────────

/**
 * Evaluate a JavaScript expression inside a named WebviewWindow.
 * Returns the JSON-serialised result.
 * Useful for verifying DOM state, checking React component output, etc.
 */
export async function uiEvalInWindow(
  name: string,
  script: string
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const label = agentWindowLabel(name);
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    const win = await (WebviewWindow as any).getByLabel(label) as any;
    if (!win) {
      return { tool_name: 'ui_eval_in_window', success: false, output: '', error: `Window "${name}" not found.`, duration_ms: Date.now() - t0 };
    }
    const result = await (win as any).eval(script);
    const output = result !== undefined ? JSON.stringify(result, null, 2) : '(undefined)';
    return { tool_name: 'ui_eval_in_window', success: true, output, duration_ms: Date.now() - t0 };
  } catch (e: any) {
    return { tool_name: 'ui_eval_in_window', success: false, output: '', error: e.message, duration_ms: Date.now() - t0 };
  }
}

// ─── Tool definitions for system prompt ────────────────────────────────────────

export const UI_AUTOMATION_TOOL_DEFINITIONS = [
  {
    name: 'ui_open_preview',
    description: 'Open a browser preview window to visually verify a running dev server or local HTML file. Use after starting a dev server to confirm it renders correctly.',
    parameters: {
      type: 'object' as const,
      properties: {
        name: { type: 'string', description: 'Unique window name (e.g. "app-preview")' },
        url: { type: 'string', description: 'URL or file:// path to open (e.g. "http://localhost:5173")' },
        width: { type: 'string', description: 'Window width in pixels (default 1200)' },
        height: { type: 'string', description: 'Window height in pixels (default 800)' },
      },
      required: ['name', 'url'],
    },
  },
  {
    name: 'ui_close_preview',
    description: 'Close a named preview window opened by ui_open_preview.',
    parameters: {
      type: 'object' as const,
      properties: { name: { type: 'string', description: 'Window name to close' } },
      required: ['name'],
    },
  },
  {
    name: 'ui_list_windows',
    description: 'List all agent-managed preview windows currently open.',
    parameters: { type: 'object' as const, properties: {} },
  },
  {
    name: 'ui_eval_in_window',
    description: 'Run a JavaScript expression in an open preview window and return the result. Use to verify DOM state, check React component output, or inspect runtime values.',
    parameters: {
      type: 'object' as const,
      properties: {
        name: { type: 'string', description: 'Window name to evaluate in' },
        script: { type: 'string', description: 'JavaScript expression to evaluate (must be JSON-serialisable)' },
      },
      required: ['name', 'script'],
    },
  },
];
