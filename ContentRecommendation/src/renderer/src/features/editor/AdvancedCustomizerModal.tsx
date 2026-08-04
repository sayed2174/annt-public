import { useState } from 'react'
import { X, Sliders, Palette, AlignLeft, Printer, Check, RefreshCw, Layers } from 'lucide-react'
import { useWordDocStore } from '../../stores/wordDocStore'
import { showToast } from '../../utils/toast'

interface AdvancedCustomizerModalProps {
  isOpen: boolean
  onClose: () => void
  onApplyPrint?: () => void
}

const PALETTE_PRESETS = [
  {
    name: 'Classic Academic',
    colors: { bodyText: '#0f172a', h1Color: '#0f172a', h2Color: '#1e293b', h3Color: '#334155', accentColor: '#3b82f6', tableHeaderBg: '#f1f5f9' }
  },
  {
    name: 'Modern Executive (Navy)',
    colors: { bodyText: '#0f172a', h1Color: '#1e3a8a', h2Color: '#1d4ed8', h3Color: '#2563eb', accentColor: '#1d4ed8', tableHeaderBg: '#eff6ff' }
  },
  {
    name: 'Emerald Corporate',
    colors: { bodyText: '#064e3b', h1Color: '#065f46', h2Color: '#047857', h3Color: '#059669', accentColor: '#059669', tableHeaderBg: '#ecfdf5' }
  },
  {
    name: 'Sunset Burgundy',
    colors: { bodyText: '#4c0519', h1Color: '#881337', h2Color: '#9f1239', h3Color: '#be123c', accentColor: '#be123c', tableHeaderBg: '#fff1f2' }
  },
  {
    name: 'Slate Minimalist',
    colors: { bodyText: '#1e293b', h1Color: '#0f172a', h2Color: '#334155', h3Color: '#475569', accentColor: '#475569', tableHeaderBg: '#f8fafc' }
  }
]

export function AdvancedCustomizerModal({ isOpen, onClose, onApplyPrint }: AdvancedCustomizerModalProps) {
  const { documentConfig, updateConfig } = useWordDocStore()
  const [activeTab, setActiveTab] = useState<'margins' | 'colors' | 'spacing' | 'page'>('margins')

  if (!isOpen) return null

  const currentColors = documentConfig.customColors || {
    bodyText: '#0f172a',
    h1Color: '#0f172a',
    h2Color: '#1e293b',
    h3Color: '#334155',
    accentColor: '#3b82f6',
    tableHeaderBg: '#f1f5f9'
  }

  const currentMargins = documentConfig.margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 }

  const handleMarginChange = (key: keyof typeof currentMargins, val: number) => {
    updateConfig({
      margins: { ...currentMargins, [key]: Math.max(0.1, Math.min(3.0, Math.round(val * 100) / 100)) }
    })
  }

  const handlePresetMargin = (preset: 'normal' | 'narrow' | 'moderate' | 'wide' | 'book') => {
    let m = { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 }
    if (preset === 'narrow') m = { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 }
    else if (preset === 'moderate') m = { top: 0.75, bottom: 0.75, left: 0.75, right: 0.75 }
    else if (preset === 'wide') m = { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 }
    else if (preset === 'book') m = { top: 1.0, bottom: 1.0, left: 1.25, right: 0.75 }
    updateConfig({ margins: m })
  }

  const handleColorChange = (key: keyof typeof currentColors, color: string) => {
    updateConfig({
      customColors: { ...currentColors, [key]: color }
    })
  }

  const handleApplyPalette = (preset: typeof PALETTE_PRESETS[0]) => {
    updateConfig({ customColors: { ...preset.colors } })
    showToast(`Applied ${preset.name} color theme`, 'success')
  }

  const handleResetDefaults = () => {
    updateConfig({
      margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
      lineSpacing: 1.5,
      paragraphSpacing: 12,
      firstLineIndent: 0,
      gutterMargin: 0,
      customColors: {
        bodyText: '#0f172a',
        h1Color: '#0f172a',
        h2Color: '#1e293b',
        h3Color: '#334155',
        accentColor: '#3b82f6',
        tableHeaderBg: '#f1f5f9'
      }
    })
    showToast('Reset all document formatting to defaults', 'info')
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 10000,
      background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }}>
      <div style={{
        width: '100%', maxWidth: 780, maxHeight: '90vh',
        background: 'var(--bg-elevated, #1e1e2e)', border: '1px solid var(--border, #313244)',
        borderRadius: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        color: 'var(--text-primary, #cdd6f4)', fontFamily: 'inherit'
      }}>

        {/* Modal Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px', borderBottom: '1px solid var(--border, #313244)',
          background: 'var(--bg-secondary, #181825)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ padding: 6, borderRadius: 6, background: 'var(--accent-muted, rgba(137,180,250,0.15))', color: 'var(--accent, #89b4fa)' }}>
              <Sliders size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Advanced Document Customizer</h3>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--text-tertiary, #a6adc8)' }}>Configure document geometry, colors, line metrics & print layout</p>
            </div>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-tertiary, #a6adc8)', padding: 4 }}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Tabs */}
        <div style={{
          display: 'flex', borderBottom: '1px solid var(--border, #313244)',
          background: 'var(--bg-secondary, #181825)', padding: '0 12px'
        }}>
          {[
            { id: 'margins', label: 'Margins & Geometry', icon: Layers },
            { id: 'colors', label: 'Color Palettes', icon: Palette },
            { id: 'spacing', label: 'Line & Paragraph Spacing', icon: AlignLeft },
            { id: 'page', label: 'Page & Print Setup', icon: Printer }
          ].map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '10px 14px',
                  fontSize: 12, fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--accent, #89b4fa)' : 'var(--text-secondary, #bac2de)',
                  borderBottom: isActive ? '2px solid var(--accent, #89b4fa)' : '2px solid transparent',
                  background: 'none', border: 'none', cursor: 'pointer', outline: 'none'
                }}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            )
          })}
        </div>

        {/* Modal Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>

          {/* TAB 1: MARGINS */}
          {activeTab === 'margins' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 10px 0' }}>Margin Presets</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                  {[
                    { id: 'normal', name: 'Normal', val: '1.0in' },
                    { id: 'narrow', name: 'Narrow', val: '0.5in' },
                    { id: 'moderate', name: 'Moderate', val: '0.75in' },
                    { id: 'wide', name: 'Wide', val: '1.5in' },
                    { id: 'book', name: 'Book / Mirror', val: '1.25" / 0.75"' }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => handlePresetMargin(p.id as any)}
                      style={{
                        padding: '10px 8px', borderRadius: 8, border: '1px solid var(--border, #313244)',
                        background: 'var(--bg-secondary, #181825)', cursor: 'pointer', textAlign: 'center',
                        color: 'var(--text-primary, #cdd6f4)', transition: 'all 0.15s'
                      }}
                      onMouseOver={e => e.currentTarget.style.borderColor = 'var(--accent, #89b4fa)'}
                      onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border, #313244)'}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary, #a6adc8)', marginTop: 2 }}>{p.val}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 12px 0' }}>Custom Margin Dimensions (Inches)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  {[
                    { key: 'top', label: 'Top Margin', val: currentMargins.top },
                    { key: 'bottom', label: 'Bottom Margin', val: currentMargins.bottom },
                    { key: 'left', label: 'Left Margin', val: currentMargins.left },
                    { key: 'right', label: 'Right Margin', val: currentMargins.right }
                  ].map(m => (
                    <div key={m.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span>{m.label}</span>
                        <span style={{ fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>{m.val.toFixed(2)} in</span>
                      </div>
                      <input
                        type="range" min="0.1" max="3.0" step="0.05"
                        value={m.val}
                        onChange={e => handleMarginChange(m.key as any, parseFloat(e.target.value))}
                        style={{ width: '100%', accentColor: 'var(--accent, #89b4fa)' }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Gutter Margin */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 10, borderTop: '1px solid var(--border, #313244)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>Binding Gutter Margin</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>{(documentConfig.gutterMargin || 0).toFixed(2)} in</span>
                </div>
                <input
                  type="range" min="0.0" max="1.0" step="0.05"
                  value={documentConfig.gutterMargin || 0}
                  onChange={e => updateConfig({ gutterMargin: parseFloat(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent, #89b4fa)' }}
                />
              </div>
            </div>
          )}

          {/* TAB 2: COLORS */}
          {activeTab === 'colors' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 10px 0' }}>Curated Palette Presets</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                  {PALETTE_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleApplyPalette(preset)}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '10px 14px', borderRadius: 8, border: '1px solid var(--border, #313244)',
                        background: 'var(--bg-secondary, #181825)', cursor: 'pointer', textAlign: 'left'
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary, #cdd6f4)' }}>{preset.name}</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {[preset.colors.h1Color, preset.colors.h2Color, preset.colors.accentColor].map((c, i) => (
                          <div key={i} style={{ width: 14, height: 14, borderRadius: '50%', background: c, border: '1px solid rgba(255,255,255,0.2)' }} />
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: 13, fontWeight: 600, margin: '0 0 12px 0' }}>Custom Document Element Colors</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  {[
                    { key: 'bodyText', label: 'Primary Body Text' },
                    { key: 'h1Color', label: 'Heading 1 Color' },
                    { key: 'h2Color', label: 'Heading 2 Color' },
                    { key: 'h3Color', label: 'Heading 3 Color' },
                    { key: 'accentColor', label: 'Accent & Borders' },
                    { key: 'tableHeaderBg', label: 'Table Header Fill' }
                  ].map(item => (
                    <div key={item.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--bg-secondary, #181825)', borderRadius: 8, border: '1px solid var(--border, #313244)' }}>
                      <span style={{ fontSize: 12 }}>{item.label}</span>
                      <input
                        type="color"
                        value={currentColors[item.key as keyof typeof currentColors] || '#0f172a'}
                        onChange={e => handleColorChange(item.key as any, e.target.value)}
                        style={{ width: 32, height: 26, border: 'none', background: 'none', cursor: 'pointer', borderRadius: 4 }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SPACING */}
          {activeTab === 'spacing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>Line Spacing Multiplier</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>{(documentConfig.lineSpacing || 1.5).toFixed(2)}x</span>
                </div>
                <input
                  type="range" min="1.0" max="3.0" step="0.05"
                  value={documentConfig.lineSpacing || 1.5}
                  onChange={e => updateConfig({ lineSpacing: parseFloat(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent, #89b4fa)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>Paragraph Spacing After</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>{documentConfig.paragraphSpacing || 12} pt</span>
                </div>
                <input
                  type="range" min="0" max="36" step="2"
                  value={documentConfig.paragraphSpacing || 12}
                  onChange={e => updateConfig({ paragraphSpacing: parseInt(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent, #89b4fa)' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>First Line Indent</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>{(documentConfig.firstLineIndent || 0).toFixed(2)} in</span>
                </div>
                <input
                  type="range" min="0.0" max="1.0" step="0.05"
                  value={documentConfig.firstLineIndent || 0}
                  onChange={e => updateConfig({ firstLineIndent: parseFloat(e.target.value) })}
                  style={{ width: '100%', accentColor: 'var(--accent, #89b4fa)' }}
                />
              </div>
            </div>
          )}

          {/* TAB 4: PAGE & PRINT */}
          {activeTab === 'page' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Paper Size</label>
                  <select
                    value={documentConfig.pageSize || 'A4'}
                    onChange={e => updateConfig({ pageSize: e.target.value as any })}
                    style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #313244)', background: 'var(--bg-secondary, #181825)', color: 'var(--text-primary, #cdd6f4)', fontSize: 12 }}
                  >
                    <option value="A4">A4 (8.27" x 11.69")</option>
                    <option value="letter">US Letter (8.5" x 11.0")</option>
                    <option value="legal">US Legal (8.5" x 14.0")</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Orientation</label>
                  <select
                    value={documentConfig.orientation || 'portrait'}
                    onChange={e => updateConfig({ orientation: e.target.value as any })}
                    style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid var(--border, #313244)', background: 'var(--bg-secondary, #181825)', color: 'var(--text-primary, #cdd6f4)', fontSize: 12 }}
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
              </div>

              {/* H1 Heading Page Break Option & Smart Exceptions */}
              <div style={{
                display: 'flex', flexDirection: 'column', gap: 10,
                padding: '14px 16px', borderRadius: 8, border: '1px solid var(--border, #313244)',
                background: 'var(--bg-secondary, #181825)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>Start H1 Headings on New Page</div>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary, #a6adc8)', marginTop: 2 }}>Automatically insert page break before main section headings (H1)</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={!!documentConfig.pageBreakBeforeH1}
                    onChange={e => updateConfig({ pageBreakBeforeH1: e.target.checked })}
                    style={{ width: 18, height: 18, accentColor: 'var(--accent, #89b4fa)', cursor: 'pointer' }}
                  />
                </div>

                {documentConfig.pageBreakBeforeH1 && (
                  <div style={{
                    display: 'flex', flexDirection: 'column', gap: 8,
                    paddingTop: 10, borderTop: '1px solid var(--border, #313244)', marginLeft: 4
                  }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent, #89b4fa)' }}>SMART EXCEPTIONS & RULES</div>
                    
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={documentConfig.pageBreakBeforeH1Exceptions?.exceptFirstPage ?? true}
                        onChange={e => updateConfig({
                          pageBreakBeforeH1Exceptions: {
                            ...(documentConfig.pageBreakBeforeH1Exceptions || {}),
                            exceptFirstPage: e.target.checked
                          }
                        })}
                        style={{ accentColor: 'var(--accent, #89b4fa)', cursor: 'pointer' }}
                      />
                      <span>Except Page 1 (Don't break before document main title at start)</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={documentConfig.pageBreakBeforeH1Exceptions?.exceptFreshPage ?? true}
                        onChange={e => updateConfig({
                          pageBreakBeforeH1Exceptions: {
                            ...(documentConfig.pageBreakBeforeH1Exceptions || {}),
                            exceptFreshPage: e.target.checked
                          }
                        })}
                        style={{ accentColor: 'var(--accent, #89b4fa)', cursor: 'pointer' }}
                      />
                      <span>Except when H1 already starts at top of a fresh page</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={documentConfig.pageBreakBeforeH1Exceptions?.keepWithNext ?? true}
                        onChange={e => updateConfig({
                          pageBreakBeforeH1Exceptions: {
                            ...(documentConfig.pageBreakBeforeH1Exceptions || {}),
                            keepWithNext: e.target.checked
                          }
                        })}
                        style={{ accentColor: 'var(--accent, #89b4fa)', cursor: 'pointer' }}
                      />
                      <span>Keep Headings with Next Paragraph (Prevent Orphan Headings)</span>
                    </label>
                  </div>
                )}
              </div>



              {/* Live Mini Preview Box */}
              <div style={{
                padding: 16, borderRadius: 8, border: '1px solid var(--border, #313244)',
                background: 'var(--bg-secondary, #181825)', display: 'flex', flexDirection: 'column', gap: 8
              }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary, #a6adc8)' }}>LIVE PAGE PRINT PREVIEW BOUNDS</div>
                <div style={{
                  height: 120, background: '#ffffff', borderRadius: 4, margin: '0 auto',
                  width: documentConfig.orientation === 'landscape' ? 200 : 140,
                  padding: `${(currentMargins.top * 10)}px ${(currentMargins.right * 10)}px ${(currentMargins.bottom * 10)}px ${(currentMargins.left * 10)}px`,
                  boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4, overflow: 'hidden'
                }}>
                  <div style={{ height: 8, background: currentColors.h1Color, borderRadius: 2, width: '70%' }} />
                  <div style={{ height: 4, background: currentColors.bodyText, borderRadius: 1, width: '100%', opacity: 0.7 }} />
                  <div style={{ height: 4, background: currentColors.bodyText, borderRadius: 1, width: '90%', opacity: 0.7 }} />
                  <div style={{ height: 4, background: currentColors.bodyText, borderRadius: 1, width: '95%', opacity: 0.7 }} />
                  <div style={{ height: 6, background: currentColors.h2Color, borderRadius: 2, width: '50%', marginTop: 4 }} />
                  <div style={{ height: 4, background: currentColors.bodyText, borderRadius: 1, width: '100%', opacity: 0.7 }} />
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 20px', borderTop: '1px solid var(--border, #313244)',
          background: 'var(--bg-secondary, #181825)'
        }}>
          <button
            onClick={handleResetDefaults}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              fontSize: 12, borderRadius: 6, border: '1px solid var(--border, #313244)',
              background: 'none', color: 'var(--text-secondary, #bac2de)', cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} />
            Reset Defaults
          </button>

          <div style={{ display: 'flex', gap: 10 }}>
            {onApplyPrint && (
              <button
                onClick={() => { onClose(); onApplyPrint(); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px',
                  fontSize: 12, borderRadius: 6, border: '1px solid var(--accent, #89b4fa)',
                  background: 'rgba(137,180,250,0.15)', color: 'var(--accent, #89b4fa)', cursor: 'pointer', fontWeight: 600
                }}
              >
                <Printer size={14} />
                Print Document
              </button>
            )}

            <button
              onClick={onClose}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 18px',
                fontSize: 12, borderRadius: 6, border: 'none',
                background: 'var(--accent, #89b4fa)', color: '#11111b', cursor: 'pointer', fontWeight: 600
              }}
            >
              <Check size={14} />
              Done
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
