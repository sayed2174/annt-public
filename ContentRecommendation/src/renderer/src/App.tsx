import { useEffect } from 'react'
import { IDEShell } from './components/layout/IDEShell'
import { AuthModal } from './components/auth/AuthModal'
import { useSettingsStore } from './stores/settingsStore'
import { useAuthStore } from './stores/authStore'
import { useAIStore } from './stores/aiStore'
import { useUIStore } from './stores/uiStore'
import { ToastContainer } from './utils/toast'
import { WorkspaceManager } from './components/common/WorkspaceManager'

// Window.electronAPI is typed in types/electron.d.ts

export default function App() {
  const applyTheme = useSettingsStore(s => s.applyTheme)
  const validate = useAuthStore(s => s.validate)
  const isAuthenticated = useAuthStore(s => s.isAuthenticated)
  const isValidating = useAuthStore(s => s.isValidating)
  const demoMode = useAuthStore(s => s.demoMode)
  const fetchSessions = useAIStore(s => s.fetchSessions)
  const fetchModels = useAIStore(s => s.fetchModels)
  const setAuthModalOpen = useUIStore(s => s.setAuthModalOpen)

  const isServerless = () => {
    try { return localStorage.getItem('CONTENT_REC_SERVERLESS_MODE') !== 'false' && localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true }
  }

  // ── Boot sequence ─────────────────────────────────────────────────────────
  useEffect(() => {
    applyTheme()
    fetchModels()

    // 1. Validate stored token (non-blocking)
    validate().then((authenticated) => {
      if (authenticated) {
        // 2. Only load sessions after auth is confirmed
        fetchSessions()
      } else if (!isServerless()) {
        // 3. Not authenticated & not serverless → open login modal
        setAuthModalOpen(true)
      } else {
        // 4. Serverless mode → skip auth, load sessions from localStorage
        fetchSessions()
      }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-fetch sessions when user logs in or enters demo mode
  useEffect(() => {
    if (isAuthenticated || demoMode) {
      fetchSessions()
    }
  }, [isAuthenticated, demoMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Show splash/spinner while validating stored token (prevents flash of IDE without auth)
  if (isValidating) {
    return (
      <div style={{
        position: 'fixed', inset: 0,
        background: 'var(--bg-primary, #0d1117)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 16, fontFamily: 'Inter, system-ui, sans-serif',
        zIndex: 9999,
      }}>
        {/* Spinner */}
        <div style={{
          width: 44, height: 44, borderRadius: '50%',
          border: '3px solid rgba(99,102,241,0.15)',
          borderTopColor: '#6366f1',
          animation: 'spin 0.8s linear infinite',
        }} />
        <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>Starting Content Recommendation AI…</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <>
      <WorkspaceManager />
      <IDEShell />
      <AuthModal />
      <ToastContainer />
    </>
  )
}
