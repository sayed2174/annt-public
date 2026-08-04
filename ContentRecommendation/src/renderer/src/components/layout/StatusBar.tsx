import { useState, useEffect } from 'react'
import { GitBranch, Bot, AlertCircle, Bell, Zap, Wifi, WifiOff, Command, CircleX, TriangleAlert, Server } from 'lucide-react'
import { useUIStore } from '../../stores/uiStore'
import { useAIStore } from '../../stores/aiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useEditorStore } from '../../stores/editorStore'
import { useProblemsStore } from '../../stores/problemsStore'
import { API_URL } from '../../services/apiClient'

export function StatusBar() {
  const { toggleBottomPanel, toggleRightPanel, toggleCommandPalette, setBottomPanelTab } = useUIStore()
  const { isStreaming, model, useMultiAgent, activeSessionId } = useAIStore()
  const { themePreset, backendUrl } = useSettingsStore()
  const { errorCount, warningCount } = useProblemsStore()
  const activeTabPath = useEditorStore(s => s.activeTabPath)
  const activeTab = useEditorStore(s => s.openTabs.find(t => t.path === s.activeTabPath))

  const [cursorLine, setCursorLine] = useState(1)
  const [cursorCol, setCursorCol] = useState(1)
  const [backendStatus] = useState<'checking' | 'online' | 'error'>('online')

  // Listen for cursor change events from the editor
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail) {
        setCursorLine(detail.line)
        setCursorCol(detail.col)
      }
    }
    window.addEventListener('editor:cursorChange', handler)
    return () => window.removeEventListener('editor:cursorChange', handler)
  }, [])

  // Get language display name
  const languageDisplay = activeTab?.language
    ? activeTab.language.charAt(0).toUpperCase() + activeTab.language.slice(1)
    : null

  return (
    <div className="status-bar">
      <div className="status-bar__section">
        <div className="status-bar__item" title="Source Control">
          <GitBranch /> <span>main</span>
        </div>
        <div className="status-bar__item" title="Errors & Warnings" onClick={() => { setBottomPanelTab('problems') }} style={{ cursor: 'pointer' }}>
          <CircleX size={13} style={{ color: errorCount > 0 ? 'var(--error)' : undefined }} /> <span>{errorCount}</span>
          <TriangleAlert size={13} style={{ color: warningCount > 0 ? 'var(--warning)' : undefined, marginLeft: 4 }} /> <span>{warningCount}</span>
        </div>
        {activeSessionId && (
          <div className="status-bar__item" title="Active Session" style={{ opacity: 0.8 }}>
            <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              📂 {activeSessionId.slice(0, 8)}...
            </span>
          </div>
        )}
      </div>

      <div className="status-bar__section status-bar__section--right">
        {/* Streaming indicator */}
        {isStreaming && (
          <div className="status-bar__item" style={{ color: '#fbbf24' }}>
            <Zap style={{ animation: 'pulse 1s infinite' }} /> <span>Streaming...</span>
          </div>
        )}

        {/* Engine Status */}
        <div className="status-bar__item" title="Content Recommendation AI Client Engine Status">
          <Server size={14} style={{ color: '#34d399' }} />
          <span>Content Recommendation AI Engine Active</span>
        </div>

        {/* AI Status */}
        <div className="status-bar__item" onClick={toggleRightPanel} title="Toggle AI Panel">
          {isStreaming ? <WifiOff /> : <Bot />}
          <span>{useMultiAgent ? 'Multi-Agent' : 'Single'}</span>
        </div>

        {/* Model */}
        <div className="status-bar__item" title={`Model: ${model}`}>
          <span>{model.split('-').slice(0, 2).join('-')}</span>
        </div>

        {/* Command Palette */}
        <div className="status-bar__item" onClick={toggleCommandPalette} title="Command Palette (Ctrl+Shift+P)">
          <Command /> <span>Ctrl+⇧+P</span>
        </div>

        <div className="status-bar__item" onClick={toggleBottomPanel} title="Toggle Terminal">
          <span>Terminal</span>
        </div>

        {/* Language */}
        {languageDisplay && (
          <div className="status-bar__item" title="Language">
            <span>{languageDisplay}</span>
          </div>
        )}

        {/* Theme */}
        <div className="status-bar__item" title={`Theme: ${themePreset}`}>
          <span>🎨 {themePreset}</span>
        </div>

        <div className="status-bar__item">
          <span>UTF-8</span>
        </div>

        {/* Cursor Position */}
        {activeTabPath && (
          <div className="status-bar__item" title="Cursor Position">
            <span>Ln {cursorLine}, Col {cursorCol}</span>
          </div>
        )}

        <div className="status-bar__item" title="Notifications">
          <Bell />
        </div>
      </div>
    </div>
  )
}
