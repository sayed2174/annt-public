/**
 * 🗄️ LLM Proxy Store
 * Content Recommendation AI
 *
 * Bridges Tauri Rust proxy commands ↔ React UI.
 *  - Persists config in localStorage (Zustand persist)
 *  - Syncs to Rust backend on every mutation
 *  - Subscribes to proxy://log and proxy://status Tauri events
 *  - Provides a ring-buffer log (latest 300 entries) for the live console
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProviderId = 'ollama' | 'openrouter' | 'mistral'

export interface ProviderConfig {
  baseUrl: string
  tokens: string[]
  currentIndex: number
}

export interface ProxyConfig {
  port: number
  providers: Record<ProviderId, ProviderConfig>
}

export interface ProxyLogEntry {
  id: string
  ts: number
  level: 'info' | 'warn' | 'error' | 'rotate'
  provider: string
  method: string
  path: string
  status?: number
  rotated: boolean
  message: string
  /** [4.6] Response latency in ms — matches Rust `response_ms` → camelCase `responseMs` */
  responseMs?: number
}

export interface ProxyStatus {
  running: boolean
  port: number
  message?: string
}

const MAX_LOG = 300

// ─── Default config ───────────────────────────────────────────────────────────

const defaultProvider = (baseUrl: string): ProviderConfig => ({
  baseUrl,
  tokens: [],
  currentIndex: 0,
})

// Exactly mirrors Python TARGET_URLS:
//   "ollama": "https://ollama.com"
//   "openrouter": "https://openrouter.ai"
//   "mistral": "https://api.mistral.ai"
const DEFAULT_CONFIG: ProxyConfig = {
  port: 2002,
  providers: {
    ollama: defaultProvider('https://ollama.com'),
    openrouter: defaultProvider('https://openrouter.ai'),
    mistral: defaultProvider('https://api.mistral.ai'),
  },
}

// ─── Tauri invoke helpers (safe — fallback when Tauri not available) ───────────

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  try {
    return await invoke<T>(cmd, args)
  } catch (e) {
    console.warn(`[proxy] invoke ${cmd} failed:`, e)
    return null
  }
}

/** Invoke a command and return the error string on failure, null on success. */
async function tauriInvokeVoid(cmd: string, args?: Record<string, unknown>): Promise<string | null> {
  try {
    await invoke(cmd, args)
    return null
  } catch (e: any) {
    return String(e?.message ?? e ?? 'Unknown error')
  }
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface LLMProxyState {
  // ── Persisted config ────────────────────────────────────────────────────
  config: ProxyConfig

  // ── Runtime state (not persisted) ───────────────────────────────────────
  serverRunning: boolean
  log: ProxyLogEntry[]
  unlistenFns: (() => void)[]

  // ── Config actions ───────────────────────────────────────────────────────
  setPort: (port: number) => void
  setBaseUrl: (provider: ProviderId, url: string) => void
  addToken: (provider: ProviderId, token: string) => Promise<boolean>
  removeToken: (provider: ProviderId, token: string) => Promise<void>
  purgeTokens: (provider: ProviderId) => Promise<void>

  // ── Import / Export ──────────────────────────────────────────────────────
  exportConfig: () => string          // returns JSON string
  importConfig: (json: string) => string | null  // returns error string or null

  // ── Server lifecycle ─────────────────────────────────────────────────────
  startServer: () => Promise<string | null>
  stopServer: () => Promise<string | null>
  refreshStatus: () => Promise<void>
  testUrl: (url: string) => Promise<boolean>

  // ── Event subscriptions (call once on mount) ─────────────────────────────
  subscribeToEvents: () => Promise<void>
  unsubscribeEvents: () => void

  // ── Log ──────────────────────────────────────────────────────────────────
  appendLog: (entry: ProxyLogEntry) => void
  clearLog: () => void

  // ── Internal sync ────────────────────────────────────────────────────────
  _syncConfigToRust: () => Promise<void>
}

export const useLLMProxyStore = create<LLMProxyState>()(
  persist(
    (set, get) => ({
      // ── State ────────────────────────────────────────────────────────────
      config: DEFAULT_CONFIG,
      serverRunning: false,
      log: [],
      unlistenFns: [],

      // ── Config actions ────────────────────────────────────────────────────

      setPort: (port) => {
        if (port < 1024 || port > 65535) return
        set(s => ({ config: { ...s.config, port } }))
        tauriInvoke('proxy_set_port', { port })
      },

      setBaseUrl: (provider, url) => {
        const trimmed = url.trim().replace(/\/+$/, '')
        set(s => ({
          config: {
            ...s.config,
            providers: {
              ...s.config.providers,
              [provider]: { ...s.config.providers[provider], baseUrl: trimmed },
            },
          },
        }))
        tauriInvoke('proxy_set_base_url', { provider, url: trimmed })
        // NOTE: do NOT write to OLLAMA_BASE_URL / OPENROUTER_BASE_URL / MISTRAL_BASE_URL here.
        // Those keys store the *proxy route* (http://localhost:2002/...) used by LangChain.
        // The baseUrl here is the *upstream target* (https://ollama.com) used by the Rust server.
        // Writing the upstream URL to OLLAMA_BASE_URL would make ChatOllama call ollama.com
        // directly from the browser, causing a CORS block.
      },

      addToken: async (provider, token) => {
        const trimmed = token.trim()
        if (!trimmed) return false
        const current = get().config.providers[provider].tokens
        if (current.includes(trimmed)) return false

        // Optimistic update
        set(s => ({
          config: {
            ...s.config,
            providers: {
              ...s.config.providers,
              [provider]: {
                ...s.config.providers[provider],
                tokens: [...s.config.providers[provider].tokens, trimmed],
              },
            },
          },
        }))
        await tauriInvoke('proxy_add_token', { provider, token: trimmed })
        return true
      },

      removeToken: async (provider, token) => {
        set(s => ({
          config: {
            ...s.config,
            providers: {
              ...s.config.providers,
              [provider]: {
                ...s.config.providers[provider],
                tokens: s.config.providers[provider].tokens.filter(t => t !== token),
                currentIndex: 0,
              },
            },
          },
        }))
        await tauriInvoke('proxy_remove_token', { provider, token })
      },

      purgeTokens: async (provider) => {
        set(s => ({
          config: {
            ...s.config,
            providers: {
              ...s.config.providers,
              [provider]: { ...s.config.providers[provider], tokens: [], currentIndex: 0 },
            },
          },
        }))
        await tauriInvoke('proxy_purge_tokens', { provider })
      },

      // ── Server lifecycle ──────────────────────────────────────────────────

      startServer: async () => {
        // Push full config to Rust before starting
        await get()._syncConfigToRust()
        const err = await tauriInvokeVoid('proxy_start')
        if (err) return err
        set({ serverRunning: true })
        return null
      },

      stopServer: async () => {
        const err = await tauriInvokeVoid('proxy_stop')
        if (err) return err
        set({ serverRunning: false })
        return null
      },

      refreshStatus: async () => {
        const status = await tauriInvoke<{ running: boolean; port: number }>('proxy_get_status')
        if (status) {
          set(s => ({
            serverRunning: status.running,
            config: { ...s.config, port: status.port },
          }))
        }
      },

      testUrl: async (url) => {
        const ok = await tauriInvoke<boolean>('proxy_test_url', { url })
        return ok === true
      },

      // ── Event subscriptions ───────────────────────────────────────────────

      subscribeToEvents: async () => {
        // Unlisten previous
        get().unsubscribeEvents()

        const unlistenLog = await listen<ProxyLogEntry>('proxy://log', (event) => {
          get().appendLog(event.payload)
        })

        const unlistenStatus = await listen<{ running: boolean; port: number; message: string }>(
          'proxy://status',
          (event) => {
            set({ serverRunning: event.payload.running })
            if (event.payload.message) {
              get().appendLog({
                id: `status-${Date.now()}`,
                ts: Date.now(),
                level: event.payload.running ? 'info' : 'warn',
                provider: 'system',
                method: '—',
                path: '—',
                rotated: false,
                message: event.payload.message,
              })
            }
          }
        )

        set({ unlistenFns: [unlistenLog, unlistenStatus] })
        // Fetch initial status
        get().refreshStatus()
      },

      unsubscribeEvents: () => {
        const fns = get().unlistenFns
        fns.forEach(f => { try { f() } catch {} })
        set({ unlistenFns: [] })
      },

      // ── Log ───────────────────────────────────────────────────────────────

      appendLog: (entry) => {
        set(s => ({ log: [entry, ...s.log].slice(0, MAX_LOG) }))
      },

      clearLog: () => set({ log: [] }),

      // ── Import / Export ───────────────────────────────────────────────────

      exportConfig: () => {
        const { config } = get()
        // Export full config — tokens are included so the file acts as a backup
        const exportData = {
          _version: 1,
          _exported: new Date().toISOString(),
          port: config.port,
          providers: Object.fromEntries(
            Object.entries(config.providers).map(([id, p]) => [
              id,
              { baseUrl: p.baseUrl, tokens: p.tokens },
            ])
          ),
        }
        return JSON.stringify(exportData, null, 2)
      },

      importConfig: (json: string) => {
        let parsed: any
        try {
          parsed = JSON.parse(json)
        } catch {
          return 'Invalid JSON — could not parse file.'
        }

        if (!parsed || typeof parsed !== 'object') return 'Invalid config format.'
        if (parsed._version !== 1) return 'Unsupported config version.'
        if (!parsed.providers || typeof parsed.providers !== 'object') return 'Missing "providers" field.'

        const providers = ['ollama', 'openrouter', 'mistral'] as ProviderId[]
        const current = get().config

        const newProviders = { ...current.providers }
        for (const id of providers) {
          const src = parsed.providers[id]
          if (!src) continue
          newProviders[id] = {
            baseUrl: typeof src.baseUrl === 'string' ? src.baseUrl.trim() : current.providers[id].baseUrl,
            tokens: Array.isArray(src.tokens)
              ? src.tokens.filter((t: unknown) => typeof t === 'string' && t.trim()).map((t: string) => t.trim())
              : current.providers[id].tokens,
            currentIndex: 0,
          }
        }

        const newConfig: ProxyConfig = {
          port: typeof parsed.port === 'number' ? parsed.port : current.port,
          providers: newProviders,
        }

        set({ config: newConfig })
        tauriInvoke('proxy_set_config', { config: newConfig })
        // NOTE: Do NOT write upstream URLs (https://ollama.com etc.) to OLLAMA_BASE_URL.
        // Those localStorage keys must always hold the proxy route (http://localhost:2002/...).

        return null
      },

      // ── Internal ─────────────────────────────────────────────────────────

      _syncConfigToRust: async () => {
        const { config } = get()
        // Rust expects snake_case via serde rename — we pass camelCase
        // and Tauri's serde bridge handles it via #[serde(rename_all = "camelCase")]
        await tauriInvoke('proxy_set_config', { config })
      },
    }),
    {
      name: 'annt-llm-proxy-v2',
      partialize: (s) => ({ config: s.config }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Migrate stale localhost:11434 → correct Python TARGET_URL
        if (
          state.config.providers.ollama.baseUrl === 'http://localhost:11434' ||
          state.config.providers.ollama.baseUrl === 'http://localhost:2002'
        ) {
          state.config.providers.ollama.baseUrl = 'https://ollama.com'
        }
      },
    },
  ),
)
