/**
 * 🔐 Auth Store — Fixed Authentication & Session Management
 *
 * Defaults to Serverless Mode (Auth Bypassed / Client-Side)
 * Auto-fallbacks to Serverless if FastAPI connection is refused or offline.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authAPI } from '../services/apiClient'
import { showToast } from '../utils/toast'

const isServerlessMode = () => {
  try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true }
}

export interface AuthUser {
  id: string | number
  username: string
  email: string
  avatar?: string
  role?: string
  is_active?: boolean
}

interface AuthState {
  isAuthenticated: boolean
  isValidating: boolean      // true during initial token check — prevent UI flash
  user: AuthUser | null
  isLoading: boolean
  error: string | null
  demoMode: boolean

  login: (username: string, password: string) => Promise<boolean>
  register: (data: any) => Promise<boolean>
  logout: () => Promise<void>
  validate: () => Promise<boolean>
  setDemoMode: (v: boolean) => void
  updateUser: (updates: Partial<AuthUser>) => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isValidating: true,       // start as true — resolved by validate() on mount
      user: null,
      isLoading: false,
      error: null,
      demoMode: false,

      login: async (username, password) => {
        set({ isLoading: true, error: null })

        // 1. If in Serverless Mode (default), use serverlessAuthAPI
        if (isServerlessMode()) {
          try {
            const { serverlessAuthAPI, SERVERLESS_DEV_USER } = await import('../features/ai-chat/serverless/serverlessAuthService')
            await serverlessAuthAPI.login(username, password)
            const user = { ...SERVERLESS_DEV_USER, username: username || SERVERLESS_DEV_USER.username }
            set({ isAuthenticated: true, user, isLoading: false, isValidating: false })
            try { localStorage.setItem('awms-last-username', username) } catch {}
            showToast(`Welcome ${user.username}! (Serverless Mode Active)`, 'success')
            return true
          } catch (err: any) {
            set({ error: err.message || 'Login failed', isLoading: false, isValidating: false })
            showToast(err.message || 'Login failed', 'error')
            return false
          }
        }

        // 2. In FastAPI Mode, attempt backend login with auto-fallback if connection refused
        try {
          await authAPI.login(username, password)
          const user = await authAPI.getMe()
          set({ isAuthenticated: true, user, isLoading: false, isValidating: false })
          try { localStorage.setItem('awms-last-username', username) } catch {}
          showToast(`Welcome back, ${user.username}!`, 'success')
          return true
        } catch (err: any) {
          const isConnRefused = !err.response || err.code === 'ERR_NETWORK' || err.message?.includes('Network Error') || err.message?.includes('REFUSED') || err.message?.includes('Failed to fetch')
          if (isConnRefused) {
            console.warn('FastAPI backend offline/connection refused. Auto-switching to Serverless Mode.')
            localStorage.setItem('AWMS_SERVERLESS_MODE', 'true')
            const { SERVERLESS_DEV_USER } = await import('../features/ai-chat/serverless/serverlessAuthService')
            const devUser = { ...SERVERLESS_DEV_USER, username: username || SERVERLESS_DEV_USER.username }
            set({ isAuthenticated: true, user: devUser, isLoading: false, isValidating: false })
            showToast(`FastAPI offline (Connection Refused). Switched to Serverless Mode! Welcome ${devUser.username}`, 'warning')
            return true
          }
          const msg = err.response?.data?.detail || err.message || 'Login failed'
          set({ error: msg, isLoading: false, isValidating: false })
          showToast(msg, 'error')
          return false
        }
      },

      register: async (data) => {
        set({ isLoading: true, error: null })

        if (isServerlessMode()) {
          try {
            const { serverlessAuthAPI } = await import('../features/ai-chat/serverless/serverlessAuthService')
            const user = await serverlessAuthAPI.register(data)
            set({ isAuthenticated: true, user, isLoading: false })
            showToast(`Account registered locally! Welcome ${user.username}`, 'success')
            return true
          } catch (err: any) {
            set({ error: err.message, isLoading: false })
            showToast(err.message || 'Registration failed', 'error')
            return false
          }
        }

        try {
          await authAPI.register(data)
          showToast('Account created! Signing you in…', 'success')
          set({ isLoading: false })
          return true
        } catch (err: any) {
          const isConnRefused = !err.response || err.code === 'ERR_NETWORK' || err.message?.includes('Network Error') || err.message?.includes('REFUSED')
          if (isConnRefused) {
            localStorage.setItem('AWMS_SERVERLESS_MODE', 'true')
            const { serverlessAuthAPI } = await import('../features/ai-chat/serverless/serverlessAuthService')
            const user = await serverlessAuthAPI.register(data)
            set({ isAuthenticated: true, user, isLoading: false })
            showToast(`FastAPI offline. Account registered locally! Welcome ${user.username}`, 'success')
            return true
          }
          const msg = err.response?.data?.detail || err.message || 'Registration failed'
          set({ error: msg, isLoading: false })
          showToast(msg, 'error')
          return false
        }
      },

      logout: async () => {
        set({ isLoading: true })
        try { await authAPI.logout() } catch {}
        set({ isAuthenticated: false, user: null, demoMode: false, isLoading: false, error: null })
        showToast('Signed out', 'info')
        try {
          const { useAIStore } = await import('./aiStore')
          useAIStore.getState().reset()
        } catch {}
      },

      validate: async () => {
        set({ isValidating: true })

        // Serverless mode (DEFAULT) — 100% auth bypass with Serverless Developer profile (clear FastAPI credentials)
        if (isServerlessMode()) {
          try {
            localStorage.removeItem('access_token')
            localStorage.removeItem('refresh_token')
            localStorage.removeItem('auth_token')
          } catch {}
          const { SERVERLESS_DEV_USER } = await import('../features/ai-chat/serverless/serverlessAuthService')
          set({ isValidating: false, isAuthenticated: true, user: SERVERLESS_DEV_USER, error: null })
          try {
            const { useUIStore } = await import('./uiStore')
            useUIStore.getState().setAuthModalOpen(false)
          } catch {}
          return true
        }

        // Demo mode
        if (get().demoMode) {
          set({ isValidating: false, isAuthenticated: true })
          return true
        }

        const stored = localStorage.getItem('access_token')
        if (!stored) {
          set({ isAuthenticated: false, user: null, isValidating: false })
          return false
        }

        try {
          const result = await authAPI.validate()
          if (result.valid) {
            const user = await authAPI.getMe()
            set({ isAuthenticated: true, user, isValidating: false })
            return true
          }
        } catch (err: any) {
          const isConnRefused = !err.response || err.code === 'ERR_NETWORK' || err.message?.includes('Network Error') || err.message?.includes('REFUSED')
          if (isConnRefused) {
            // Connection refused -> auto switch to serverless mode and clear FastAPI credentials
            localStorage.setItem('AWMS_SERVERLESS_MODE', 'true')
            try {
              localStorage.removeItem('access_token')
              localStorage.removeItem('refresh_token')
              localStorage.removeItem('auth_token')
            } catch {}
            const { SERVERLESS_DEV_USER } = await import('../features/ai-chat/serverless/serverlessAuthService')
            set({ isAuthenticated: true, user: SERVERLESS_DEV_USER, isValidating: false })
            return true
          }
          const status = err.response?.status
          if (status === 401) {
            set({ isAuthenticated: false, user: null, isValidating: false })
            return false
          }
          if (get().user) {
            set({ isAuthenticated: true, isValidating: false })
            return true
          }
        }

        set({ isAuthenticated: false, user: null, isValidating: false })
        return false
      },

      setDemoMode: (v) => {
        const demoUser: AuthUser = { id: 'demo', username: 'Demo User', email: 'demo@awms-ide.dev', role: 'demo' }
        if (v) {
          try { localStorage.setItem('access_token', 'demo-token-12345') } catch {}
        } else {
          try { localStorage.removeItem('access_token') } catch {}
        }
        set({
          demoMode: v,
          isAuthenticated: v,
          isValidating: false,
          user: v ? demoUser : null,
        })
      },

      updateUser: (updates) => {
        set(s => ({ user: s.user ? { ...s.user, ...updates } : null }))
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'nexus-auth',
      partialize: (s) => ({
        isAuthenticated: s.isAuthenticated,
        user: s.user,
        demoMode: s.demoMode,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.isValidating = true
      },
    }
  )
)
