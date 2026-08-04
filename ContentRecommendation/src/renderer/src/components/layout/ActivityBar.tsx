/**
 * Activity Bar — VS Code-style vertical icon strip
 * Clean, animated, with proper sidebar tab switching
 */

import { useState, startTransition } from 'react'
import {
  Files, Search, GitBranch, Bot, Brain, Shield, BarChart3, Settings,
  MessageSquare, Workflow, Presentation, Briefcase, FileSearch, Video, Cpu,
  Sun, Moon, Sparkles, User, Info, LogOut, Palette, ArrowRightLeft, Network
} from 'lucide-react'
import { useUIStore } from '../../stores/uiStore'
import { useSettingsStore, THEME_PRESETS } from '../../stores/settingsStore'
import { useAuthStore } from '../../stores/authStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'

// Islamic AI crescent icon (custom SVG)
function IslamicIcon({ size = 20, strokeWidth = 1.5 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

/* ── Button Definitions ──────────────────────── */

const TOP_ITEMS = [
  { id: 'explorer' as const, icon: Files, label: 'Explorer', shortcut: 'Ctrl+Shift+E' },
  { id: 'search' as const, icon: Search, label: 'Search', shortcut: 'Ctrl+Shift+F' },
  { id: 'git' as const, icon: GitBranch, label: 'Source Control', shortcut: 'Ctrl+Shift+G' },
]

const FEATURE_ITEMS = [
  { id: 'chat' as const, icon: MessageSquare, label: 'AI Chat', shortcut: 'Ctrl+Shift+A', isChat: true },
  { id: 'serverless-dev-agent' as const, icon: Cpu, label: 'ServerlessDevAgent (Autonomous AI Dev)' },
  { id: 'agent-prep' as const, icon: Workflow, label: 'Agent Prep' },
  { id: 'yt-recommender' as const, icon: Video, label: 'AI Content Recommender' },
  { id: 'llm-proxy' as const, icon: Network, label: 'LLM Proxy (Multi-Provider Gateway)' }
]

/* ── Component ──────────────────────────────── */

export function ActivityBar() {
  const { sidebarPanel, setSidebarPanel, sidebarVisible, toggleSidebar, toggleRightPanel, rightPanelVisible, setAuthModalOpen } = useUIStore()
  const { themePreset, setThemePreset } = useSettingsStore()
  const { user, isAuthenticated, logout } = useAuthStore()
  const [tooltip, setTooltip] = useState<{ id: string; y: number } | null>(null)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)

  const handleClick = (id: string, isChat?: boolean) => {
    startTransition(() => {
      if (isChat) {
        toggleRightPanel()
      } else {
        if (!sidebarVisible) toggleSidebar()
        setSidebarPanel(id as any)
      }
    })
  }

  const isActive = (id: string, isChat?: boolean) => {
    if (isChat) return rightPanelVisible
    if (id === 'yt-recommender') return useEditorStore.getState().activeTabPath === 'yt-recommender'
    return sidebarVisible && sidebarPanel === id
  }

  /* Tooltip wrapper */
  const IconBtn = ({ id, icon: Icon, label, shortcut, isChat, bottom }: any) => {
    const active = isActive(id, isChat)
    return (
      <div
        className="activity-bar__item-wrap"
        onMouseEnter={e => {
          const rect = e.currentTarget.getBoundingClientRect()
          setTooltip({ id, y: rect.top + rect.height / 2 })
        }}
        onMouseLeave={() => setTooltip(null)}
      >
        <button
          className={`activity-bar__btn ${active ? 'activity-bar__btn--active' : ''}`}
          onClick={() => {
            if (id === 'settings') return setSidebarPanel('settings')
            if (id === 'palette') return setSidebarPanel('settings')
            if (id === 'info') return showToast('Content Recommendation AI v1.0', 'info')
            if (id === 'refresh') return window.location.reload()
            if (id === 'logout') return logout()
            if (id === 'yt-recommender') {
              useEditorStore.getState().addTab({ path: 'yt-recommender', name: 'AI YouTube Recommender', extension: 'yt', content: '', language: 'plaintext' })
              return
            }
            if (id === 'serverless-dev-agent') {
              useEditorStore.getState().addTab({ path: 'serverless-dev-agent', name: 'ServerlessDevAgent Studio', extension: 'devagent', content: '', language: 'typescript' })
              return
            }
            handleClick(id, isChat)
          }}
          aria-label={label}
        >
          <Icon size={20} strokeWidth={active ? 2 : 1.5} />
        </button>

        {/* Tooltip */}
        {tooltip?.id === id && (
          <div className="activity-bar__tooltip" style={{ top: tooltip?.y }}>
            <span>{label}</span>
            {shortcut && <span className="activity-bar__tooltip-shortcut">{shortcut}</span>}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="activity-bar">
      {/* Top section */}
      <div className="activity-bar__section">
        {TOP_ITEMS.map(item => <IconBtn key={item.id} {...item} />)}
        <div className="activity-bar__divider" />
        {FEATURE_ITEMS.map(item => <IconBtn key={item.id} {...item} />)}
      </div>

      {/* Bottom section */}
      <div className="activity-bar__section activity-bar__section--bottom">
        <div className="activity-bar__item-wrap"
             onMouseEnter={e => { const rect = e.currentTarget.getBoundingClientRect(); setTooltip({ id: 'user', y: rect.top + rect.height / 2 }) }}
             onMouseLeave={() => setTooltip(null)}
        >
          <div className="activity-bar__user" onClick={() => {
            if (isAuthenticated) {
              setUserMenuOpen(!userMenuOpen)
            } else {
              setAuthModalOpen(true)
            }
          }}>
            <User size={14} />
          </div>
          {tooltip?.id === 'user' && !userMenuOpen && (
            <div className="activity-bar__tooltip" style={{ top: tooltip.y }}>
              {isAuthenticated ? user?.username || 'User' : 'Sign In'}
            </div>
          )}
          {userMenuOpen && isAuthenticated && (
            <div style={{
              position: 'absolute', left: 56, bottom: 0,
              background: 'rgba(30, 41, 59, 0.95)', border: '1px solid rgba(51, 65, 85, 0.8)',
              backdropFilter: 'blur(16px)',
              borderRadius: '12px', padding: '12px', zIndex: 100,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)', 
              minWidth: 180, display: 'flex', flexDirection: 'column', gap: 12
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={16} color="#818cf8" />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'white' }}>{user?.username}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{user?.email}</div>
                </div>
              </div>
              <div style={{ height: 1, background: 'rgba(51, 65, 85, 0.8)' }} />
              <button onClick={() => { logout(); setUserMenuOpen(false) }} style={{
                display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                padding: '8px 10px', background: 'none', border: 'none', color: '#f87171',
                cursor: 'pointer', borderRadius: '8px', fontSize: 13, fontWeight: 500, textAlign: 'left',
                transition: 'background-color 0.2s'
              }} onMouseOver={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'} onMouseOut={e => e.currentTarget.style.background = 'none'}>
                <LogOut size={16} /> Sign Out
              </button>
            </div>
          )}
        </div>
        {/* Theme Menu */}
        <div className="activity-bar__item-wrap"
             onMouseEnter={e => { const rect = e.currentTarget.getBoundingClientRect(); setTooltip({ id: 'theme', y: rect.top + rect.height / 2 }) }}
             onMouseLeave={() => setTooltip(null)}
        >
          <button className="activity-bar__btn" onClick={() => { setThemeMenuOpen(!themeMenuOpen); setUserMenuOpen(false); }}>
            <Palette size={20} strokeWidth={1.5} />
          </button>
          
          {tooltip?.id === 'theme' && !themeMenuOpen && (
            <div className="activity-bar__tooltip" style={{ top: tooltip.y }}>Change Theme</div>
          )}

          {themeMenuOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setThemeMenuOpen(false)} />
              <div style={{
                position: 'absolute', left: 56, bottom: 40,
                background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                backdropFilter: 'blur(16px)', borderRadius: '12px', padding: '8px 0', zIndex: 100,
                boxShadow: 'var(--shadow-lg)', minWidth: 200, maxHeight: '60vh', overflowY: 'auto'
              }}>
                <div style={{ padding: '4px 12px 8px', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid var(--border-subtle)', marginBottom: 4 }}>
                  Select Theme
                </div>
                {Object.entries(THEME_PRESETS).map(([id, theme]) => (
                  <button
                    key={id}
                    onClick={() => { setThemePreset(id); setThemeMenuOpen(false) }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      width: '100%', padding: '8px 12px', background: 'transparent', border: 'none',
                      color: themePreset === id ? 'var(--accent)' : 'var(--text-primary)',
                      fontSize: 12, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit'
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 12, height: 12, borderRadius: '50%', background: theme.bgPrimary, border: '1px solid var(--border)' }} />
                      {theme.name}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <IconBtn id="settings" icon={Settings} label="Settings" />
      </div>
    </div>
  )
}
