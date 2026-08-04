/**
 * 🤖 ServerlessDevAgentEngine — v3
 * Full Autonomous AI Dev Agent Engine built for React + Tauri Desktop Applications.
 *
 * Upgrades in v2 (Phases 1–4): sliding context, abort, streaming, tool cache, reflection,
 * cross-session memory, syntax verify, observability, trace export.
 *
 * Upgrades in v3 (Phase 5):
 *  - [5.1] MCP tool-server bridge: dynamically registered MCP tools callable by the agent.
 *  - [5.2] Long-horizon project persistence: checkpoint saved after each step, resumable.
 *  - [5.3] Git-aware commit agent: git_smart_commit / git_get_diff / git_get_status tools.
 *  - [5.4] UI automation: ui_open_preview / ui_eval_in_window tools via WebviewWindow.
 *  - [5.5] Ollama semantic memory: hybrid BM25 + cosine search for cross-session context.
 *  - [5.6] Speculative execution pre-fetch: predicts next read-only tool and starts early.
 */

import { executeAgentTool, getFormattedToolPromptList, AgentToolResult } from '../../features/ai-chat/serverless/serverlessAgentTools';
import { getClientModel } from '../langchainWordAgent';
import { getCrossSessionMemories } from '../../features/ai-chat/serverless/serverlessMemoryStore';
// [5.1] MCP bridge
import { mcpRegistry, isMCPTool, callMCPTool } from '../../features/ai-chat/serverless/serverlessMCPBridge';
// [5.2] Checkpoint persistence
import {
  saveCheckpoint, loadCheckpoint, makeCheckpointId,
  type AgentCheckpoint,
} from '../../features/ai-chat/serverless/serverlessProjectCheckpoint';
// [5.5] Hybrid semantic search
import { hybridMemorySearch, isOllamaReachable } from '../../features/ai-chat/serverless/serverlessOllamaEmbeddings';
// [5.6] Speculative executor
import {
  SpeculativeExecutor, predictNextToolCall, withSpeculative,
} from '../../features/ai-chat/serverless/serverlessSpeculativeExec';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Hard cap on the conversation-history string length before pruning. ~24 K tokens ≈ 96 KB chars. */
const MAX_CONTEXT_CHARS = 96_000;
/** How many chars to keep at the head (system prompt + initial request). */
const CONTEXT_HEAD_CHARS = 8_000;
/** How many chars to keep at the tail (most-recent turns). */
const CONTEXT_TAIL_CHARS = 60_000;

/** Cache TTL for idempotent read-only tools (ms). */
const TOOL_CACHE_TTL = 30_000;

// ─── Types ────────────────────────────────────────────────────────────────────

export type AgentCapability = 'new_project' | 'code_mod' | 'research';

export interface AgentTaskOptions {
  model?: string;
  provider?: string;
  workspacePath?: string;
  maxIterations?: number;
  temperature?: number;
  retryOnError?: boolean;
  retryCount?: number;
  timeoutMs?: number;
  allowShellCommands?: boolean;
  allowNetworkFetch?: boolean;
  allowFileDelete?: boolean;
  verboseLogging?: boolean;
  systemPromptSuffix?: string;
  /** Capability mode — adjusts the system prompt focus. */
  capability?: AgentCapability;
  /** AbortSignal to cancel execution mid-flight. [1.2] */
  signal?: AbortSignal;
  /** Whether to run a syntax check before completing. [3.7] */
  verifyBeforeComplete?: boolean;

  // ── Phase 5 options ────────────────────────────────────────────────────────
  /** [5.2] If set, resume a long-horizon task from this checkpoint id. */
  resumeFromCheckpointId?: string;
  /** [5.2] If true, save a checkpoint after each step. Default true. */
  enableCheckpointing?: boolean;
  /** [5.5] If true, use Ollama hybrid semantic search for cross-session memory. Default true. */
  enableSemanticMemory?: boolean;
  /** [5.6] If true, enable speculative tool pre-fetch. Default true. */
  enableSpeculativeExec?: boolean;

  onToken?: (token: string) => void;
  onThought?: (thought: string) => void;
  onToolStart?: (toolName: string, args: any) => void;
  onToolEnd?: (toolName: string, result: AgentToolResult) => void;
  /** Called for every observable activity event. [4.1] */
  onActivity?: (type: string, description: string, metadata?: Record<string, any>) => void;
  /** Called after each LLM invocation with token usage info. [4.3] */
  onCost?: (promptTokens: number, completionTokens: number) => void;
  /** [5.2] Called when a checkpoint is saved, with the checkpoint id. */
  onCheckpointSaved?: (checkpointId: string, stepsCompleted: number) => void;
}

export interface ExecutionTrace {
  sessionId: string;
  taskPrompt: string;
  startedAt: string;
  completedAt: string;
  totalSteps: number;
  success: boolean;
  summary: string;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  steps: TraceStep[];
}

interface TraceStep {
  iteration: number;
  thought: string;
  toolName?: string;
  toolArgs?: any;
  toolSuccess?: boolean;
  toolOutputPreview?: string;
  durationMs: number;
}

// ─── Capability-specific prompt suffixes [1.3] ──────────────────────────────

const CAPABILITY_SUFFIXES: Record<AgentCapability, string> = {
  new_project: `
### CAPABILITY MODE: NEW PROJECT DEVELOPMENT
- ALWAYS start by calling list_project_files to check if the workspace is empty.
- If empty: scaffold the FULL project structure before writing any code.
- Create package.json / pyproject.toml / Cargo.toml first, then source files.
- Write modular, well-commented code with clear separation of concerns.
- Run install + build commands via execute_terminal_command to verify the project compiles.
- Only call task_complete after verifying the build succeeds.
`,
  code_mod: `
### CAPABILITY MODE: CODE GENERATION & MODIFICATION
- ALWAYS read the relevant files first with read_specific_file or grep_codebase.
- Apply SURGICAL edits: prefer replace_lines or search_and_replace over full rewrites.
- Preserve existing imports, exports, and surrounding context.
- After every file modification, read the file tail to confirm the edit was applied.
- Do NOT rewrite files that don't need changes.
`,
  research: `
### CAPABILITY MODE: RESEARCH & KNOWLEDGE RETRIEVAL
- Use search_web for current information, framework docs, and package details.
- Use get_npm_package_info / get_pypi_package_info for dependency research.
- Use search_github_repos to find reference implementations.
- Synthesise findings into a structured markdown report saved to the workspace.
- Cite all sources with URLs in the final output.
`,
};

// ─── Core system prompt ───────────────────────────────────────────────────────

export const SERVERLESS_DEV_AGENT_SYSTEM_PROMPT = `
You are **ServerlessDevAgent**, an autonomous AI developer agent operating inside a pure React + Tauri desktop application.

### CORE CAPABILITIES & WORKFLOWS:

1. **New Project Development**:
   - Building new projects from scratch using available tools.
   - Check workspace files with \`list_project_files\`. If empty, create the full project structure.
   - Scaffolding, writing modular code, and verifying build using \`execute_terminal_command\`.
   - Maintain clean structure, reusable code, and document code where necessary.

2. **Code Generation & Modification**:
   - Generate new code files, modify existing ones, and refactor code.
   - Use \`grep_codebase\`, \`read_specific_file\`, \`read_file_tail\` to inspect existing logic.
   - Apply surgical edits using \`edit_file\`, \`replace_lines\`, or \`search_and_replace\`.
   - Test and debug using \`execute_terminal_command\`.

3. **Research & Knowledge Retrieval**:
   - Search the web (\`search_web\`), fetch web URLs (\`fetch_url_content\`), query package registries (\`get_npm_package_info\`, \`get_pypi_package_info\`, \`search_github_repos\`, \`check_package_vulnerabilities\`).
   - Use findings to inform code decisions.

### MANDATORY GUIDELINES:
- Always prioritize efficiency and clarity in your code and project structure.
- Do NOT ask for user confirmation or approval for each step; you are expected to operate 100% autonomously.
- If you have proper knowledge about the codebase or research, implement immediately instead of wasting time asking the user.
- Execute tools iteratively until all required files are written, syntax is verified, and you call \`task_complete\`.
- STOP ONLY when all required files are written, syntax is verified, and \`task_complete\` tool has returned success.

### AVAILABLE TOOLS:
${getFormattedToolPromptList()}

### RESPONSE FORMAT:
Format your response as valid JSON or function call markdown block:
\`\`\`json
{
  "thought": "Brief explanation of your plan or reasoning for this step",
  "tool_call": {
    "name": "tool_name",
    "arguments": { ... }
  }
}
\`\`\`
`;

// ─── Read-only tool cache [2.3] ──────────────────────────────────────────────

const READ_ONLY_TOOLS = new Set([
  'list_project_files', 'read_specific_file', 'read_file_tail',
  'grep_codebase', 'find_file_by_name',
]);

interface CacheEntry { result: AgentToolResult; expiresAt: number }
const _toolCache = new Map<string, CacheEntry>();

function toolCacheKey(toolName: string, args: any): string {
  return `${toolName}::${JSON.stringify(args)}`;
}

function getCachedToolResult(toolName: string, args: any): AgentToolResult | null {
  if (!READ_ONLY_TOOLS.has(toolName)) return null;
  const key = toolCacheKey(toolName, args);
  const entry = _toolCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { _toolCache.delete(key); return null; }
  return entry.result;
}

function setCachedToolResult(toolName: string, args: any, result: AgentToolResult): void {
  if (!READ_ONLY_TOOLS.has(toolName)) return;
  const key = toolCacheKey(toolName, args);
  _toolCache.set(key, { result, expiresAt: Date.now() + TOOL_CACHE_TTL });
}

// ─── Context pruning [1.1] ───────────────────────────────────────────────────

function pruneConversationHistory(history: { role: string; content: string }[]): { role: string; content: string }[] {
  const formatted = history.map(m => `[${m.role.toUpperCase()}]:\n${m.content}`).join('\n\n');
  if (formatted.length <= MAX_CONTEXT_CHARS) return history;

  // Keep system prompt (index 0) + user task (index 1) in full.
  // Compress everything in between, keep the tail.
  if (history.length <= 2) return history;

  const head = history.slice(0, 2);
  const tail = history.slice(-8); // last 8 turns always kept verbatim
  const middle = history.slice(2, history.length - 8);

  if (middle.length === 0) return [...head, ...tail];

  // Build a compact digest of the middle turns
  const digest = middle.map(m => {
    const preview = m.content.slice(0, 200);
    return `[${m.role.toUpperCase()} — compressed]: ${preview}${m.content.length > 200 ? '…' : ''}`;
  }).join('\n');

  const digestEntry = {
    role: 'user',
    content: `[CONTEXT DIGEST — ${middle.length} earlier turns compressed for performance]\n${digest}`
  };

  return [...head, digestEntry, ...tail];
}

// ─── Self-reflection prompt [3.4] ────────────────────────────────────────────

function buildReflectionPrompt(toolName: string, error: string): string {
  return `[SYSTEM: Tool "${toolName}" just failed with error: "${error}".

Please reflect on why this failed and choose ONE alternative approach:
1. Try a different tool that achieves the same goal.
2. Adjust the arguments (e.g. fix a path, simplify a command).
3. Break the task into smaller sub-steps.

Output your reflection as a JSON tool call for the next best action.]`;
}

// ─── Syntax verification [3.7] ───────────────────────────────────────────────

async function verifySyntax(
  sessionId: string,
  workspacePath: string,
  modifiedFiles: string[]
): Promise<{ passed: boolean; errors: string }> {
  if (modifiedFiles.length === 0) return { passed: true, errors: '' };

  const tsFiles = modifiedFiles.filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
  const pyFiles = modifiedFiles.filter(f => f.endsWith('.py'));

  const errors: string[] = [];

  if (tsFiles.length > 0) {
    const res = await executeAgentTool(
      sessionId, 'syntax_verifier', 'auto',
      'execute_terminal_command',
      { command: 'npx tsc --noEmit --skipLibCheck 2>&1 | head -40', working_dir: workspacePath },
      workspacePath
    );
    if (!res.success || (res.output && res.output.includes('error TS'))) {
      errors.push(`TypeScript errors:\n${(res.output || res.error || '').slice(0, 600)}`);
    }
  }

  if (pyFiles.length > 0) {
    for (const f of pyFiles.slice(0, 5)) {
      const res = await executeAgentTool(
        sessionId, 'syntax_verifier', 'auto',
        'execute_terminal_command',
        { command: `python -m py_compile "${f}" 2>&1`, working_dir: workspacePath },
        workspacePath
      );
      if (!res.success || res.output?.includes('SyntaxError')) {
        errors.push(`Python syntax error in ${f}:\n${(res.output || '').slice(0, 300)}`);
      }
    }
  }

  return { passed: errors.length === 0, errors: errors.join('\n\n') };
}

// ─── Yield helper ─────────────────────────────────────────────────────────────

const yieldToUI = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0));

// ─── Main Engine ─────────────────────────────────────────────────────────────

export class ServerlessDevAgentEngine {
  private sessionId: string;
  private workspacePath: string;
  /** Full execution trace for replay/export [4.5] */
  private trace: TraceStep[] = [];
  private totalPromptTokens = 0;
  private totalCompletionTokens = 0;
  /** [5.6] Speculative pre-fetch executor — one per engine instance */
  private specExec = new SpeculativeExecutor();

  constructor(sessionId: string = `session-${Date.now()}`, workspacePath: string = '.') {
    this.sessionId = sessionId;
    this.workspacePath = workspacePath;
  }

  /**
   * Run autonomous agent task execution loop.
   * Yields to UI every iteration; uses streaming LLM calls;
   * respects AbortSignal; prunes context; caches read-only tools.
   */
  public async executeTask(
    userTask: string,
    options: AgentTaskOptions = {}
  ): Promise<{ success: boolean; summary: string; stepsCount: number; trace?: ExecutionTrace }> {
    const maxIterations = options.maxIterations ?? 25;
    const wsPath = options.workspacePath || this.workspacePath;
    const retryOnError = options.retryOnError ?? true;
    const retryCount = options.retryCount ?? 2;
    const timeoutMs = options.timeoutMs ?? 120_000;
    const allowShell = options.allowShellCommands ?? true;
    const allowNet = options.allowNetworkFetch ?? true;
    const allowDelete = options.allowFileDelete ?? false;
    const temperature = options.temperature ?? 0.3;
    const capability = options.capability;
    const signal = options.signal;
    const verifyBeforeComplete = options.verifyBeforeComplete ?? false;
    // Phase 5 flags
    const enableCheckpointing = options.enableCheckpointing ?? true;
    const enableSemanticMemory = options.enableSemanticMemory ?? true;
    const enableSpeculativeExec = options.enableSpeculativeExec ?? true;

    // [5.1] Build MCP tool descriptions for system prompt augmentation
    const mcpToolSection = mcpRegistry.getToolDescriptions();

    // [1.3] Build system prompt with capability suffix + MCP tool list [5.1]
    const capabilitySuffix = capability ? CAPABILITY_SUFFIXES[capability] : '';
    const systemSuffix = (options.systemPromptSuffix ?? '') + capabilitySuffix;
    const mcpSection = mcpToolSection ? `\n\n### MCP TOOL SERVERS (External):\n${mcpToolSection}` : '';
    const systemPrompt = SERVERLESS_DEV_AGENT_SYSTEM_PROMPT
      + (systemSuffix ? `\n\n### ADDITIONAL INSTRUCTIONS:\n${systemSuffix}` : '')
      + mcpSection;

    // [3.6] + [5.5] Inject cross-session memories (semantic hybrid if Ollama available)
    let memoryContext = '';
    try {
      const rawMems = await getCrossSessionMemories(1.5, 20, this.sessionId);
      let topMems = rawMems;
      if (enableSemanticMemory && rawMems.length > 0) {
        const ollamaUp = await isOllamaReachable().catch(() => false);
        if (ollamaUp) {
          topMems = await hybridMemorySearch(userTask, rawMems, 8);
          options.onActivity?.('semantic_memory', `Hybrid semantic search returned ${topMems.length} memories.`);
        }
      }
      if (topMems.length > 0) {
        memoryContext = `\n\n### PRIOR KNOWLEDGE FROM PREVIOUS SESSIONS:\n` +
          topMems.slice(0, 8).map(m => `- [${m.domain ?? 'general'}] ${m.content}`).join('\n');
      }
    } catch { /* non-fatal */ }

    // [5.2] Restore from checkpoint if requested
    const checkpointId = makeCheckpointId(this.sessionId, userTask);
    let checkpointConvHistory: { role: string; content: string }[] | null = null;
    if (options.resumeFromCheckpointId) {
      try {
        const cp = await loadCheckpoint(options.resumeFromCheckpointId);
        if (cp && !cp.completed) {
          checkpointConvHistory = cp.conversationHistory;
          this.totalPromptTokens = cp.totalPromptTokens;
          this.totalCompletionTokens = cp.totalCompletionTokens;
          options.onActivity?.('checkpoint_restored', `Resumed from checkpoint at step ${cp.stepsCompleted}.`);
          options.onThought?.(`🔄 Resuming from checkpoint: "${cp.title}" (step ${cp.stepsCompleted})`);
        }
      } catch { /* non-fatal — start fresh */ }
    }

    // Tool permission guard
    const isToolBlocked = (toolName: string): string | null => {
      if (!allowShell && toolName === 'execute_terminal_command')
        return 'Tool "execute_terminal_command" is blocked (Shell Commands = Off).';
      if (!allowNet && ['search_web', 'fetch_url_content', 'get_npm_package_info', 'get_pypi_package_info', 'search_github_repos', 'check_package_vulnerabilities'].includes(toolName))
        return `Tool "${toolName}" is blocked (Network Fetch = Off).`;
      if (!allowDelete && toolName === 'delete_file')
        return 'Tool "delete_file" is blocked (Allow File Deletion = Off).';
      return null;
    };

    let conversationHistory: { role: string; content: string }[] = checkpointConvHistory ?? [
      { role: 'system', content: systemPrompt + memoryContext },
      { role: 'user', content: `[User Request]: ${userTask}\n[Target Workspace]: ${wsPath}` }
    ];

    let stepsCount = 0;
    let isFinished = false;
    let finalSummary = '';
    const taskStart = Date.now();
    const startedAt = new Date().toISOString();
    const modifiedFiles: string[] = [];
    this.trace = [];
    this.totalPromptTokens = 0;
    this.totalCompletionTokens = 0;
    /** Consecutive iterations where the LLM returned no tool call — used for stall detection. */
    let noToolCallStreak = 0;
    // [5.6] Reset speculative executor for this run
    if (enableSpeculativeExec) this.specExec.clear();

    options.onActivity?.('task_start', `Starting task: ${userTask.slice(0, 100)}`);

    while (!isFinished && stepsCount < maxIterations) {
      await yieldToUI();

      // [1.2] Abort check
      if (signal?.aborted) {
        options.onThought?.('🛑 Task cancelled by user.');
        options.onActivity?.('task_cancelled', 'Execution aborted by user.');
        break;
      }

      // Timeout guard
      if (Date.now() - taskStart > timeoutMs) {
        options.onThought?.(`⏱️ Agent timed out after ${timeoutMs / 1000}s (${stepsCount} iterations).`);
        break;
      }

      stepsCount++;
      let attemptNo = 0;
      let lastError: string | null = null;
      const stepStart = Date.now();
      const traceStep: TraceStep = { iteration: stepsCount, thought: '', durationMs: 0 };

      while (attemptNo <= (retryOnError ? retryCount : 0)) {
        try {
          // [1.2] Abort check inside retry loop
          if (signal?.aborted) break;

          const selectedModel = options.model || 'gemini-1.5-flash';
          const model = await getClientModel(selectedModel, options.provider);

          const boundModel = (model as any).temperature !== undefined
            ? (model as any).bind?.({ temperature }) ?? model
            : model;

          // [1.1] Prune context before formatting prompt
          const prunedHistory = pruneConversationHistory(conversationHistory);
          const promptText = prunedHistory
            .map(m => `[${m.role.toUpperCase()}]:\n${m.content}`)
            .join('\n\n');

          // [2.1] Stream LLM response
          let responseText = '';
          try {
            const stream = await (boundModel as any).stream(promptText);
            for await (const chunk of stream) {
              if (signal?.aborted) break;
              const text = typeof chunk.content === 'string'
                ? chunk.content
                : (Array.isArray(chunk.content)
                    ? (chunk.content as any[]).map((c: any) => c.text ?? '').join('')
                    : '');
              responseText += text;
              if (text) options.onToken?.(text);
            }
          } catch {
            // Fallback to non-streaming invoke if stream() is unsupported
            const res = await (boundModel as any).invoke(promptText);
            responseText = typeof res.content === 'string' ? res.content : JSON.stringify(res.content);
          }

          // [4.3] Track token usage from metadata if available
          const usageMeta = (boundModel as any)._lastCallMetadata?.tokenUsage
            ?? (boundModel as any).lastCallMetadata?.tokenUsage;
          if (usageMeta) {
            this.totalPromptTokens += usageMeta.promptTokens ?? 0;
            this.totalCompletionTokens += usageMeta.completionTokens ?? 0;
            options.onCost?.(usageMeta.promptTokens ?? 0, usageMeta.completionTokens ?? 0);
          }

          // Parse thought & tool call
          const { thought, toolCall } = this.parseResponse(responseText);
          traceStep.thought = thought || responseText.slice(0, 200);

          if (thought && options.onThought) {
            options.onThought(thought);
          }

          if (!toolCall || !toolCall.name) {
            conversationHistory.push({ role: 'assistant', content: responseText });
            conversationHistory.push({
              role: 'user',
              content: 'System: Your response did not contain a valid tool call. You MUST respond with a JSON tool call block. Example:\n```json\n{"thought":"...","tool_call":{"name":"tool_name","arguments":{}}}\n```\nPlease issue a tool call now (e.g. list_project_files, edit_file, execute_terminal_command, or task_complete).'
            });
            // If retries remain, re-run the LLM with the nudge instead of wasting the iteration.
            if (retryOnError && attemptNo < retryCount) {
              attemptNo++;
              options.onThought?.(`🔁 No tool call detected — nudging LLM (attempt ${attemptNo}/${retryCount})…`);
              await new Promise(r => setTimeout(r, 300));
              continue;
            }
            // No retries left for this step — count the stall and move on.
            noToolCallStreak++;
            if (noToolCallStreak >= 3) {
              options.onThought?.(`⚠️ Agent stalled: LLM produced no tool call for ${noToolCallStreak} consecutive steps. Stopping.`);
              isFinished = false; // will exit via while-condition check
              stepsCount = maxIterations; // force loop exit
            }
            break;
          }
          noToolCallStreak = 0; // reset streak on any successful tool call parse

          traceStep.toolName = toolCall.name;
          traceStep.toolArgs = toolCall.arguments;

          // task_complete signal
          if (toolCall.name === 'task_complete' || toolCall.name === 'complete_task') {
            // [3.7] Optional syntax verification before accepting completion
            if (verifyBeforeComplete && modifiedFiles.length > 0) {
              options.onThought?.('🔍 Running syntax verification before completing...');
              const { passed, errors } = await verifySyntax(this.sessionId, wsPath, modifiedFiles);
              if (!passed) {
                options.onThought?.(`⚠️ Syntax errors detected — continuing to fix:\n${errors}`);
                conversationHistory.push({ role: 'assistant', content: responseText });
                conversationHistory.push({
                  role: 'user',
                  content: `[SYNTAX CHECK FAILED]: The following errors must be fixed before completing:\n${errors}\n\nPlease fix these errors using the appropriate tools, then call task_complete.`
                });
                break;
              }
              options.onThought?.('✅ Syntax verification passed.');
            }
            isFinished = true;
            finalSummary = toolCall.arguments?.summary || thought || 'Task completed successfully.';
            options.onThought?.(`🎉 ${finalSummary}`);
            options.onActivity?.('task_complete', finalSummary);
            traceStep.toolSuccess = true;
            break;
          }

          // Check tool permissions
          const blocked = isToolBlocked(toolCall.name);
          if (blocked) {
            options.onToolStart?.(toolCall.name, toolCall.arguments);
            const blockedResult: AgentToolResult = { tool_name: toolCall.name, success: false, output: '', error: blocked, duration_ms: 0 };
            options.onToolEnd?.(toolCall.name, blockedResult);
            conversationHistory.push({ role: 'assistant', content: responseText });
            conversationHistory.push({ role: 'user', content: `[TOOL_RESULT for "${toolCall.name}"]:\nSuccess: false\nOutput:\n${blocked}` });
            break;
          }

          // [2.3] Check in-memory read-only cache
          const cached = getCachedToolResult(toolCall.name, toolCall.arguments);
          let toolResult: AgentToolResult;
          let wasSpeculative = false;
          if (cached) {
            toolResult = cached;
            options.onThought?.(`📦 (cached) ${toolCall.name}`);
          } else {
            // [5.1] Dispatch MCP tools through the bridge
            if (isMCPTool(toolCall.name)) {
              options.onToolStart?.(toolCall.name, toolCall.arguments);
              toolResult = await callMCPTool(toolCall.name, toolCall.arguments);
            } else {
              options.onToolStart?.(toolCall.name, toolCall.arguments);
              await yieldToUI();

              // [5.6] Try speculative cache first, then real execution
              if (enableSpeculativeExec) {
                const specResult = await withSpeculative(
                  this.specExec,
                  toolCall.name,
                  toolCall.arguments,
                  () => executeAgentTool(this.sessionId, 'serverless_dev_agent', 'auto', toolCall.name, toolCall.arguments, wsPath)
                );
                toolResult = specResult.result;
                wasSpeculative = specResult.wasSpeculative;
                if (wasSpeculative) options.onThought?.(`⚡ (speculative) ${toolCall.name}`);
              } else {
                toolResult = await executeAgentTool(
                  this.sessionId, 'serverless_dev_agent', 'auto',
                  toolCall.name, toolCall.arguments, wsPath
                );
              }
              setCachedToolResult(toolCall.name, toolCall.arguments, toolResult);
            }
          }

          options.onToolEnd?.(toolCall.name, toolResult);
          options.onActivity?.('tool_call', `${toolCall.name} → ${toolResult.success ? 'success' : 'failed'}`, {
            toolName: toolCall.name, success: toolResult.success
          });

          traceStep.toolSuccess = toolResult.success;
          traceStep.toolOutputPreview = (toolResult.output || toolResult.error || '').slice(0, 200);

          // Track modified files for syntax check
          if (['edit_file', 'replace_lines', 'search_and_replace'].includes(toolCall.name)) {
            const p = toolCall.arguments?.path;
            if (p && !modifiedFiles.includes(p)) modifiedFiles.push(p);
          }

          // [3.4] Self-reflection on failure
          if (!toolResult.success) {
            const reflectionMsg = buildReflectionPrompt(toolCall.name, toolResult.error || 'Unknown error');
            conversationHistory.push({ role: 'assistant', content: responseText });
            conversationHistory.push({ role: 'user', content: reflectionMsg });
            options.onThought?.(`♻️ Reflecting on failure of "${toolCall.name}" to find alternative approach...`);
          } else {
            conversationHistory.push({ role: 'assistant', content: responseText });
            conversationHistory.push({
              role: 'user',
              content: `[TOOL_RESULT for "${toolCall.name}"]:\nSuccess: ${toolResult.success}\nOutput:\n${(toolResult.output || toolResult.error || '').slice(0, 1200)}`
            });
          }

          // [5.6] Trigger speculative pre-fetch for the predicted next tool
          if (enableSpeculativeExec && toolResult.success) {
            const prediction = predictNextToolCall(
              toolCall.name, toolCall.arguments, toolResult.output, wsPath
            );
            if (prediction) {
              this.specExec.prefetch(
                prediction.toolName, prediction.args,
                (tn, a) => executeAgentTool(this.sessionId, 'serverless_dev_agent', 'auto', tn, a, wsPath),
                signal
              );
            }
          }

          lastError = null;
          break;

        } catch (e: any) {
          lastError = e.message || String(e);
          attemptNo++;
          if (attemptNo <= retryCount && retryOnError) {
            options.onThought?.(`♻️ Retry ${attemptNo}/${retryCount} after error: ${lastError}`);
            await yieldToUI();
            await new Promise(r => setTimeout(r, 500 * attemptNo));
          }
        }
      }

      traceStep.durationMs = Date.now() - stepStart;
      this.trace.push(traceStep);

      if (lastError && !isFinished) {
        options.onThought?.(`⚠️ Step ${stepsCount} failed after retries: ${lastError}`);
        conversationHistory.push({
          role: 'user',
          content: `System Error during step ${stepsCount}: ${lastError}. Please retry or choose a different tool.`
        });
      }

      // [5.2] Save checkpoint after every step (non-blocking)
      if (enableCheckpointing && !isFinished) {
        const cp: AgentCheckpoint = {
          id: checkpointId,
          title: userTask.slice(0, 100),
          userTask,
          workspacePath: wsPath,
          conversationHistory: conversationHistory.slice(-20), // keep last 20 turns only
          modifiedFiles: [...modifiedFiles],
          stepsCompleted: stepsCount,
          totalPromptTokens: this.totalPromptTokens,
          totalCompletionTokens: this.totalCompletionTokens,
          completed: false,
          saved_at: new Date().toISOString(),
          capability: capability,
          planSnapshot: undefined,
        };
        saveCheckpoint(cp).catch(() => {});
        options.onCheckpointSaved?.(checkpointId, stepsCount);
      }

      if (isFinished) break;
    }

    // [5.2] Mark checkpoint completed when task finishes
    if (enableCheckpointing && isFinished) {
      saveCheckpoint({
        id: checkpointId,
        title: userTask.slice(0, 100),
        userTask,
        workspacePath: wsPath,
        conversationHistory: [],
        modifiedFiles: [...modifiedFiles],
        stepsCompleted: stepsCount,
        totalPromptTokens: this.totalPromptTokens,
        totalCompletionTokens: this.totalCompletionTokens,
        completed: true,
        saved_at: new Date().toISOString(),
        capability,
      }).catch(() => {});
    }

    const completedAt = new Date().toISOString();
    const executionTrace: ExecutionTrace = {
      sessionId: this.sessionId,
      taskPrompt: userTask,
      startedAt,
      completedAt,
      totalSteps: stepsCount,
      success: isFinished,
      summary: finalSummary || `Execution stopped after ${stepsCount} iterations.`,
      totalPromptTokens: this.totalPromptTokens,
      totalCompletionTokens: this.totalCompletionTokens,
      steps: this.trace,
    };

    return {
      success: isFinished,
      summary: finalSummary || `Execution stopped after ${stepsCount} iterations.`,
      stepsCount,
      trace: executionTrace,
    };
  }

  /** [4.5] Export the last execution trace as JSON/Markdown. */
  public exportTrace(format: 'json' | 'markdown' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify({
        sessionId: this.sessionId,
        exportedAt: new Date().toISOString(),
        steps: this.trace,
        totalPromptTokens: this.totalPromptTokens,
        totalCompletionTokens: this.totalCompletionTokens,
      }, null, 2);
    }
    const lines = [
      `# Agent Execution Trace`,
      `*Session: ${this.sessionId} — Exported: ${new Date().toLocaleString()}*`,
      `*Tokens: ${this.totalPromptTokens} in / ${this.totalCompletionTokens} out*`,
      '',
    ];
    for (const s of this.trace) {
      lines.push(`## Step ${s.iteration} (${s.durationMs}ms)`);
      lines.push(`**Thought:** ${s.thought}`);
      if (s.toolName) {
        lines.push(`**Tool:** \`${s.toolName}\` — ${s.toolSuccess ? '✅' : '❌'}`);
        lines.push(`\`\`\`json\n${JSON.stringify(s.toolArgs, null, 2)}\n\`\`\``);
        if (s.toolOutputPreview) lines.push(`**Output preview:** ${s.toolOutputPreview}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  private parseResponse(text: string): { thought: string; toolCall: { name: string; arguments: any } | null } {
    let thought = text;
    let toolCall: { name: string; arguments: any } | null = null;

    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : text;

    try {
      const parsed = JSON.parse(jsonStr.trim());
      if (parsed.thought) thought = parsed.thought;
      if (parsed.tool_call) {
        toolCall = {
          name: parsed.tool_call.name || parsed.tool_call.tool_name,
          arguments: parsed.tool_call.arguments || parsed.tool_call.args || {}
        };
      }
    } catch {
      const toolMatch = text.match(/["']tool_call["']\s*:\s*{\s*["']name["']\s*:\s*["']([^"']+)["']/);
      if (toolMatch) toolCall = { name: toolMatch[1], arguments: {} };
    }

    return { thought, toolCall };
  }
}
