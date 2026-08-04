import { Minus, Square, X, Palette, Check } from 'lucide-react'
import { useSettingsStore, THEME_PRESETS } from '../../stores/settingsStore'
import { useFileStore } from '../../stores/fileStore'
import { useState, useRef, useEffect } from 'react'
import logoImg from '../../assets/logo.png'
import { MenuBar } from './MenuBar'

export function TitleBar() {
  const { themePreset, setThemePreset } = useSettingsStore()
  const workspacePath = useFileStore(s => s.workspacePath)
  const [showPicker, setShowPicker] = useState(false)

  const workspaceName = workspacePath ? workspacePath.split(/[/\\]/).pop() : 'Content Recommendation AI - Advanced All in One Tool'

  return (
    <div className="title-bar">
      <div className="title-bar__left">
        <div className="title-bar__logo" style={{ gap: 8 }}>
          <img src="/app-icon.jpg" alt="Content Recommendation AI Logo" style={{ width: 20, height: 20, borderRadius: 5, objectFit: 'cover', boxShadow: '0 0 8px rgba(99, 102, 241, 0.4)' }} />
          <span style={{ fontWeight: 700, letterSpacing: '0.5px' }}>Content Recommendation AI</span>
        </div>
        <MenuBar />
      </div>

      <div className="title-bar__center">{workspaceName}</div>

      {/* Theme Controls */}
      <div className="theme-toggle">
        <button
          className={`theme-toggle__btn ${showPicker ? 'theme-toggle__btn--active' : ''}`}
          onClick={() => setShowPicker(!showPicker)}
          title="Change Theme"
        >
          <Palette />
        </button>
      </div>

      {/* Theme Picker Dropdown */}
      {showPicker && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setShowPicker(false)} />
          <div style={{
            position: 'absolute', top: 36, right: 120, zIndex: 100,
            background: 'var(--bg-elevated)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
            padding: '8px 0', minWidth: 200, animation: 'slideDown 0.15s ease',
            maxHeight: '60vh', overflowY: 'auto'
          }}>
            <div style={{ padding: '4px 12px 8px', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid var(--border-subtle)', marginBottom: 4 }}>
              Select Theme
            </div>
            {Object.entries(THEME_PRESETS).map(([id, theme]) => (
              <button
                key={id}
                onClick={() => { setThemePreset(id); setShowPicker(false) }}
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
                {themePreset === id && <Check size={14} />}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Window Controls */}
      <div className="title-bar__actions">
        <button className="title-bar__btn" onClick={() => window.electronAPI?.window?.minimize()}>
          <Minus />
        </button>
        <button className="title-bar__btn" onClick={() => window.electronAPI?.window?.maximize()}>
          <Square />
        </button>
        <button className="title-bar__btn title-bar__btn--close" onClick={() => window.electronAPI?.window?.close()}>
          <X />
        </button>
      </div>
    </div>
  )
}
