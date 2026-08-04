import React, { useState } from 'react'
import { X, Palette, Grid, Sliders, Check } from 'lucide-react'
import { useSheetDocStore, SpreadsheetConfig } from '../../stores/sheetDocStore'
import { showToast } from '../../utils/toast'

interface Props {
  onClose: () => void
}

export const SheetCustomizerModal: React.FC<Props> = ({ onClose }) => {
  const { config, updateConfig } = useSheetDocStore()
  const [activeTab, setActiveTab] = useState<'theme' | 'grid' | 'options'>('theme')

  const THEMES: Array<{ id: SpreadsheetConfig['theme']; name: string; headerBg: string; text: string; description: string }> = [
    { id: 'modern', name: 'Modern Executive Slate', headerBg: '#1e293b', text: '#ffffff', description: 'Clean dark slate header with crisp numbers' },
    { id: 'classic', name: 'Academic Classic Blue', headerBg: '#1d4ed8', text: '#ffffff', description: 'Traditional Navy Blue table headers' },
    { id: 'emerald', name: 'Emerald Financial', headerBg: '#047857', text: '#ffffff', description: 'Corporate Green palette for accounting' },
    { id: 'executive', name: 'Amber Gold Executive', headerBg: '#b45309', text: '#ffffff', description: 'Warm Amber accents for executive summaries' },
    { id: 'dark', name: 'OLED Studio Dark', headerBg: '#0f172a', text: '#38bdf8', description: 'Sleek dark mode data grid' },
  ]

  const handleApplyTheme = (themeId: SpreadsheetConfig['theme']) => {
    updateConfig({ theme: themeId })
    showToast(`Applied ${themeId.toUpperCase()} Spreadsheet Palette!`, 'success')
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
    }}>
      <div style={{
        width: '100%', maxWidth: 640, background: 'var(--bg-elevated, #1e1e2e)',
        border: '1px solid var(--border, #313244)', borderRadius: 12,
        boxShadow: '0 20px 40px rgba(0,0,0,0.4)', display: 'flex', flexDirection: 'column',
        overflow: 'hidden', color: 'var(--text-primary, #cdd6f4)'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid var(--border, #313244)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sliders size={20} className="text-accent" />
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Advanced Sheet Customizer</h3>
              <p style={{ fontSize: 11, color: 'var(--text-tertiary, #a6adc8)', margin: 0 }}>Configure spreadsheet themes, grid rules, and auto-calculation</p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        {/* Tab Selector */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border, #313244)', background: 'var(--bg-secondary, #181825)' }}>
          {[
            { id: 'theme', label: 'Color Themes', icon: Palette },
            { id: 'grid', label: 'Grid Rules', icon: Grid },
            { id: 'options', label: 'Engine Options', icon: Sliders },
          ].map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  flex: 1, padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  fontSize: 12, fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--accent, #89b4fa)' : 'var(--text-secondary, #a6adc8)',
                  background: 'transparent', border: 'none', borderBottom: isActive ? '2px solid var(--accent, #89b4fa)' : '2px solid transparent',
                  cursor: 'pointer'
                }}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Body Content */}
        <div style={{ padding: 20, maxHeight: 380, overflowY: 'auto' }}>
          {activeTab === 'theme' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)' }}>SPREADSHEET PALETTE PRESETS</div>
              {THEMES.map(theme => {
                const isSelected = config.theme === theme.id
                return (
                  <div
                    key={theme.id}
                    onClick={() => handleApplyTheme(theme.id)}
                    style={{
                      padding: 12, borderRadius: 8, border: `1.5px solid ${isSelected ? 'var(--accent, #89b4fa)' : 'var(--border, #313244)'}`,
                      background: isSelected ? 'var(--accent-muted, rgba(137, 180, 250, 0.1))' : 'var(--bg-secondary, #181825)',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 6, background: theme.headerBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text, fontWeight: 700, fontSize: 11 }}>
                        A1
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{theme.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{theme.description}</div>
                      </div>
                    </div>
                    {isSelected && <Check size={18} className="text-accent" />}
                  </div>
                )
              })}
            </div>
          )}

          {activeTab === 'grid' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Show Gridlines</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Display border lines between data cells</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.showGridlines}
                  onChange={e => updateConfig({ showGridlines: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Show Headers</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Display column letters (A, B, C) and row numbers (1, 2, 3)</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.showHeaders}
                  onChange={e => updateConfig({ showHeaders: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </div>
            </div>
          )}

          {activeTab === 'options' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Auto-Calculate Formulas</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Automatically re-evaluate =SUM(), =AVERAGE() on value change</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.autoCalculate}
                  onChange={e => updateConfig({ autoCalculate: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 20px', borderTop: '1px solid var(--border, #313244)',
          display: 'flex', justifyContent: 'flex-end', background: 'var(--bg-secondary, #181825)'
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 20px', borderRadius: 6, background: 'var(--accent, #89b4fa)',
              color: '#ffffff', border: 'none', fontWeight: 600, fontSize: 12, cursor: 'pointer'
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
