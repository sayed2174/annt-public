/**
 * 🤖 AI Store — Workspace-aware agentic IDE state management
 * Sessions are bound to workspace folders. The agent reads/writes
 * directly to the user's local disk via the backend tools.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { devAPI, sessionsAPI } from '../services/apiClient'
import { parseSSEData, type SSEEvent } from '../utils/streamingParser'
import { processToolCalls, resetToolCallTracker } from '../utils/agentToolExecutor'
import { showToast } from '../utils/toast'
import modelsData from '../config/models.json'
import type { AgentTreeNode, ActivityEvent, TaskLedgerEntry, BlackboardEntry } from '../types/agentTypes'

// ── Serverless mode helper (Default: true) ────────────────────────────────────
const isServerless = () => { try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true } }

// Serverless localStorage-backed sessions
const SL_SESSIONS_KEY = 'awms-serverless-sessions'
function slLoadSessions(): Session[] {
  try { const s = localStorage.getItem(SL_SESSIONS_KEY); return s ? JSON.parse(s) : [] } catch { return [] }
}
function slSaveSessions(sessions: Session[]) {
  try { localStorage.setItem(SL_SESSIONS_KEY, JSON.stringify(sessions)) } catch {}
}


// ============================================================================
// TYPES
// ============================================================================

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  agentName?: string
  agentType?: string
  intent?: string
  confidence?: number
  thinking?: string
  codeBlocks?: any[]
  isStreaming?: boolean
}

export interface Session {
  id: string
  title?: string
  name?: string
  workspace_path?: string | null
  description?: string
  created_at?: string
  updated_at?: string
}

export interface ProjectFile {
  filename: string
  language: string
  code: string
  action?: string
}

export interface AgentThought {
  step: string
  reasoning: string
  agent_name?: string
  timestamp: string
  type?: 'thinking' | 'plan' | 'action' | 'observation' | 'tool'
  plan?: string
  workers?: string[]
}

export interface ModelInfo {
  id: string
  name: string
  provider: string
  max_tokens: number
  is_active?: boolean
  [key: string]: any
}

// ============================================================================
// STORE
// ============================================================================

interface AIState {
  // Session Management
  sessions: Session[]
  activeSessionId: string | null

  // Messages
  messages: ChatMessage[]
  isStreaming: boolean
  isStreamPaused: boolean
  isLoading: boolean
  streamAbortController: AbortController | null

  // Agent State
  currentAgent: string | null
  agentThoughts: AgentThought[]

  // Query Optimizer System
  useQueryOptimizer: boolean
  optimizerModel: string
  isOptimizingQuery: boolean
  lastOptimizedQuery: string | null

  // Project Files (from streaming code responses)
  projectFiles: ProjectFile[]

  // AI Settings
  model: string
  availableModels: ModelInfo[]
  useMultiAgent: boolean
  temperature: number
  maxTokens: number

  // Error
  error: string | null

  // Human-in-the-Loop approvals
  pendingApproval: { approvalId: string; tool: string; details: any } | null
  resolveApproval: (status: 'approved' | 'cancelled') => Promise<void>

  // Initialization
  _initialized: boolean

  // ── Advanced Agentic Observability ──────────────────────────────────────
  agentTree: Record<string, AgentTreeNode>   // agentId -> node
  activityFeed: ActivityEvent[]
  taskLedger: TaskLedgerEntry[]
  blackboard: BlackboardEntry[]

  // Actions
  addAgentTreeNode: (node: AgentTreeNode) => void
  updateAgentTreeNode: (agentId: string, update: Partial<AgentTreeNode>) => void
  addActivityEvent: (event: ActivityEvent) => void
  setTaskLedger: (tasks: TaskLedgerEntry[]) => void
  updateTaskStatus: (taskId: string, status: string, agentId?: string) => void
  upsertBlackboardEntry: (entry: BlackboardEntry) => void
  clearAgentObservability: () => void

  // ── Session Actions ──
  fetchSessions: () => Promise<void>
  createSession: (title: string, workspacePath?: string) => Promise<Session | null>
  renameSession: (id: string, title: string) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  clearSessionHistory: (id: string) => Promise<void>
  setActiveSession: (id: string) => void
  bindWorkspaceToSession: (sessionId: string, workspacePath: string) => Promise<void>
  initializeActiveSession: () => Promise<void>

  // ── Message Actions ──
  sendMessage: (message: string) => Promise<void>
  optimizePrompt: (query: string) => Promise<string>
  addMessage: (msg: ChatMessage) => void
  updateMessage: (id: string, update: Partial<ChatMessage>) => void
  updateLastMessage: (update: Partial<ChatMessage>) => void
  clearMessages: () => void

  // ── Stream Control ──
  cancelStream: () => void
  pauseStream: () => void
  resumeStream: () => void

  // ── Project Files ──
  setProjectFiles: (files: ProjectFile[]) => void
  clearProjectFiles: () => void
  saveFileToWorkspace: (filename: string, code: string) => Promise<boolean>
  uploadFiles: (files: File[]) => Promise<any>
  scanCodebase: () => Promise<any>

  // ── Settings ──
  setModel: (m: string) => void
  setOptimizerModel: (m: string) => void
  setUseQueryOptimizer: (v: boolean) => void
  setUseMultiAgent: (v: boolean) => void
  setTemperature: (t: number) => void
  setMaxTokens: (t: number) => void

  // ── Model Management ──
  fetchModels: () => void
  addModel: (model: ModelInfo) => void
  deleteModel: (modelId: string) => void
  updateModel: (modelId: string, updates: Partial<ModelInfo>) => void
  resetModels: () => void

  // ── State Fetch ──
  fetchSessionState: () => Promise<void>

  // ── Reset ──
  reset: () => void
}

export const useAIStore = create<AIState>()(
  persist(
    (set, get) => ({
      // Initial State
      sessions: [],
      activeSessionId: null,
      activeFlavor: 'universal',
      messages: [],
      isStreaming: false,
      isStreamPaused: false,
      isLoading: false,
      streamAbortController: null,
      currentAgent: null,
      agentThoughts: [],
      intentDetected: null,
      intentConfidence: 0,
      projectFiles: [],
      model: (modelsData as ModelInfo[]).find(m => m.is_default)?.id || (modelsData[0] ? modelsData[0].id : 'mistral-large-latest'),
      availableModels: (modelsData as ModelInfo[]).filter(m => m.is_active !== false),
      useMultiAgent: false,
      temperature: 0.7,
      maxTokens: 8192,
      useQueryOptimizer: true,
      optimizerModel: (modelsData as ModelInfo[]).find(m => m.is_default)?.id || 'gemini-1.5-flash',
      isOptimizingQuery: false,
      lastOptimizedQuery: null,
      error: null,
      _initialized: false,
      pendingApproval: null,
      // Advanced agentic observability
      agentTree: {},
      activityFeed: [],
      taskLedger: [],
      blackboard: [],

      // ── Session Actions ────────────────────────────────────────────

      fetchSessions: async () => {
        try {
          if (isServerless()) {
            const sessions = slLoadSessions()
            set({ sessions, _initialized: true })
            return
          }

          // Guard: don't call backend without auth
          const { useAuthStore } = await import('./authStore')
          const { isAuthenticated, demoMode } = useAuthStore.getState()
          if (!isAuthenticated && !demoMode) {
            set({ sessions: [], _initialized: true })
            return
          }

          const data = await sessionsAPI.listSessions()
          const sessions = data.sessions || data || []
          set({ sessions })

          // Auto-initialize: if we have a persisted activeSessionId, hydrate it
          const { activeSessionId, _initialized } = get()
          if (activeSessionId && !_initialized && sessions.length > 0) {
            const exists = sessions.some((s: Session) => s.id === activeSessionId)
            if (exists) {
              set({ _initialized: true })
              get().fetchSessionState()
            } else {
              // Persisted session no longer exists on server
              set({ activeSessionId: null, messages: [], _initialized: true })
            }
          } else if (!_initialized) {
            set({ _initialized: true })
          }
        } catch (err: any) {
          // 401 handled by apiClient interceptor (opens modal automatically)
          if ((err as any)?.response?.status !== 401) {
            console.error('Failed to fetch sessions:', err)
          }
          set({ error: err.message, _initialized: true })

        }
      },

      initializeActiveSession: async () => {
        const { activeSessionId, _initialized, sessions } = get()
        if (_initialized || !activeSessionId) return

        // If sessions already loaded, hydrate immediately
        if (sessions.length > 0) {
          const exists = sessions.some(s => s.id === activeSessionId)
          if (exists) {
            set({ _initialized: true })
            await get().fetchSessionState()
          } else {
            set({ activeSessionId: null, messages: [], _initialized: true })
          }
        }
        // Otherwise fetchSessions() will handle it when it completes
      },

      createSession: async (title, workspacePath?: string) => {
        try {
          if (isServerless()) {
            const session: Session = {
              id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              title,
              name: title,
              workspace_path: workspacePath ?? null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }
            const sessions = slLoadSessions()
            sessions.unshift(session)
            slSaveSessions(sessions)
            set(s => ({ sessions: [session, ...s.sessions], activeSessionId: session.id, messages: [], projectFiles: [], agentThoughts: [] }))
            showToast('Session created', 'success')
            return session
          }
          const session = await sessionsAPI.createSession(title, workspacePath)
          set(s => ({ sessions: [session, ...s.sessions], activeSessionId: session.id, messages: [], projectFiles: [], agentThoughts: [] }))
          showToast('Session created', 'success')
          return session
        } catch (err: any) {
          showToast(err.message || 'Failed to create session', 'error')
          return null
        }
      },

      deleteSession: async (id) => {
        try {
          if (isServerless()) {
            const sessions = slLoadSessions().filter(s => s.id !== id)
            slSaveSessions(sessions)
            set(s => ({
              sessions: s.sessions.filter(x => x.id !== id),
              ...(s.activeSessionId === id ? { activeSessionId: null, messages: [], projectFiles: [] } : {}),
            }))
            showToast('Session deleted', 'info')
            return
          }
          await sessionsAPI.deleteSession(id)
          set(s => ({
            sessions: s.sessions.filter(x => x.id !== id),
            ...(s.activeSessionId === id ? { activeSessionId: null, messages: [], projectFiles: [] } : {}),
          }))
          showToast('Session deleted', 'info')
        } catch (err: any) {
          showToast(err.message || 'Failed to delete session', 'error')
        }
      },

      renameSession: async (id, title) => {
        try {
          if (isServerless()) {
            const sessions = slLoadSessions().map(s => s.id === id ? { ...s, title, name: title } : s)
            slSaveSessions(sessions)
            set(s => ({ sessions: s.sessions.map(x => x.id === id ? { ...x, title, name: title } : x) }))
            showToast('Session renamed', 'success')
            return
          }
          await sessionsAPI.updateSession(id, { title })
          set(s => ({
            sessions: s.sessions.map(x => x.id === id ? { ...x, title, name: title } : x),
          }))
          showToast('Session renamed', 'success')
        } catch (err: any) {
          showToast(err.message || 'Failed to rename session', 'error')
        }
      },

      clearSessionHistory: async (id) => {
        try {
          await devAPI.clearHistory(id)
          if (get().activeSessionId === id) {
            set({ messages: [], agentThoughts: [], projectFiles: [] })
          }
          showToast('History cleared', 'success')
        } catch (err: any) {
          showToast(err.message || 'Failed to clear history', 'error')
        }
      },

      /**
       * Switch to a session. If the session has a bound workspace_path,
       * automatically open it in the file explorer.
       */
      setActiveSession: (id) => {
        // Guard: skip if already active to prevent cascading re-renders
        if (get().activeSessionId === id) return

        const session = get().sessions.find(s => s.id === id)
        set({ activeSessionId: id, messages: [], projectFiles: [], agentThoughts: [], error: null, currentAgent: null })

        // Auto-open the session's workspace in the explorer
        if (session?.workspace_path) {
          import('./fileStore').then(({ useFileStore }) => {
            const currentPath = useFileStore.getState().workspacePath
            if (currentPath !== session.workspace_path) {
              useFileStore.getState().openWorkspace(session.workspace_path!)
            }
          }).catch(() => {})
        }

        get().fetchSessionState()
      },

      /**
       * Bind a workspace path to a session (persists to backend DB).
       */
      bindWorkspaceToSession: async (sessionId, workspacePath) => {
        try {
          await sessionsAPI.updateSession(sessionId, { workspace_path: workspacePath })
          set(s => ({
            sessions: s.sessions.map(x => x.id === sessionId ? { ...x, workspace_path: workspacePath } : x),
          }))
        } catch (err: any) {
          console.error('Failed to bind workspace:', err)
        }
      },

      // ── Message Actions ────────────────────────────────────────────

      optimizePrompt: async (query: string) => {
        const { optimizerModel } = get()
        set({ isOptimizingQuery: true })
        try {
          const res = await devAPI.optimizeQuery(query, optimizerModel)
          const opt = res.optimized_query || query
          set({ lastOptimizedQuery: opt, isOptimizingQuery: false })
          return opt
        } catch (e) {
          console.warn('Failed to optimize query:', e)
          set({ isOptimizingQuery: false })
          return query
        }
      },

      sendMessage: async (content) => {
        const { activeSessionId, model, useMultiAgent, optimizerModel, useQueryOptimizer, streamAbortController } = get()
        if (!activeSessionId) {
          showToast('No active session. Create one first.', 'warning')
          return
        }

        // Get workspace path from fileStore
        let workspacePath: string | undefined = undefined
        try {
          const { useFileStore } = await import('./fileStore')
          workspacePath = useFileStore.getState().workspacePath || undefined
        } catch {}

        // If session has no workspace bound but we have one open, bind it now
        const activeSession = get().sessions.find(s => s.id === activeSessionId)
        if (workspacePath && activeSession && !activeSession.workspace_path) {
          get().bindWorkspaceToSession(activeSessionId, workspacePath)
        }

        if (streamAbortController) streamAbortController.abort()

        const newAbortController = new AbortController()
        set({ streamAbortController: newAbortController, isStreaming: true })

        // Add user message
        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          content,
          timestamp: new Date().toISOString(),
        }
        resetToolCallTracker()
        set(s => ({ messages: [...s.messages, userMsg], isStreaming: true, error: null, agentThoughts: [] }))
        get().clearAgentObservability()

        // Add placeholder for assistant
        const assistantMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
          isStreaming: true,
        }
        set(s => ({ messages: [...s.messages, assistantMsg] }))

        try {
          let response: Response

          // Resolve model, provider, and provider-specific API key (matching PPT, Word, Resume & Sheet)
          const selectedModelObj = get().availableModels.find(m => m.id === model || m.name === model)
          // Normalise to lowercase so all downstream comparisons are consistent
          const provider = (selectedModelObj?.provider || (model.includes('/') || model.includes('openrouter') || model.includes('free') ? 'openrouter' : 'google')).toLowerCase()

          let apiKey = selectedModelObj?.api_key || ''
          if (!apiKey) {
            try {
              if (provider === 'openrouter' || model.includes('/') || model.includes('free')) {
                apiKey = localStorage.getItem('OPENROUTER_API_KEY') || localStorage.getItem('OPENAI_API_KEY') || ''
              } else if (provider === 'openai') {
                apiKey = localStorage.getItem('OPENAI_API_KEY') || ''
              } else if (provider === 'mistral') {
                apiKey = localStorage.getItem('MISTRAL_API_KEY') || ''
              } else if (provider === 'ollama' || provider === 'local') {
                apiKey = '' // Ollama is keyless — uses proxy token vault
              } else {
                apiKey = localStorage.getItem('GEMINI_API_KEY') || localStorage.getItem('GOOGLE_API_KEY') || ''
              }
            } catch {}
          }


          if (isServerless()) {
            // ── SERVERLESS PATH: use LangChain agents client-side ──────────────
            const { serverlessDevAPI } = await import('../features/ai-chat/serverless/serverlessDevAgent')
            if (useMultiAgent) {
              response = serverlessDevAPI.chatMultiAgent(activeSessionId, content, model, apiKey, provider, workspacePath, newAbortController.signal)
            } else {
              response = serverlessDevAPI.chat(activeSessionId, content, model, apiKey, provider, 'auto', workspacePath, newAbortController.signal)
            }
          } else {
            // ── FASTAPI PATH ─────────────────────────────────────────────────────
            const apiMethod = useMultiAgent ? devAPI.chatMultiAgent : devAPI.chat
            response = await apiMethod(activeSessionId, content, model, optimizerModel, useQueryOptimizer, workspacePath, newAbortController.signal, provider)
          }

          if (!response.ok) {
            const err = await response.json().catch(() => ({ detail: 'API error' }))
            throw new Error(err.detail || `HTTP ${response.status}`)
          }

          if (!response.body) throw new Error('No response body')

          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          let fullContent = ''

          while (true) {
            // Wait while paused
            while (get().isStreamPaused) {
              await new Promise(r => setTimeout(r, 100))
              if (get().streamAbortController?.signal.aborted) break
            }
            if (get().streamAbortController?.signal.aborted) break

            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })

            let eventEndIndex: number
            while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
              const eventBlock = buffer.slice(0, eventEndIndex)
              buffer = buffer.slice(eventEndIndex + 2)

              const lines = eventBlock.split('\n')
              for (const line of lines) {
                const event = parseSSEData(line)
                if (!event) continue

                switch (event.type) {
                  case 'approval_required':
                    set({
                      pendingApproval: {
                        approvalId: event.approval_id,
                        tool: event.tool,
                        details: event.details
                      }
                    })
                    break

                  case 'intent_detected':
                    set({
                      currentAgent: event.agent_name || null,
                    })
                    break

                  case 'supervisor_thinking':
                    set(s => ({
                      currentAgent: '\ud83e\udde0 Supervisor',
                      agentThoughts: [...s.agentThoughts, {
                        step: 'plan',
                        reasoning: (event as any).content || 'Analyzing your request and planning tasks...',
                        type: 'thinking',
                        agent_name: '\ud83e\udde0 Supervisor',
                        timestamp: new Date().toISOString(),
                      }],
                    }))
                    break

                  case 'supervisor_plan':
                    set(s => ({
                      currentAgent: '\ud83e\udde0 Supervisor',
                      agentThoughts: [...s.agentThoughts, {
                        step: 'dispatch',
                        reasoning: `Planning and delegating tasks to workers...`,
                        plan: (event as any).plan || '',
                        workers: (event as any).workers || [],
                        type: 'plan',
                        agent_name: '\ud83e\udde0 Supervisor',
                        timestamp: new Date().toISOString(),
                      }],
                    }))
                    break

                  case 'thought':
                    set(s => ({
                      agentThoughts: [...s.agentThoughts.slice(-50), {
                        step: event.step || '',
                        reasoning: event.reasoning || event.content || '',
                        type: 'action',
                        agent_name: (event as any).agent || event.agent_name || undefined,
                        timestamp: new Date().toISOString(),
                      }],
                    }))
                    break

                  case 'token':
                    fullContent += event.content || ''

                    // ─── Auto-detect & execute TOOL calls ───
                    const lastMsg = get().messages[get().messages.length - 1];
                    const toolResult = processToolCalls(
                      fullContent,
                      lastMsg?.id || '',
                      (id, result) => {
                        const msg = get().messages.find(m => m.id === id);
                        if (msg) {
                          // Replace the specific loading text with the result
                          const updated = msg.content.replace('\n> ⏳ **Executing tool call...**\n', result);
                          get().updateMessage(id, { content: updated });
                        }
                      }
                    );
                    if (toolResult.executed) {
                      fullContent = toolResult.updatedContent;
                    }

                    // Sanitize any raw <tool_call> XML blocks from chat conversation bubble
                    const displayContent = fullContent.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '').trimStart();

                    set(s => ({
                      messages: s.messages.map((m, i) =>
                        i === s.messages.length - 1 ? { ...m, content: displayContent } : m
                      ),
                    }))
                    break

                  case 'file_updated':
                    // Backend agent wrote a file — sync to local workspace via Electron IPC
                    if (event.filename && event.content) {
                      get().saveFileToWorkspace(event.filename as string, event.content as string).then(async (success) => {
                        if (success) {
                          try {
                            const { useFileStore } = await import('./fileStore');
                            useFileStore.getState().refreshTree();
                            
                            const workspacePath = useFileStore.getState().workspacePath;
                            if (workspacePath) {
                              // Node.js fs handles forward slashes natively
                              const fullPath = `${workspacePath}/${event.filename}`
                              
                              const { useEditorStore } = await import('./editorStore');
                              useEditorStore.getState().reloadFileIfClean(fullPath);
                            }
                          } catch (err) {
                            console.error("Failed to sync file with editor:", err);
                          }
                        }
                      });
                      set(s => {
                        const existing = s.projectFiles.filter(f => f.filename !== event.filename)
                        return { projectFiles: [...existing, { filename: event.filename as string, language: '', code: event.content as string, action: 'overwrite' }] }
                      })
                    }
                    break
                    
                  case 'file_map_updated':
                    // Backend file map changed — trigger a tree refresh
                    try {
                      const { useFileStore } = await import('./fileStore')
                      useFileStore.getState().refreshTree()
                    } catch {}
                    break

                  case 'error':
                    throw new Error(event.content || 'Stream error')

                  case 'done':
                    break

                  // ── Advanced Agentic Observability Events ──────────────────
                  case 'agent_spawned': {
                    const ev = event as any
                    const node: AgentTreeNode = {
                      agentId: ev.agent_id || ev.agentId || `agent-${Date.now()}`,
                      workerId: ev.worker_type || '',
                      workerType: ev.worker_type || '',
                      parentId: ev.parent_id || null,
                      taskId: ev.task_id || '',
                      status: 'running',
                      instruction: ev.instruction || '',
                      toolCallCount: 0,
                      filesModified: [],
                      children: [],
                      spawnedAt: Date.now(),
                    }
                    get().addAgentTreeNode(node)
                    get().addActivityEvent({
                      id: `${node.agentId}-spawned-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      type: 'agent_spawned',
                      agentId: node.agentId,
                      workerType: node.workerType,
                      taskId: node.taskId,
                      description: `🚀 Agent spawned: ${node.workerType}${ev.instruction ? ` — ${ev.instruction.slice(0, 60)}` : ''}`,
                      metadata: ev,
                    })
                    break
                  }

                  case 'agent_complete': {
                    const ev = event as any
                    get().updateAgentTreeNode(ev.agent_id || ev.agentId, {
                      status: ev.success ? 'complete' : 'failed',
                      toolCallCount: ev.tool_calls_made || 0,
                      filesModified: ev.files_modified || [],
                      completedAt: Date.now(),
                    })
                    get().addActivityEvent({
                      id: `${ev.agent_id}-complete-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      type: 'agent_complete',
                      agentId: ev.agent_id,
                      workerType: ev.worker_type,
                      taskId: ev.task_id,
                      description: ev.success
                        ? `✅ Agent complete: ${ev.worker_type} (${ev.tool_calls_made || 0} tool calls)`
                        : `❌ Agent failed: ${ev.worker_type}`,
                      metadata: ev,
                    })
                    break
                  }

                  case 'task_status_update': {
                    const ev = event as any
                    get().updateTaskStatus(ev.task_id, ev.status, ev.agent_id)
                    get().addActivityEvent({
                      id: `task-${ev.task_id}-${ev.status}-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      type: 'task_status_update',
                      agentId: ev.agent_id,
                      workerType: ev.worker_type,
                      taskId: ev.task_id,
                      description: `📋 Task ${ev.task_id}: ${ev.status}`,
                      metadata: ev,
                    })
                    break
                  }

                  case 'task_ledger_snapshot': {
                    const ev = event as any
                    get().setTaskLedger(ev.tasks || [])
                    get().addActivityEvent({
                      id: `ledger-snapshot-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      type: 'task_ledger_snapshot',
                      description: `🧠 Plan: ${ev.complexity || 'moderate'} complexity — ${(ev.tasks || []).length} tasks`,
                      metadata: { complexity: ev.complexity, reasoning: ev.reasoning },
                    })
                    break
                  }

                  case 'blackboard_update': {
                    const ev = event as any
                    get().upsertBlackboardEntry({
                      key: ev.key,
                      value_preview: ev.value_preview || '',
                      written_by: ev.written_by || '',
                    })
                    break
                  }

                  case 'context_compressed': {
                    const ev = event as any
                    get().addActivityEvent({
                      id: `ctx-compressed-${Date.now()}`,
                      timestamp: new Date().toISOString(),
                      type: 'context_compressed',
                      description: `🗜️ Context compressed: ${ev.original_tokens || '?'} → ${ev.compressed_tokens || '?'} tokens`,
                      metadata: ev,
                    })
                    break
                  }
                }
              }
            }
          }

          // Process remaining buffer
          if (buffer.trim()) {
            const lines = buffer.split('\n')
            for (const line of lines) {
              const event = parseSSEData(line)
              if (event?.type === 'token') {
                fullContent += event.content || ''
              }
            }
          }

          // Finalize message (no auto-save pipeline — backend handles file writes)
          set(s => ({
            isStreaming: false,
            messages: s.messages.map((m, i) =>
              i === s.messages.length - 1 ? { ...m, content: fullContent, isStreaming: false } : m
            ),
          }))

        } catch (err: any) {
          if (err.name === 'AbortError') {
            showToast('Generation stopped', 'info')
          } else {
            showToast(err.message || 'Failed to generate', 'error')
            set({ error: err.message })
          }

          set(s => ({
            isStreaming: false,
            messages: s.messages.map((m, i) =>
              i === s.messages.length - 1
                ? { ...m, isStreaming: false, content: m.content || '⚠️ Generation failed.' }
                : m
            ),
          }))
        }
      },

      resolveApproval: async (status) => {
        const { pendingApproval } = get()
        if (!pendingApproval) return
        try {
          await devAPI.approveTool(pendingApproval.approvalId, status)
          set({ pendingApproval: null })
        } catch (err: any) {
          showToast(err.message || 'Failed to send approval status', 'error')
        }
      },

      addMessage: (msg) => set(s => ({ messages: [...s.messages, msg] })),

      updateMessage: (id, update) => set(s => ({
        messages: s.messages.map(m => m.id === id ? { ...m, ...update } : m)
      })),

      updateLastMessage: (update) =>
        set(s => ({
          messages: s.messages.map((m, i) =>
            i === s.messages.length - 1 ? { ...m, ...update } : m
          ),
        })),

      clearMessages: () => set({ messages: [], agentThoughts: [], projectFiles: [] }),

      // ── Advanced Agentic Observability Actions ──────────────────────────

      addAgentTreeNode: (node) => set(s => {
        const tree = { ...s.agentTree, [node.agentId]: node }
        // Register as child of parent
        if (node.parentId && tree[node.parentId]) {
          const parent = tree[node.parentId]
          if (!parent.children.includes(node.agentId)) {
            tree[node.parentId] = { ...parent, children: [...parent.children, node.agentId] }
          }
        }
        return { agentTree: tree }
      }),

      updateAgentTreeNode: (agentId, update) => set(s => {
        if (!s.agentTree[agentId]) return s
        return { agentTree: { ...s.agentTree, [agentId]: { ...s.agentTree[agentId], ...update } } }
      }),

      addActivityEvent: (event) => set(s => ({
        // Keep at most 500 events to prevent unbounded growth
        activityFeed: [...s.activityFeed.slice(-499), event],
      })),

      setTaskLedger: (tasks) => set({ taskLedger: tasks }),

      updateTaskStatus: (taskId, status, agentId) => set(s => ({
        taskLedger: s.taskLedger.map(t =>
          t.task_id === taskId
            ? { ...t, status: status as any, ...(agentId ? { agent_id: agentId } : {}) }
            : t
        ),
      })),

      upsertBlackboardEntry: (entry) => set(s => {
        const existing = s.blackboard.filter(b => b.key !== entry.key)
        return { blackboard: [...existing, entry] }
      }),

      clearAgentObservability: () => set({ agentTree: {}, activityFeed: [], taskLedger: [], blackboard: [] }),

      // ── Stream Control ─────────────────────────────────────────────

      cancelStream: () => {
        const { streamAbortController } = get()
        if (streamAbortController) streamAbortController.abort()
        set({ isStreaming: false, isStreamPaused: false, streamAbortController: null })
      },

      pauseStream: () => set({ isStreamPaused: true }),
      resumeStream: () => set({ isStreamPaused: false }),

      // ── Project Files ──────────────────────────────────────────────

      setProjectFiles: (files) => set({ projectFiles: files }),
      clearProjectFiles: () => set({ projectFiles: [] }),

      /**
       * Save a single file to the active workspace via Electron IPC.
       * Used by: (1) file_updated SSE events, (2) manual "Save to Project" button.
       */
      saveFileToWorkspace: async (filename, code) => {
        if (!window.electronAPI?.fs?.writeFile) {
          return false
        }

        let workspacePath: string | null = null
        try {
          const { useFileStore } = await import('./fileStore')
          workspacePath = useFileStore.getState().workspacePath
        } catch {}

        if (!workspacePath) {
          return false
        }

        try {
          // Node.js fs handles forward slashes natively on Windows, no need for complex escaping
          const fullPath = `${workspacePath}/${filename}`
          const result = await window.electronAPI.fs.writeFile(fullPath, code)
          if (result?.success) {
            return true
          } else {
            console.warn(`Failed to save ${filename}:`, result?.error)
            return false
          }
        } catch (err: any) {
          console.error(`Error saving ${filename}:`, err)
          return false
        }
      },

      uploadFiles: async (files: File[]) => {
        const { activeSessionId } = get()
        if (!activeSessionId) {
          showToast('No active session', 'warning')
          return null
        }
        try {
          const result = await devAPI.uploadFiles(activeSessionId, files)
          showToast(`Uploaded ${files.length} file(s)`, 'success')
          return result
        } catch (err: any) {
          showToast(err.message || 'Upload failed', 'error')
          return null
        }
      },

      scanCodebase: async () => {
        const { activeSessionId, model } = get()
        if (!activeSessionId) {
          showToast('No active session', 'warning')
          return null
        }
        set({ isLoading: true })
        try {
          const result = await devAPI.scanCodebase(activeSessionId, model)
          showToast('Codebase scan complete', 'success')
          return result
        } catch (err: any) {
          showToast(err.message || 'Scan failed', 'error')
          return null
        } finally {
          set({ isLoading: false })
        }
      },

      // ── Settings ───────────────────────────────────────────────────

      setModel: (m) => set({ model: m }),
      setOptimizerModel: (m) => set({ optimizerModel: m }),
      setUseQueryOptimizer: (v) => set({ useQueryOptimizer: v }),
      setUseMultiAgent: (v) => set({ useMultiAgent: v }),
      setTemperature: (t) => set({ temperature: t }),
      setMaxTokens: (t) => set({ maxTokens: t }),

      // ── Model Management ──────────────────────────────────────────

      fetchModels: () => {
        const { availableModels } = get()
        if (!availableModels || availableModels.length === 0) {
          const initial = (modelsData as ModelInfo[]).filter(m => m.is_active !== false)
          set({ availableModels: initial })
        }
      },

      addModel: (model) => {
        set(s => {
          if (s.availableModels.some(m => m.id === model.id)) {
            showToast('Model ID already exists', 'error')
            return s
          }
          return { availableModels: [...s.availableModels, model] }
        })
      },

      deleteModel: (modelId) => {
        set(s => ({
          availableModels: s.availableModels.filter(m => m.id !== modelId)
        }))
      },

      updateModel: (modelId, updates) => {
        set(s => ({
          availableModels: s.availableModels.map(m =>
            m.id === modelId ? { ...m, ...updates } : m
          )
        }))
      },

      resetModels: () => {
        const initial = (modelsData as ModelInfo[]).filter(m => m.is_active !== false)
        set({ availableModels: initial })
      },

      // ── State Fetch ────────────────────────────────────────────────

      fetchSessionState: async () => {
        const { activeSessionId } = get()
        if (!activeSessionId) return

        // In serverless mode, session state is in Zustand (no backend)
        if (isServerless()) {
          set({ isLoading: false })
          return
        }

        try {
          set({ isLoading: true })
          const state = await devAPI.getState(activeSessionId)

          const files: ProjectFile[] = (state.files || []).map((f: any) => ({
            filename: f.filename || f.name,
            language: f.language || '',
            code: f.code || f.content || '',
          }))

          const messages: ChatMessage[] = (state.history || []).map((h: any, i: number) => ({
            id: `history-${i}`,
            role: h.role,
            content: h.content,
            timestamp: h.timestamp || new Date().toISOString(),
          }))

          set({ projectFiles: files, messages, isLoading: false })
        } catch (err: any) {
          console.error('Failed to fetch session state:', err)
          set({ isLoading: false })
        }
      },

      // ── Reset ──────────────────────────────────────────────────────

      reset: () => set({
        sessions: [], activeSessionId: null,
        messages: [], isStreaming: false, isLoading: false, streamAbortController: null,
        currentAgent: null, agentThoughts: [],
        projectFiles: [], error: null, _initialized: false,
      }),
    }),
    {
      name: 'nexus-ai-store',
      partialize: (state) => ({
        activeSessionId: state.activeSessionId,
        model: state.model,
        optimizerModel: state.optimizerModel,
        useQueryOptimizer: state.useQueryOptimizer,
        useMultiAgent: state.useMultiAgent,
        temperature: state.temperature,
        maxTokens: state.maxTokens,
        availableModels: state.availableModels,
      }),
    }
  )
)
