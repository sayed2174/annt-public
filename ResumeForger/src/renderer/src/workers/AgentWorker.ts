/**
 * 🧵 AgentWorker — Web Worker host for ServerlessDevAgentEngine
 * [1.5] Runs the engine off the main thread to prevent Windows "Not Responding".
 *
 * Communication protocol:
 *  Parent → Worker  (postMessage with WorkerRequest)
 *  Worker → Parent  (postMessage with WorkerEvent)
 *
 * Usage (from UI):
 *   const worker = new Worker(new URL('./AgentWorker.ts', import.meta.url), { type: 'module' });
 *   worker.postMessage({ type: 'start', ... });
 *   worker.onmessage = (e) => handleWorkerEvent(e.data);
 *   worker.postMessage({ type: 'cancel' }); // to abort
 */

import { ServerlessDevAgentEngine, AgentCapability } from '../services/agent/serverlessDevAgentEngine';

// ─── Message Types ────────────────────────────────────────────────────────────

export interface WorkerStartRequest {
  type: 'start';
  sessionId: string;
  workspacePath: string;
  taskPrompt: string;
  model: string;
  provider?: string;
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
  capability?: AgentCapability;
  verifyBeforeComplete?: boolean;
  // ── Phase 5 ────────────────────────────────────────────────────────────────
  /** [5.2] Checkpoint id to resume from */
  resumeFromCheckpointId?: string;
  /** [5.2] Enable step-level checkpointing */
  enableCheckpointing?: boolean;
  /** [5.5] Use Ollama hybrid semantic memory */
  enableSemanticMemory?: boolean;
  /** [5.6] Enable speculative pre-fetch */
  enableSpeculativeExec?: boolean;
}

export interface WorkerCancelRequest { type: 'cancel' }

export type WorkerRequest = WorkerStartRequest | WorkerCancelRequest;

export interface WorkerThoughtEvent   { type: 'thought';    content: string }
export interface WorkerTokenEvent     { type: 'token';      content: string }
export interface WorkerToolStartEvent { type: 'tool_start'; toolName: string; args: any }
export interface WorkerToolEndEvent   { type: 'tool_end';   toolName: string; success: boolean; output: string; error?: string; durationMs: number }
export interface WorkerActivityEvent  { type: 'activity';   eventType: string; description: string; metadata?: Record<string, any> }
export interface WorkerCostEvent       { type: 'cost';        promptTokens: number; completionTokens: number }
export interface WorkerDoneEvent       { type: 'done';        success: boolean; summary: string; stepsCount: number; trace?: any }
export interface WorkerErrorEvent      { type: 'error';       message: string }
/** [5.2] Emitted every time a step checkpoint is saved. */
export interface WorkerCheckpointEvent { type: 'checkpoint';  checkpointId: string; stepsCompleted: number }

export type WorkerEvent =
  | WorkerThoughtEvent | WorkerTokenEvent | WorkerToolStartEvent
  | WorkerToolEndEvent | WorkerActivityEvent | WorkerCostEvent
  | WorkerDoneEvent | WorkerErrorEvent | WorkerCheckpointEvent;

// ─── Worker body ──────────────────────────────────────────────────────────────

let abortController: AbortController | null = null;

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'cancel') {
    abortController?.abort();
    return;
  }

  if (msg.type !== 'start') return;

  abortController = new AbortController();
  const signal = abortController.signal;

  const engine = new ServerlessDevAgentEngine(msg.sessionId, msg.workspacePath);

  const send = (ev: WorkerEvent) => (self as any).postMessage(ev);

  try {
    const result = await engine.executeTask(msg.taskPrompt, {
      model: msg.model,
      provider: msg.provider,
      workspacePath: msg.workspacePath,
      maxIterations: msg.maxIterations,
      temperature: msg.temperature,
      retryOnError: msg.retryOnError,
      retryCount: msg.retryCount,
      timeoutMs: msg.timeoutMs,
      allowShellCommands: msg.allowShellCommands,
      allowNetworkFetch: msg.allowNetworkFetch,
      allowFileDelete: msg.allowFileDelete,
      verboseLogging: msg.verboseLogging,
      systemPromptSuffix: msg.systemPromptSuffix,
      capability: msg.capability,
      verifyBeforeComplete: msg.verifyBeforeComplete,
      // ── Phase 5 ────────────────────────────────────────────────────────────
      resumeFromCheckpointId: msg.resumeFromCheckpointId,
      enableCheckpointing: msg.enableCheckpointing,
      enableSemanticMemory: msg.enableSemanticMemory,
      enableSpeculativeExec: msg.enableSpeculativeExec,
      signal,
      onToken: (content) => send({ type: 'token', content }),
      onThought: (content) => send({ type: 'thought', content }),
      onToolStart: (toolName, args) => send({ type: 'tool_start', toolName, args }),
      onToolEnd: (toolName, result) => send({
        type: 'tool_end',
        toolName,
        success: result.success,
        output: result.output || '',
        error: result.error,
        durationMs: result.duration_ms,
      }),
      onActivity: (eventType, description, metadata) => send({ type: 'activity', eventType, description, metadata }),
      onCheckpointSaved: (checkpointId, stepsCompleted) => send({ type: 'checkpoint', checkpointId, stepsCompleted }),
      onCost: (promptTokens, completionTokens) => send({ type: 'cost', promptTokens, completionTokens }),
    });

    send({ type: 'done', success: result.success, summary: result.summary, stepsCount: result.stepsCount, trace: result.trace });
  } catch (e: any) {
    send({ type: 'error', message: e.message || String(e) });
  }
};
