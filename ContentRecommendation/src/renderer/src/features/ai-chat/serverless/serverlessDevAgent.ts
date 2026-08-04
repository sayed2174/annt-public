import { invoke } from '@tauri-apps/api/core';
import {
  getBlackboard, setBlackboardValue, clearBlackboard, formatBlackboardSummary,
  getBlackboardValue, type BlackboardEntry
} from './serverlessBlackboard';
import {
  createTask, updateTaskStatus, getTaskLedger, formatTaskLedgerSummary, type LedgerTask
} from './serverlessTaskLedger';
import { getMemories, createMemory } from './serverlessMemoryStore';
import {
  executeAgentTool, getFormattedToolPromptList, serverlessAgentTools, type AgentToolResult
} from './serverlessAgentTools';
import { getClientModel } from '../../../services/langchainWordAgent';

// ─── Types ────────────────────────────────────────────────────────────────────

export type AgentType =
  | 'auto' | 'code_generator' | 'code_updater' | 'code_fixer'
  | 'performance_metricer' | 'auto_improvementer' | 'security_auditor'
  | 'documentation_writer' | 'test_generator' | 'refactoring_engine'
  | 'porting_engine' | 'file_organizer' | 'research_online' | 'general_chat';

export interface AgentInfo {
  id: AgentType;
  name: string;
  icon: string;
  description: string;
  capabilities: string[];
  color: string;
}

export interface ToolLog {
  id: string;
  session_id: string;
  timestamp: string;
  agent_id: string;
  worker_type: string;
  task_id: string;
  tool_name: string;
  tool_args: Record<string, unknown>;
  status: 'success' | 'error' | 'pending';
  result_summary: string;
  duration_ms: number;
  error?: string;
}

export interface SSEStreamEvent {
  type: 'thought' | 'token' | 'supervisor_thinking' | 'supervisor_plan' | 'agent_spawned'
    | 'agent_complete' | 'tool_log_entry' | 'file_updated' | 'error' | 'done' | 'query_optimized';
  content?: string;
  step?: string;
  reasoning?: string;
  agent?: string;
  agent_id?: string;
  worker_type?: string;
  task_id?: string;
  instruction?: string;
  success?: boolean;
  tool_calls_made?: number;
  files_modified?: string[];
  plan?: string;
  workers?: string[];
  entry?: ToolLog;
  filename?: string;
  optimized_query?: string;
}

export interface PlanTask {
  task_id: string;
  worker: AgentType;
  instruction: string;
  depends_on?: string[];
  expected_output?: string;
}

export interface TaskPlan {
  reasoning_scratchpad: string;
  estimated_complexity: string;
  tasks: PlanTask[];
}

// ─── Agent Definitions ────────────────────────────────────────────────────────

export const AGENT_LIST: AgentInfo[] = [
  { id: 'auto', name: 'Auto-Detect', icon: '✨', description: 'Automatically selects the best agent', capabilities: ['intent detection', 'routing'], color: '#8b5cf6' },
  { id: 'code_generator', name: 'Code Generator', icon: '🏗️', description: 'Creates production-ready code from scratch', capabilities: ['scaffolding', 'boilerplate', 'project creation'], color: '#3b82f6' },
  { id: 'code_updater', name: 'Code Updater', icon: '🔄', description: 'Applies surgical modifications to existing code', capabilities: ['code modification', 'feature addition', 'integration'], color: '#06b6d4' },
  { id: 'code_fixer', name: 'Code Fixer', icon: '🐛', description: 'Diagnoses and fixes bugs and errors', capabilities: ['debugging', 'error tracing', 'root cause analysis'], color: '#ef4444' },
  { id: 'performance_metricer', name: 'Performance Optimizer', icon: '⚡', description: 'Analyzes and optimizes for speed and efficiency', capabilities: ['Big-O analysis', 'caching', 'async optimization'], color: '#f59e0b' },
  { id: 'auto_improvementer', name: 'Auto Improver', icon: '✨', description: 'Applies SOLID, DRY, and best practices', capabilities: ['code quality', 'refactoring', 'SOLID'], color: '#10b981' },
  { id: 'security_auditor', name: 'Security Auditor', icon: '🔒', description: 'Detects and fixes security vulnerabilities', capabilities: ['SQLi/XSS', 'secrets management', 'OWASP Top 10'], color: '#dc2626' },
  { id: 'documentation_writer', name: 'Documentation Writer', icon: '📝', description: 'Creates README, API docs, and docstrings', capabilities: ['README', 'API docs', 'docstrings'], color: '#6366f1' },
  { id: 'test_generator', name: 'Test Generator', icon: '🧪', description: 'Writes comprehensive tests', capabilities: ['unit tests', 'integration tests', 'edge cases'], color: '#8b5cf6' },
  { id: 'refactoring_engine', name: 'Refactoring Engine', icon: '🔧', description: 'Restructures code without changing behavior', capabilities: ['extract method', 'guard clauses', 'SOLID'], color: '#0ea5e9' },
  { id: 'porting_engine', name: 'Porting Engine', icon: '🚀', description: 'Migrates code between languages/frameworks', capabilities: ['language migration', 'framework migration'], color: '#7c3aed' },
  { id: 'file_organizer', name: 'File Organizer', icon: '📁', description: 'Creates and organizes project file structure', capabilities: ['directory structure', 'scaffolding', 'barrel exports'], color: '#0891b2' },
  { id: 'research_online', name: 'Web Researcher', icon: '🌐', description: 'Searches for docs, packages, and solutions', capabilities: ['web search', 'npm/PyPI lookup', 'docs'], color: '#059669' },
  { id: 'general_chat', name: 'General Assistant', icon: '💬', description: 'Fully capable assistant for any programming task', capabilities: ['code writing', 'explanations', 'architecture'], color: '#64748b' },
];

// ─── Base System Prompt Template ──────────────────────────────────────────────

function buildSystemPrompt(agentType: AgentType): string {
  const basePrompts: Record<AgentType, string> = {
    auto: 'You are an intelligent AI coding assistant. Analyze user requests and write clean code.',
    code_generator: 'You are the 🏗️ CODE GENERATOR Agent. Create modular, production-ready code & files from scratch.',
    code_updater: 'You are the 🔄 CODE UPDATER Agent. Modify existing code surgically while preserving imports & architecture.',
    code_fixer: 'You are the 🐛 CODE FIXER Agent. Trace stack traces, locate root causes, and surgically fix errors.',
    performance_metricer: 'You are the ⚡ PERFORMANCE OPTIMIZER Agent. Profile algorithms, optimize Big-O complexity & memory.',
    auto_improvementer: 'You are the ✨ AUTO IMPROVEMENTER Agent. Refactor code for SOLID principles, DRY, and readability.',
    security_auditor: 'You are the 🔒 SECURITY AUDITOR Agent. Audit vulnerabilities (OWASP Top 10) and issue patches.',
    documentation_writer: 'You are the 📝 DOCUMENTATION WRITER Agent. Write clear READMEs, TSDocs, and API specifications.',
    test_generator: 'You are the 🧪 TEST GENERATOR Agent. Write unit, integration, and edge-case test suites (AAA pattern).',
    refactoring_engine: 'You are the 🔧 REFACTORING ENGINE Agent. Simplify guard clauses, extract methods, eliminate dead code.',
    porting_engine: 'You are the 🚀 PORTING ENGINE Agent. Migrate code across frameworks and languages without losing logic.',
    file_organizer: 'You are the 📁 FILE ORGANIZER Agent. Structure workspace directories, barrel exports, and component folders.',
    research_online: 'You are the 🌐 WEB RESEARCHER Agent. Search web documentation and synthesize actionable solutions.',
    general_chat: 'You are the 💬 GENERAL ASSISTANT Agent. Provide expert guidance, write code, and assist with any dev task.'
  };

  return `${basePrompts[agentType]}

MANDATORY PLAN-FIRST WORKFLOW:
1. **Plan & Inspect First**: You MUST execute your assigned step of the master plan first. Always inspect existing workspace files using tools (read_file, list_directory, search_web) BEFORE outputting code.
2. **ReAct Tool Execution**: If information or file editing is needed, invoke client tools via XML blocks. Only 3 core tool capabilities are enabled: Web Search (search_web), File Reading (read_file, list_directory), and File Editing (write_file).
3. **Clean Code Output**: Write complete, production-ready code files into markdown code blocks formatted with file targets like \`\`\`tsx file: src/App.tsx.

TOOL USAGE FORMAT:
To invoke a tool, output an XML tool call block:
<tool_call>
{
  "name": "tool_name",
  "args": { "param": "value" }
}
</tool_call>

AVAILABLE TOOLS:
${getFormattedToolPromptList()}
`;
}

// ─── Self-Healing JSON Parser & Tool Call Extractor ──────────────────────────

function tryParseJSON(rawStr: string): any {
  if (!rawStr || !rawStr.trim()) return null;
  const trimmed = rawStr.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    try {
      // Self-healing: fix trailing commas, unescaped line breaks
      const cleaned = trimmed
        .replace(/,\s*([\}\]])/g, '$1')
        .replace(/[\r\n]+/g, '\\n');
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

export interface ExtractedToolCall {
  name: string;
  args: Record<string, any>;
  rawMatch: string;
}

export function extractToolCalls(text: string): ExtractedToolCall[] {
  const calls: ExtractedToolCall[] = [];

  // 1. XML <tool_call> tag parsing
  const xmlRegex = /<tool_call>([\s\S]*?)<\/tool_call>/gi;
  let match: RegExpExecArray | null;
  while ((match = xmlRegex.exec(text)) !== null) {
    const parsed = tryParseJSON(match[1]);
    if (parsed) {
      const name = parsed.name || parsed.tool || parsed.tool_name;
      const args = parsed.args || parsed.parameters || parsed.arguments || {};
      if (name) calls.push({ name, args, rawMatch: match[0] });
    }
  }
  if (calls.length > 0) return calls;

  // 2. Action / Action Input text parsing
  const actionRegex = /Action:\s*([\w_]+)\s*\n(?:Action\s*)?Input:\s*(\{[\s\S]*?\})/gi;
  while ((match = actionRegex.exec(text)) !== null) {
    const name = match[1].trim();
    const args = tryParseJSON(match[2]);
    if (name && args) calls.push({ name, args, rawMatch: match[0] });
  }
  if (calls.length > 0) return calls;

  // 3. ```json tool block parsing
  const jsonToolRegex = /```json\s*(\{\s*"(?:tool|name)"[\s\S]*?\})\s*```/gi;
  while ((match = jsonToolRegex.exec(text)) !== null) {
    const parsed = tryParseJSON(match[1]);
    if (parsed) {
      const name = parsed.name || parsed.tool || parsed.tool_name;
      const args = parsed.args || parsed.parameters || {};
      if (name) calls.push({ name, args, rawMatch: match[0] });
    }
  }

  return calls;
}

// ─── Serverless Mode ──────────────────────────────────────────────────────────

export function isServerlessMode(): boolean {
  try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false'; } catch { return true; }
}

// ─── Tool Logs (In-Memory Caching + Deferred localStorage) ───────────────────

const tlKey = (sid: string) => `awms-dev-tool-logs-${sid}`;
const toolLogsCache: Record<string, ToolLog[]> = {};

export function getToolLogs(sessionId: string): ToolLog[] {
  if (toolLogsCache[sessionId]) return toolLogsCache[sessionId];
  try {
    const s = localStorage.getItem(tlKey(sessionId));
    toolLogsCache[sessionId] = s ? JSON.parse(s) : [];
    return toolLogsCache[sessionId];
  } catch { return []; }
}

export function appendToolLog(sessionId: string, log: Omit<ToolLog, 'id' | 'timestamp'>): ToolLog {
  const entry: ToolLog = { ...log, id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, timestamp: new Date().toISOString() };
  const logs = getToolLogs(sessionId);
  logs.push(entry);
  if (logs.length > 200) logs.shift();
  toolLogsCache[sessionId] = logs;

  setTimeout(() => {
    try { localStorage.setItem(tlKey(sessionId), JSON.stringify(logs.slice(-200))); } catch {}
  }, 10);
  return entry;
}

export function clearToolLogs(sessionId: string): void {
  delete toolLogsCache[sessionId];
  localStorage.removeItem(tlKey(sessionId));
}

export function exportToolLogs(sessionId: string, format: 'json' | 'markdown' | 'csv' = 'json'): void {
  const logs = getToolLogs(sessionId);
  let content: string, mime: string, ext: string;
  if (format === 'csv') {
    content = ['timestamp,agent_id,worker_type,tool_name,status,duration_ms,result_summary',
      ...logs.map(l => `${l.timestamp},${l.agent_id},${l.worker_type},${l.tool_name},${l.status},${l.duration_ms},"${l.result_summary.replace(/"/g, '""')}"`)].join('\n');
    mime = 'text/csv'; ext = 'csv';
  } else if (format === 'markdown') {
    content = ['# Tool Calls Log', `*Session: ${sessionId} — Total: ${logs.length}*`, '',
      '| Timestamp | Agent | Tool | Status | Duration |', '|:---|:---|:---|:---|:---|',
      ...logs.map(l => `| ${l.timestamp.slice(0, 19)} | ${l.agent_id} | \`${l.tool_name}\` | ${l.status === 'success' ? '✅' : '❌'} | ${l.duration_ms}ms |`)].join('\n');
    mime = 'text/markdown'; ext = 'md';
  } else {
    content = JSON.stringify({ session_id: sessionId, total: logs.length, logs }, null, 2);
    mime = 'application/json'; ext = 'json';
  }
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = `tool-logs-${sessionId.slice(0, 8)}.${ext}`; a.click();
  URL.revokeObjectURL(url);
}

// ─── Tauri Native File Tools ──────────────────────────────────────────────────

export const readFileNative = (path: string) =>
  invoke<string>('dev_read_file_native', { path });

export const writeFileNative = (path: string, content: string, createDirs = true) =>
  invoke<boolean>('dev_write_file_native', { payload: { path, content, create_dirs: createDirs } });

export const deleteFileNative = (path: string) =>
  invoke<boolean>('dev_delete_file_native', { path });

export const scanWorkspaceNative = (workspacePath: string) =>
  invoke<{ files: { path: string; relative_path: string; size_bytes: number; extension: string; is_dir: boolean }[]; total_files: number; workspace_path: string }>('dev_scan_workspace', { workspacePath });

export const runFileNative = (path: string, args: string[] = [], workingDir?: string) =>
  invoke<{ stdout: string; stderr: string; exit_code: number }>('dev_run_file_native', { payload: { path, args, working_dir: workingDir } });

export const convertNotebook = (content: string, direction: 'ipynb_to_py' | 'py_to_ipynb', filename?: string) =>
  invoke<string>('dev_convert_notebook', { payload: { content, direction, filename } });

// ─── LLM Model Provider Resolver ──────────────────────────────────────────────

export async function getAgenticLLMModel(
  model: string = 'gemini-1.5-flash',
  provider?: string,
  apiKey?: string,
  options: { streaming?: boolean } = {}
) {
  const modelInstance = getClientModel(model, provider, apiKey);
  if (options.streaming && (modelInstance as any).streaming !== undefined) {
    (modelInstance as any).streaming = true;
  }
  return modelInstance;
}

// ─── Query Optimizer [3.8] — structured JSON output ──────────────────────────

export interface OptimizedQueryResult {
  optimized_query: string;
  intent_tags: string[];
  complexity: 'low' | 'medium' | 'high';
  language?: string;
}

export async function optimizeQuery(query: string, model: string, apiKey: string, provider?: string): Promise<string> {
  try {
    const llm = await getAgenticLLMModel(model, provider, apiKey);
    const prompt = `Transform this user query into a precise technical specification for an AI coding assistant.

User query: "${query}"

Return ONLY valid JSON (no markdown, no preamble):
{
  "optimized_query": "detailed spec with language, requirements, constraints, edge cases",
  "intent_tags": ["tag1", "tag2"],
  "complexity": "low|medium|high",
  "language": "TypeScript|Python|Rust|etc"
}`;
    const r = await llm.invoke(prompt);
    const text = typeof r.content === 'string' ? r.content : '';
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      const parsed: OptimizedQueryResult = JSON.parse(m[0]);
      if (parsed.optimized_query) return parsed.optimized_query;
    }
    return query;
  } catch { return query; }
}

// ─── Single Agent Streaming with Concurrent ReAct Loop ────────────────────────

export async function* streamSingleAgentChat(
  sessionId: string,
  message: string,
  agentType: AgentType = 'auto',
  model: string,
  apiKey: string,
  provider?: string,
  workspacePath?: string,
  signal?: AbortSignal
): AsyncGenerator<SSEStreamEvent> {
  const resolved: AgentType = agentType === 'auto' ? 'code_generator' : agentType;
  const agentInfo = AGENT_LIST.find(a => a.id === resolved) ?? AGENT_LIST[0];
  yield { type: 'thought', step: 'agent_selected', reasoning: `Direct Dispatch: ${agentInfo.icon} ${agentInfo.name}`, agent: agentInfo.name };

  if (signal?.aborted) return;

  const systemPrompt = buildSystemPrompt(resolved);

  // 1. Gather Workspace & Blackboard Context
  let contextParts: string[] = [];

  if (workspacePath) {
    try {
      const scan = await scanWorkspaceNative(workspacePath);
      const fileList = scan.files.filter(f => !f.is_dir).slice(0, 30).map(f => `  - ${f.relative_path}`).join('\n');
      contextParts.push(`WORKSPACE FILES:\n${fileList}`);
      yield { type: 'thought', step: 'workspace', reasoning: `Found ${scan.total_files} files in workspace`, agent: agentInfo.name };
    } catch {}
  }

  const bbSummary = formatBlackboardSummary(sessionId);
  if (bbSummary && !bbSummary.includes('No entries')) {
    contextParts.push(`BLACKBOARD CONTEXT:\n${bbSummary}`);
  }

  try {
    const memories = await getMemories(sessionId);
    if (memories.length > 0) {
      const memSummary = memories.slice(0, 3).map(m => `- ${m.content}`).join('\n');
      contextParts.push(`MEMORY RECALL:\n${memSummary}`);
    }
  } catch {}

  const fullContext = contextParts.length > 0 ? `\n\n--- CONTEXT ---\n${contextParts.join('\n\n')}\n--- END CONTEXT ---\n` : '';

  // 2. ReAct Loop Execution (Up to 5 turns with context truncation)
  const MAX_TURNS = 5;
  let turn = 0;
  let conversationHistory = `${systemPrompt}${fullContext}\n\nUser: ${message}\n`;
  let toolCallsTotal = 0;
  const modifiedFiles: string[] = [];

  while (turn < MAX_TURNS) {
    if (signal?.aborted) {
      yield { type: 'error', content: 'Agent execution aborted by user.' };
      return;
    }

    turn++;
    yield { type: 'thought', step: 'generating', reasoning: `${agentInfo.icon} ${agentInfo.name} (Step ${turn}/${MAX_TURNS})...`, agent: agentInfo.name };

    // Context truncation buffer to prevent memory bloat and API latency
    if (conversationHistory.length > 9000) {
      const header = conversationHistory.slice(0, 2000);
      const tail = conversationHistory.slice(-5500);
      conversationHistory = `${header}\n\n[... earlier prompt turns truncated for performance ...]\n\n${tail}`;
    }

    let currentTurnText = '';
    try {
      const llm = await getAgenticLLMModel(model, provider, apiKey, { streaming: true });
      const stream = await llm.stream(conversationHistory);

      for await (const chunk of stream) {
        if (signal?.aborted) break;
        const text = typeof chunk.content === 'string' ? chunk.content : (chunk.content as any[]).map((c: any) => c.text ?? '').join('');
        currentTurnText += text;
      }
    } catch (err: any) {
      yield { type: 'error', content: `LLM Stream Error: ${err.message || String(err)}` };
      return;
    }

    conversationHistory += `\nAssistant: ${currentTurnText}\n`;

    // 3. Extract and Concurrently Execute Tool Calls
    const toolCalls = extractToolCalls(currentTurnText);
    if (toolCalls.length > 0) {
      const thoughtText = currentTurnText.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '').trim();
      if (thoughtText) {
        yield { type: 'thought', step: 'reasoning', reasoning: thoughtText, agent: agentInfo.name };
      }

      // Yield thought events for each tool call
      for (const call of toolCalls) {
        yield { type: 'thought', step: 'tool_execution', reasoning: `Invoking tool: ${call.name}`, agent: agentInfo.name };
      }

      // Concurrently execute all tool calls using Promise.all
      const results = await Promise.all(
        toolCalls.map(async (call) => {
          const toolRes = await executeAgentTool(sessionId, agentInfo.id, resolved, call.name, call.args, workspacePath || '.');
          return { call, toolRes };
        })
      );

      for (const { call, toolRes } of results) {
        if (signal?.aborted) break;
        toolCallsTotal++;

        const summaryText = toolRes.success ? toolRes.output : `Error: ${toolRes.error || 'Tool execution failed'}`;
        yield {
          type: 'tool_log_entry',
          entry: {
            id: `tl-${Date.now()}`,
            session_id: sessionId,
            timestamp: new Date().toISOString(),
            agent_id: agentInfo.id,
            worker_type: resolved,
            task_id: `task-${Date.now()}`,
            tool_name: call.name,
            tool_args: call.args,
            status: toolRes.success ? 'success' : 'error',
            result_summary: summaryText.slice(0, 200),
            duration_ms: toolRes.duration_ms,
            error: toolRes.error
          }
        };

        // Truncate observation to max 800 chars to avoid memory bloat
        conversationHistory += `\nSystem Observation (${call.name}):\n${summaryText.slice(0, 800)}\n`;
      }
      // Re-run loop with updated observation context
      continue;
    }

    // 4. Final Answer Turn: Stream clean tokens to the user chat message
    const cleanFinalText = currentTurnText.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '').trim();
    yield { type: 'token', content: cleanFinalText };

    // 5. File Output Parsing & Native Saving
    const re = /```(?:[\w.-]+)?(?:\s+(?:file|save as|path):?\s*([^\n]+))?\n([\s\S]*?)```/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(currentTurnText)) !== null) {
      const filename = m[1]?.trim();
      const code = m[2];
      if (filename && workspacePath && code) {
        try {
          const fullPath = `${workspacePath}/${filename}`;
          await writeFileNative(fullPath, code);
          setBlackboardValue(sessionId, `file:${filename}`, { path: fullPath, lines: code.split('\n').length }, agentInfo.name);
          modifiedFiles.push(filename);
          yield { type: 'file_updated', filename } as any;
        } catch (e: any) {
          yield { type: 'thought', step: 'file_error', reasoning: `Failed to save ${filename}: ${e.message}`, agent: agentInfo.name };
        }
      }
    }

    // Execution completes after non-tool turn
    break;
  }

  yield { type: 'done' };
}

// ─── Multi-Agent CoT Cognitive Supervisor — v2 ───────────────────────────────
// [2.2] Parallel execution of independent tasks via Promise.all
// [3.3] DAG planner: supervisor produces explicit depends_on edges

export async function* streamMultiAgentChat(
  sessionId: string,
  message: string,
  model: string,
  apiKey: string,
  provider?: string,
  workspacePath?: string,
  signal?: AbortSignal
): AsyncGenerator<SSEStreamEvent> {
  yield { type: 'supervisor_thinking', content: '🧠 Phase 1: Probing workspace & constructing DAG task plan...' };

  // Phase 1: Workspace Probing
  let workspaceSummary = 'Workspace not specified.';
  if (workspacePath) {
    try {
      const scan = await scanWorkspaceNative(workspacePath);
      const files = scan.files.filter(f => !f.is_dir).slice(0, 30).map(f => f.relative_path).join(', ');
      workspaceSummary = `Root: ${workspacePath} (${scan.total_files} files: ${files})`;
    } catch {}
  }

  const bbContext = formatBlackboardSummary(sessionId);

  // Phase 2: DAG Decomposition [3.3]
  const supervisorPrompt = `You are the 🧠 Cognitive Supervisor Agent for Content Recommendation AI Multi-Agent Engine.
Analyze the user request and produce a DEPENDENCY GRAPH (DAG) task plan for specialized workers.

AVAILABLE WORKERS:
- code_generator: Scaffolding, writing new files, templates
- code_updater: Modifying, adding features to existing files
- code_fixer: Debugging errors & stack traces
- security_auditor: Security checks, vulnerabilities, sanitization
- documentation_writer: README, API specs, docstrings
- test_generator: Unit tests, edge cases
- refactoring_engine: Code cleanup, DRY, guard clauses
- general_chat: General programming, synthesis

RULES:
- Assign depends_on as an array of task_ids that must complete before this task starts.
- Tasks with no dependencies (or only completed ones) may run in PARALLEL.
- Minimize sequential dependencies to maximise parallel execution.
- Do NOT create circular dependencies.

WORKSPACE: ${workspaceSummary}
BLACKBOARD: ${bbContext}
USER REQUEST: "${message}"

Return ONLY valid JSON (no markdown fences, no preamble):
{
  "reasoning_scratchpad": "Chain-of-thought analysis",
  "estimated_complexity": "Low | Medium | High",
  "tasks": [
    {
      "task_id": "task-1",
      "worker": "worker_type",
      "instruction": "Detailed instructions for this worker",
      "depends_on": [],
      "expected_output": "What this task produces"
    }
  ]
}`;

  let plan: TaskPlan = {
    reasoning_scratchpad: 'Direct task execution',
    estimated_complexity: 'Medium',
    tasks: [{ task_id: 'task-1', worker: 'general_chat', instruction: message, depends_on: [] }]
  };

  try {
    const llm = await getAgenticLLMModel(model, provider, apiKey);
    const res = await llm.invoke(supervisorPrompt);
    const text = typeof res.content === 'string' ? res.content : '';
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      const parsed = JSON.parse(m[0]);
      if (parsed.tasks && Array.isArray(parsed.tasks) && parsed.tasks.length > 0) {
        plan = parsed;
      }
    }
  } catch (err: any) {
    yield { type: 'thought', step: 'supervisor_fallback', reasoning: `Supervisor DAG parsing fallback: ${err.message}` };
  }

  // Register tasks in Task Ledger with DAG metadata
  for (const t of plan.tasks) {
    createTask(sessionId, `agent-${t.worker}`, t.worker, t.instruction, t.expected_output, t.depends_on || [], t.task_id);
  }

  yield {
    type: 'supervisor_plan',
    plan: `DAG Plan (${plan.estimated_complexity}): ${plan.reasoning_scratchpad}`,
    workers: plan.tasks.map(t => t.worker)
  };

  // Phase 3: DAG-Aware Parallel Execution Loop [2.2] [3.3]
  const completedTaskIds = new Set<string>();
  const totalTasks = plan.tasks.length;
  // Channel to collect events from parallel workers
  const eventQueue: SSEStreamEvent[] = [];

  while (completedTaskIds.size < totalTasks) {
    if (signal?.aborted) {
      for (const t of plan.tasks) {
        if (!completedTaskIds.has(t.task_id)) updateTaskStatus(sessionId, t.task_id, 'cancelled');
      }
      yield { type: 'error', content: 'Multi-agent execution cancelled.' };
      return;
    }

    // Find ALL tasks whose dependencies are met — run them in parallel [2.2]
    let readyTasks = plan.tasks.filter(t =>
      !completedTaskIds.has(t.task_id) &&
      (t.depends_on || []).every(depId => completedTaskIds.has(depId))
    );

    if (readyTasks.length === 0) {
      const remaining = plan.tasks.filter(t => !completedTaskIds.has(t.task_id));
      if (remaining.length > 0) readyTasks = [remaining[0]]; // deadlock guard
      else break;
    }

    // Mark all ready tasks as in_progress
    for (const task of readyTasks) {
      updateTaskStatus(sessionId, task.task_id, 'in_progress');
      const agentId = `${task.worker}-${Date.now()}`;
      yield { type: 'agent_spawned', agent_id: agentId, worker_type: task.worker, task_id: task.task_id, instruction: task.instruction };
    }

    // [2.2] Execute all ready tasks concurrently
    const parallelResults = await Promise.all(
      readyTasks.map(async (task) => {
        const agentId = `${task.worker}-${Date.now()}`;
        const stepIndex = plan.tasks.findIndex(t => t.task_id === task.task_id) + 1;
        const priorResults = formatBlackboardSummary(sessionId);
        const enrichedInstruction = `[MASTER PLAN STEP ${stepIndex}/${totalTasks}]: ${task.instruction}\n\nEXPECTED DELIVERABLE: ${task.expected_output || 'Complete code implementation'}\n\nCRITICAL RULE: Always inspect workspace files and run tools before outputting final code.\n\n[PRIOR WORKER OUTPUTS & BLACKBOARD STATE]:\n${priorResults}`;

        const localEvents: SSEStreamEvent[] = [];
        let toolCalls = 0;
        const filesModified: string[] = [];
        let succeeded = false;
        let failureMsg = '';

        try {
          for await (const event of streamSingleAgentChat(sessionId, enrichedInstruction, task.worker, model, apiKey, provider, workspacePath, signal)) {
            if (signal?.aborted) break;
            const tagged: SSEStreamEvent = { ...event, agent: task.worker, agent_id: agentId, task_id: task.task_id };
            localEvents.push(tagged);
            if (event.type === 'tool_log_entry') toolCalls++;
            if (event.type === 'file_updated' && (event as any).filename) filesModified.push((event as any).filename);
          }
          succeeded = true;
          updateTaskStatus(sessionId, task.task_id, 'completed', 100, undefined, filesModified);
          setBlackboardValue(sessionId, `task_result:${task.task_id}`, { status: 'completed', files: filesModified }, task.worker);
        } catch (e: any) {
          failureMsg = e.message;
          updateTaskStatus(sessionId, task.task_id, 'failed', 0, failureMsg);
        }

        return { task, agentId, localEvents, toolCalls, filesModified, succeeded, failureMsg };
      })
    );

    // Yield all events from parallel tasks in order of completion, mark completed
    for (const { task, agentId, localEvents, toolCalls, filesModified, succeeded, failureMsg } of parallelResults) {
      for (const ev of localEvents) yield ev;
      completedTaskIds.add(task.task_id);
      yield {
        type: 'agent_complete',
        agent_id: agentId,
        worker_type: task.worker,
        task_id: task.task_id,
        success: succeeded,
        tool_calls_made: toolCalls,
        files_modified: filesModified,
        content: succeeded ? undefined : failureMsg,
      };
    }
  }

  yield { type: 'done' };
}

// ─── SSE Response Builder ─────────────────────────────────────────────────────

export function createServerlessResponse(gen: AsyncGenerator<SSEStreamEvent>): Response {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(ctrl) {
      try {
        for await (const ev of gen) ctrl.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
        ctrl.close();
      } catch (e) { ctrl.error(e); }
    },
  }), { status: 200, headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } });
}

// ─── Public Drop-in Serverless API ───────────────────────────────────────────

export const serverlessDevAPI = {
  getAgents: () => AGENT_LIST,

  chat: (sessionId: string, message: string, model: string, apiKey: string, provider?: string, agentType: AgentType = 'auto', workspacePath?: string, signal?: AbortSignal) =>
    createServerlessResponse(streamSingleAgentChat(sessionId, message, agentType, model, apiKey, provider, workspacePath, signal)),

  chatMultiAgent: (sessionId: string, message: string, model: string, apiKey: string, provider?: string, workspacePath?: string, signal?: AbortSignal) =>
    createServerlessResponse(streamMultiAgentChat(sessionId, message, model, apiKey, provider, workspacePath, signal)),

  optimizeQuery: (query: string, model: string, apiKey: string, provider?: string) => optimizeQuery(query, model, apiKey, provider),

  getToolLogs,
  clearToolLogs,
  exportToolLogs,
  getBlackboard,
  setBlackboardValue,
  clearBlackboard,
  readFile: readFileNative,
  writeFile: writeFileNative,
  deleteFile: deleteFileNative,
  scanWorkspace: scanWorkspaceNative,
  runFile: runFileNative,
  convertNotebook,
};

