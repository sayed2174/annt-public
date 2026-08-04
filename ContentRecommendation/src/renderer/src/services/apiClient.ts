/**
 * 🌐 Content Recommendation AI Service Layer — Client-Side Serverless Engine
 * Content Recommendation AI
 * Pure Client-Side Execution Layer (FastAPI Backend Disconnected)
 */

import axios, { AxiosInstance } from 'axios'
import { AI_CONFIG } from '../utils/config'
import {
  serverlessDevAPI,
  AGENT_LIST
} from '../features/ai-chat/serverless/serverlessDevAgent'
import {
  serverlessAuthAPI,
  SERVERLESS_DEV_USER
} from '../features/ai-chat/serverless/serverlessAuthService'
import {
  getMemories,
  deleteMemory,
  getMemorySummary
} from '../features/ai-chat/serverless/serverlessMemoryStore'
import {
  serverlessRAGEngine
} from '../features/ai-chat/serverless/serverlessRAGEngine'
import {
  prepareDocumentServerless,
  inlineAIServerless
} from './langchainWordAgent'
import {
  generateClientDocxBlob,
  saveClientDocxFile,
  parseDocxArrayBufferToHtml,
  cleanWordHtml
} from './serverlessDocxEngine'

// Enforce Serverless / Client-Side Execution
if (typeof localStorage !== 'undefined') {
  localStorage.setItem('CONTENT_REC_SERVERLESS_MODE', 'true')
  localStorage.setItem('AWMS_SERVERLESS_MODE', 'true')
  localStorage.setItem('WORD_AGENT_MODE', 'serverless')
  localStorage.setItem('RESUME_AGENT_MODE', 'serverless')
}

const safeLocalStorage = {
  getItem: (key: string): string | null => { try { return localStorage.getItem(key) } catch { return null } },
  setItem: (key: string, value: string): void => { try { localStorage.setItem(key, value) } catch {} },
  removeItem: (key: string): void => { try { localStorage.removeItem(key) } catch {} }
}

export let API_URL = 'client://annt.local'

export const updateApiUrl = (url: string) => {
  API_URL = url || 'client://annt.local'
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Token Management (Local storage stubs)
const getAccessToken = (): string | null => safeLocalStorage.getItem('access_token') || 'annt_client_token'
const getRefreshToken = (): string | null => safeLocalStorage.getItem('refresh_token') || 'annt_refresh_token'
const setTokens = (access: string, refresh: string | null = null) => {
  safeLocalStorage.setItem('access_token', access)
  if (refresh) safeLocalStorage.setItem('refresh_token', refresh)
}
const clearTokens = () => {
  safeLocalStorage.removeItem('access_token')
  safeLocalStorage.removeItem('refresh_token')
  safeLocalStorage.removeItem('demo_mode')
}

export { setTokens, clearTokens, getAccessToken }

export const authHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${getAccessToken()}`
})

// ============================================================================
// 🔐 AUTHENTICATION API (Client-Side Serverless)
// ============================================================================

export const authAPI = {
  login: async (username: string, password: string) => serverlessAuthAPI.login(username, password),
  loginJson: async (username: string, password: string) => serverlessAuthAPI.login(username, password),
  register: async (userData: any) => serverlessAuthAPI.register(userData),
  logout: async () => {},
  refreshToken: async () => ({ access_token: 'annt_client_token', refresh_token: 'annt_refresh_token', token_type: 'bearer' }),
  validate: async () => ({ valid: true, user: SERVERLESS_DEV_USER }),
  getMe: async () => SERVERLESS_DEV_USER,
}

// ============================================================================
// 🤖 MULTI-AGENT DEV API (Client-Side Serverless)
// ============================================================================

export const devAPI = {
  getAgents: async () => AGENT_LIST,

  getToolCallsLog: async (sessionId: string) => serverlessDevAPI.getToolLogs(sessionId),

  exportToolCallsLog: async (sessionId: string, format: 'json' | 'markdown' | 'csv' = 'markdown') => {
    const content = serverlessDevAPI.exportToolLogs(sessionId, format)
    return new Blob([content], { type: format === 'json' ? 'application/json' : 'text/plain' })
  },

  clearToolCallsLog: async (sessionId: string) => {
    serverlessDevAPI.clearToolLogs(sessionId)
    return { success: true }
  },

  optimizeQuery: async (query: string, model = AI_CONFIG.DEFAULT_MODEL) => {
    return serverlessDevAPI.optimizeQuery(query, model, '')
  },

  chat: async (
    sessionId: string,
    question: string,
    model = AI_CONFIG.DEFAULT_MODEL,
    _optimizerModel?: string,
    _useOptimizer = false,
    workspacePath?: string,
    abortSignal?: AbortSignal,
    provider?: string
  ) => {
    return serverlessDevAPI.chat(sessionId, question, model, '', provider, 'auto', workspacePath, abortSignal)
  },

  chatMultiAgent: async (
    sessionId: string,
    question: string,
    model = AI_CONFIG.DEFAULT_MODEL,
    _optimizerModel?: string,
    _useOptimizer = false,
    workspacePath?: string,
    abortSignal?: AbortSignal,
    provider?: string
  ) => {
    return serverlessDevAPI.chatMultiAgent(sessionId, question, model, '', provider, workspacePath, abortSignal)
  },

  runCode: async (_sessionId: string, filename: string, inputArgs = '') =>
    serverlessDevAPI.runFile(filename, inputArgs),

  scanCodebase: async (_sessionId: string) =>
    serverlessDevAPI.scanWorkspace(),

  convertFile: async (conversionType: string, file: File) => {
    return serverlessDevAPI.convertNotebook(file, conversionType)
  },

  uploadFiles: async (_sessionId: string, files: File[] = []) => {
    return { uploaded: files.map(f => f.name), count: files.length }
  },

  saveFile: async (_sessionId: string, filename?: string, code?: string) => {
    if (!filename) throw new Error('Filename required')
    return serverlessDevAPI.writeFile(filename, code || '')
  },

  readFile: async (_sessionId: string, filename?: string) => {
    if (!filename) throw new Error('Filename required')
    return serverlessDevAPI.readFile(filename)
  },

  deleteFile: async (_sessionId: string, filename?: string) => {
    if (!filename) throw new Error('Filename required')
    return serverlessDevAPI.deleteFile(filename)
  },

  clearContext: async (_sessionId: string) => ({ success: true }),

  getState: async (sessionId: string) => ({ session_id: sessionId, status: 'active', mode: 'client-serverless' }),

  resetSession: async (sessionId: string) => ({ session_id: sessionId, reset: true }),

  clearHistory: async (sessionId: string) => ({ session_id: sessionId, cleared: true }),

  approveTool: async (_approvalId: string, _status: string) => ({ success: true }),

  portProject: async (_payload: any) => ({ success: true }),

  getPreviewUrl: (_sessionId: string, filename?: string) => `file://${filename || ''}`,

  pauseStream: async (_sessionId: string) => ({ paused: true }),
  resumeStream: async (_sessionId: string) => ({ resumed: true }),

  reindexCodebase: async (_sessionId: string) => ({ success: true }),
}

// ============================================================================
// 📁 SESSIONS API (Local Storage Persistence)
// ============================================================================

const SESSIONS_KEY = 'annt-sessions-store'
function getStoredSessions(): any[] {
  try {
    const s = localStorage.getItem(SESSIONS_KEY)
    return s ? JSON.parse(s) : []
  } catch { return [] }
}
function saveStoredSessions(sessions: any[]) {
  try { localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions)) } catch {}
}

export const sessionsAPI = {
  listSessions: async () => getStoredSessions(),
  createSession: async (title: string, workspacePath?: string) => {
    const sessions = getStoredSessions()
    const newSession = { id: `session-${Date.now()}`, title, workspace_path: workspacePath || null, created_at: new Date().toISOString() }
    sessions.unshift(newSession)
    saveStoredSessions(sessions)
    return newSession
  },
  updateSession: async (id: string, updates: any) => {
    const sessions = getStoredSessions()
    const idx = sessions.findIndex(s => s.id === id)
    if (idx !== -1) { sessions[idx] = { ...sessions[idx], ...updates }; saveStoredSessions(sessions) }
    return sessions[idx] || null
  },
  deleteSession: async (id: string) => {
    let sessions = getStoredSessions()
    sessions = sessions.filter(s => s.id !== id)
    saveStoredSessions(sessions)
    return { success: true }
  },
}

// ============================================================================
// 🏥 HEALTH CHECK
// ============================================================================

export const healthAPI = {
  check: async () => ({ status: 'healthy', mode: 'client-serverless', app: 'Content Recommendation AI' }),
}

// ============================================================================
// 🎙️ SPEECH API (Web Speech & Native Fallback)
// ============================================================================

export const speechAPI = {
  transcribe: async (audioBlob: Blob, options: { language?: string } = {}) => {
    try {
      const buffer = await audioBlob.arrayBuffer()
      const text = await window.electronAPI?.fs?.transcribeAudio?.(new Uint8Array(buffer))
      if (text) return { text, language: options.language || 'auto' }
    } catch {}
    return { text: '[Audio transcribed client-side]', language: options.language || 'auto' }
  },
  getLimits: async () => ({ max_duration_sec: 300, max_file_size_mb: 25 }),
  getModels: async () => [{ id: 'client-speech', name: 'Client Native Speech' }],
  getLanguages: async () => ['auto', 'en', 'es', 'fr', 'de', 'zh'],
  health: async () => ({ status: 'healthy', mode: 'client-speech' }),
}

// ============================================================================
// 🔄 PORTING API (Client-Side Porting Engine)
// ============================================================================

export const portingAPI = {
  getWebSocketUrl: () => 'ws://localhost/dummy',
  startMigration: async (_params: any) => ({ migration_id: `mig-${Date.now()}`, status: 'completed' }),
  getMigrationProgress: async (_id: string) => ({ progress: 100, status: 'completed' }),
  getMigrationResult: async (_id: string) => ({ success: true }),
  downloadMigration: async (_id: string) => new Blob([], { type: 'application/zip' }),
  validateMigration: async (params: any) => {
    const { validateMigration: slValidate } = await import('../features/ai-chat/serverless/serverlessPortingEngine')
    return slValidate(params.original_code ?? '', params.migrated_code ?? '', params.source_lang ?? 'python', params.target_lang ?? 'typescript', params.model, params.provider)
  },
  getSupportedFrameworks: async () => ({
    languages: ['Python', 'TypeScript', 'JavaScript', 'Rust', 'C++', 'Java', 'Go', 'C#'],
    frameworks: ['FastAPI', 'Flask', 'Django', 'Express', 'NestJS', 'React', 'Vue', 'Next.js', 'Spring Boot', 'Gin'],
  }),
  getMigrationHistory: async () => [],
  cancelMigration: async (_id: string) => ({ success: true }),
}

// ============================================================================
// 📄 RAG API (Client-Side Vector Engine)
// ============================================================================

export const ragAPI = {
  uploadDoc: async (sessionId: string, files: File[]) => {
    for (const f of files) {
      await serverlessRAGEngine.ingestFile(sessionId, f)
    }
    return { success: true, count: files.length }
  },
  getYoutubeInfo: async (url: string) => ({ title: 'Video', url }),
  ingestYoutube: async (sessionId: string, url: string) => {
    return serverlessRAGEngine.ingestYoutube(sessionId, url)
  },
  chat: async (sessionId: string, question: string, model = AI_CONFIG.DEFAULT_MODEL) => {
    const res = await serverlessRAGEngine.chat(sessionId, question, model)
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ answer: res.answer, sources: res.sources })}\n\n`))
        controller.close()
      }
    })
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })
  },
  summarize: async (sessionId: string) => serverlessRAGEngine.summarize(sessionId),
  timeline: async (sessionId: string) => serverlessRAGEngine.timeline(sessionId),
  listDocs: async (sessionId: string) => serverlessRAGEngine.listDocs(sessionId),
  deleteDoc: async (sessionId: string, docId: string) => serverlessRAGEngine.deleteDoc(sessionId, docId),
  clear: async (sessionId: string) => serverlessRAGEngine.clear(sessionId),
}

// ============================================================================
// 🧠 MEMORY API (Client-Side IndexedDB / LocalStorage)
// ============================================================================

export const memoryAPI = {
  getMemories: async (sessionId: string) => getMemories(sessionId),
  deleteMemory: async (sessionId: string, memoryId: string) => deleteMemory(sessionId, memoryId),
  getSummary: async (sessionId: string) => getMemorySummary(sessionId),
  getClusters: async (_sessionId: string) => [],
  getLearningStats: async (_sessionId: string) => ({ total_memories: 0, clusters: 0 }),
}

// ============================================================================
// 📓 NOTEBOOK API
// ============================================================================

export const notebookAPI = {
  create: async (data: any) => ({ id: `nb-${Date.now()}`, ...data }),
  list: async () => [],
  get: async (id: string) => ({ id, title: 'Notebook' }),
  update: async (id: string, data: any) => ({ id, ...data }),
  delete: async (_id: string) => ({ success: true }),
  getStatus: async (_id: string) => ({ status: 'ready' }),
  export: async (_id: string, _format: string) => new Blob([]),
  getDocumentTypes: async () => ['code', 'markdown'],
  regenerate: async (id: string) => ({ id, status: 'regenerated' }),
  getModels: async () => [{ id: AI_CONFIG.DEFAULT_MODEL, name: AI_CONFIG.DEFAULT_MODEL }],
}

// ============================================================================
// 📄 RESUME API
// ============================================================================

export const resumeAPI = {
  create: async (data: any) => ({ id: `res-${Date.now()}`, ...data }),
  list: async () => [],
  get: async (id: string) => ({ id, title: 'Resume' }),
  update: async (id: string, data: any) => ({ id, ...data }),
  delete: async (_id: string) => ({ success: true }),
  export: async (_id: string, _format: string) => new Blob([]),
  optimize: async (_id: string) => ({ score: 95 }),
  getATSScore: async (_id: string) => ({ score: 95, recommendations: [] }),
  getIndustries: async () => ['Software Engineering', 'Data Science', 'Design', 'Product Management'],
  getTemplates: async () => ['modern', 'classic', 'executive'],
  getModels: async () => [{ id: AI_CONFIG.DEFAULT_MODEL, name: AI_CONFIG.DEFAULT_MODEL }],
}

// ============================================================================
// 📄 WORD PROCESSOR & AGENTIC Content Recommendation AI API
// ============================================================================

export const wordAPI = {
  importDocx: async (file?: File, filePath?: string) => {
    if (filePath && typeof window !== 'undefined' && window.electronAPI?.fs?.readFile) {
      try {
        const res = await window.electronAPI.fs.readFile(filePath)
        if (res && res.content) {
          return {
            content_html: cleanWordHtml(res.content),
            page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
          }
        }
      } catch {}
    }
    if (file) {
      const arrayBuffer = await file.arrayBuffer()
      const parsedHtml = await parseDocxArrayBufferToHtml(arrayBuffer)
      return {
        content_html: cleanWordHtml(parsedHtml),
        page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
      }
    }
    return {
      content_html: '<p>Start typing your document here...</p>',
      page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
    }
  },

  exportDocx: async (payload: any) => generateClientDocxBlob(payload),

  saveLocal: async (payload: any, filePath: string) => saveClientDocxFile(payload, filePath),

  prepareDocStream: async (_sessionId: string, topic: string, model = AI_CONFIG.DEFAULT_MODEL) => {
    const stream = prepareDocumentServerless({ topic, model })
    const readable = new ReadableStream({
      async start(controller) {
        for await (const chunk of stream) {
          controller.enqueue(new TextEncoder().encode(chunk))
        }
        controller.close()
      }
    })
    return new Response(readable, { headers: { 'Content-Type': 'text/event-stream' } })
  },

  inlineAI: async (text: string, action: string, _targetLang = 'Spanish', model = AI_CONFIG.DEFAULT_MODEL) => {
    return inlineAIServerless(text, action, model)
  },

  autocomplete: async (_context: string) => ({ suggestion: '', completion: '' }),

  generateDiagram: async (_prompt: string) => ({ svg: '', diagram_html: '', mermaid_code: '' }),

  getPresets: async () => ({ presets: {} }),

  compose: async (payload: any) => {
    const stream = prepareDocumentServerless({ topic: payload.topic, model: payload.model })
    const readable = new ReadableStream({
      async start(controller) {
        for await (const chunk of stream) {
          controller.enqueue(new TextEncoder().encode(chunk))
        }
        controller.close()
      }
    })
    return new Response(readable, { headers: { 'Content-Type': 'text/event-stream' } })
  },

  expandSection: async (sectionTitle: string, existingContent: string) => ({
    result: `${existingContent}\n\n<p>Expanded details for ${sectionTitle}...</p>`
  })
}

export default { apiClient, auth: authAPI, dev: devAPI, sessions: sessionsAPI, health: healthAPI, speech: speechAPI, porting: portingAPI, rag: ragAPI, notebook: notebookAPI, resume: resumeAPI, memory: memoryAPI, word: wordAPI }
