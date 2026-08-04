/**
 * ⚙️ Settings Panel — Sidebar settings view
 * Controls theme, editor, backend, and layout settings
 */

import { useState } from 'react'
import {
  Sun, Moon, Palette, Type, Monitor, Code2, Globe, Sliders, ChevronDown, ChevronRight, RotateCcw, Check, FolderOpen, Plus, X, RefreshCw
} from 'lucide-react'
import { useSettingsStore, THEME_PRESETS, FONT_OPTIONS, LAYOUT_PRESETS } from '../../stores/settingsStore'
import { useFileStore } from '../../stores/fileStore'
import { showToast } from '../../utils/toast'

function Section({ title, icon: Icon, children, defaultOpen = true }: { title: string; icon: any; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <button onClick={() => setOpen(!open)} style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)', fontSize: 12, fontWeight: 600,
      }}>
        {open ? <ChevronDown size={12}/> : <ChevronRight size={12}/>}
        <Icon size={14} style={{ color: 'var(--accent)' }}/>
        {title}
      </button>
      {open && <div style={{ padding: '0 14px 12px' }}>{children}</div>}
    </div>
  )
}

function SettingRow({ label, children, description }: { label: string; children: React.ReactNode; description?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.03)', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', flexShrink: 0 }}>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{children}</div>
      </div>
      {description && (
        <span style={{ fontSize: 10, color: 'var(--text-secondary)', opacity: 0.65, lineHeight: '1.4' }}>
          {description}
        </span>
      )}
    </div>
  )
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} style={{
      width: 36, height: 20, borderRadius: 10, border: 'none', cursor: 'pointer',
      background: value ? 'var(--accent)' : 'var(--bg-tertiary)',
      position: 'relative', transition: 'background 0.2s',
    }}>
      <div style={{
        width: 14, height: 14, borderRadius: '50%', background: 'white',
        position: 'absolute', top: 3, left: value ? 19 : 3, transition: 'left 0.2s',
      }}/>
    </button>
  )
}

function SmallSelect({ value, options, onChange }: { value: string; options: { id: string; name: string }[]; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} style={{
      background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
      color: 'var(--text-primary)', fontSize: 11, padding: '3px 6px', cursor: 'pointer', maxWidth: 140,
    }}>
      {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  )
}

function NumberInput({ value, min, max, step, onChange }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <input type="number" value={value} min={min} max={max} step={step || 1} onChange={e => onChange(Number(e.target.value))} style={{
      width: 56, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
      color: 'var(--text-primary)', fontSize: 11, padding: '3px 6px', textAlign: 'center',
    }}/>
  )
}

function TagInputSection({
  title,
  description,
  items,
  placeholder,
  onAdd,
  onRemove,
  onRefresh,
}: {
  title: string
  description: string
  items: string[]
  placeholder: string
  onAdd: (val: string) => void
  onRemove: (val: string) => void
  onRefresh: () => void
}) {
  const [val, setVal] = useState('')

  const handleAdd = () => {
    if (val.trim()) {
      onAdd(val.trim())
      setVal('')
      setTimeout(onRefresh, 50)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.03)', gap: 6 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{title}</div>
      <div style={{ fontSize: 10, color: 'var(--text-secondary)', opacity: 0.65, lineHeight: '1.4' }}>{description}</div>
      
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '4px 0' }}>
        {items.map(item => (
          <span
            key={item}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px',
              borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)', fontSize: 11, color: 'var(--text-primary)'
            }}
          >
            {item}
            <button
              onClick={() => { onRemove(item); setTimeout(onRefresh, 50) }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: 'var(--text-tertiary)' }}
              title={`Remove ${item}`}
            >
              <X size={10} />
            </button>
          </span>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
        <input
          type="text"
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          placeholder={placeholder}
          style={{
            flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', padding: '3px 8px', fontSize: 11,
            color: 'var(--text-primary)', outline: 'none'
          }}
        />
        <button
          onClick={handleAdd}
          disabled={!val.trim()}
          style={{
            padding: '3px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)',
            border: 'none', color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer',
            opacity: val.trim() ? 1 : 0.5
          }}
        >
          Add
        </button>
      </div>
    </div>
  )
}

export function SettingsPanel() {
  const s = useSettingsStore()

  return (
    <>
      <div className="sidebar__header">Settings</div>
      <div style={{ flex: 1, overflowY: 'auto' }}>

        {/* ─── File Explorer Config ─── */}
        <Section title="File Explorer Config" icon={FolderOpen} defaultOpen={true}>
          <SettingRow 
            label="Explorer Tree Depth"
            description="Controls the recursive folder scanning depth limit of the file explorer tree. Higher values display deeper subfolders."
          >
            <NumberInput 
              value={s.explorerDepthLimit ?? 5} 
              min={1} 
              max={50} 
              onChange={val => {
                s.setExplorerDepthLimit(val)
                setTimeout(() => useFileStore.getState().refreshTree(), 50)
              }}
            />
          </SettingRow>

          <TagInputSection
            title="Hidden Folders"
            description="Folders listed here will be hidden from the file explorer tree (e.g., node_modules, .git, target)."
            items={s.hiddenFolders || []}
            placeholder="Add folder name (e.g. .env)..."
            onAdd={s.addHiddenFolder}
            onRemove={s.removeHiddenFolder}
            onRefresh={() => useFileStore.getState().refreshTree()}
          />

          <TagInputSection
            title="Hidden Extensions"
            description="Files with these extensions will be hidden from the file explorer tree (e.g., .pyc, .log)."
            items={s.hiddenExtensions || []}
            placeholder="Add extension (e.g. .tmp)..."
            onAdd={s.addHiddenExtension}
            onRemove={s.removeHiddenExtension}
            onRefresh={() => useFileStore.getState().refreshTree()}
          />

          <div style={{ marginTop: 10 }}>
            <button
              onClick={() => {
                useFileStore.getState().refreshTree()
                showToast('File explorer tree refreshed', 'success')
              }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)',
                background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: 11, fontWeight: 500, cursor: 'pointer'
              }}
            >
              <RefreshCw size={12} /> Apply & Refresh File Tree
            </button>
          </div>
        </Section>

        {/* ─── Appearance ─── */}
        <Section title="Appearance" icon={Palette}>
          <SettingRow label="Theme">
            <button onClick={s.toggleTheme} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, cursor: 'pointer', color: 'var(--text-primary)',
            }}>
              {s.isDark ? <Moon size={12}/> : <Sun size={12}/>} {s.isDark ? 'Dark' : 'Light'}
            </button>
          </SettingRow>

          <div style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '8px 0 4px', fontWeight: 600 }}>Color Presets</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
            {Object.entries(THEME_PRESETS).map(([key, preset]) => (
              <button key={key} onClick={() => s.setThemePreset(key)} style={{
                padding: '4px 0', borderRadius: 'var(--radius-sm)', fontSize: 9, border: s.themePreset === key ? '2px solid var(--accent)' : '1px solid var(--border)',
                background: s.themePreset === key ? 'var(--accent-muted)' : 'var(--bg-tertiary)',
                color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
              }}>
                <span style={{ width: 14, height: 14, borderRadius: '50%', background: preset.accentColor, display: 'block' }}/>
                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          <SettingRow label="Accent Color">
            <input type="color" value={s.accentColor} onChange={e => s.setAccentColor(e.target.value)} style={{ width: 28, height: 22, border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', padding: 0, background: 'none' }}/>
          </SettingRow>

          <SettingRow label="Animations">
            <Toggle value={s.animationsEnabled} onChange={s.setAnimationsEnabled}/>
          </SettingRow>

          <SettingRow label="Glow">
            <SmallSelect value={s.glowLevel} options={[{id:'none',name:'None'},{id:'subtle',name:'Subtle'},{id:'intense',name:'Intense'}]} onChange={v => s.setGlowLevel(v as any)}/>
          </SettingRow>
        </Section>

        {/* ─── Editor ─── */}
        <Section title="Editor" icon={Code2}>
          <SettingRow label="Font Size">
            <NumberInput value={s.fontSize} min={10} max={24} onChange={s.setFontSize}/>
          </SettingRow>
          <SettingRow label="Tab Size">
            <NumberInput value={s.tabSize} min={1} max={8} onChange={s.setTabSize}/>
          </SettingRow>
          <SettingRow label="Word Wrap">
            <Toggle value={s.wordWrap} onChange={s.setWordWrap}/>
          </SettingRow>
          <SettingRow label="Minimap">
            <Toggle value={s.minimap} onChange={s.setMinimap}/>
          </SettingRow>
          <SettingRow label="Breadcrumbs">
            <Toggle value={s.breadcrumbs} onChange={s.setBreadcrumbs}/>
          </SettingRow>
          <SettingRow label="Line Height">
            <NumberInput value={s.lineHeight} min={1.0} max={2.5} step={0.1} onChange={s.setLineHeight}/>
          </SettingRow>
        </Section>

        {/* ─── Typography ─── */}
        <Section title="Typography" icon={Type} defaultOpen={false}>
          <SettingRow label="Font">
            <SmallSelect value={s.fontFamily} options={FONT_OPTIONS.map(f => ({ id: f.id, name: f.name }))} onChange={s.setFontFamily}/>
          </SettingRow>
        </Section>

        {/* ─── Layout ─── */}
        <Section title="Layout" icon={Monitor} defaultOpen={false}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {Object.entries(LAYOUT_PRESETS).map(([key, preset]) => (
              <button key={key} onClick={() => s.setLayoutPreset(key)} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                background: s.layoutPreset === key ? 'var(--accent-muted)' : 'var(--bg-tertiary)',
                border: s.layoutPreset === key ? '1px solid var(--accent)' : '1px solid transparent',
                color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: 11,
              }}>
                {s.layoutPreset === key && <Check size={12} style={{ color: 'var(--accent)' }}/>}
                <div>
                  <div style={{ fontWeight: 500 }}>{preset.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{preset.description}</div>
                </div>
              </button>
            ))}
          </div>
        </Section>

        {/* ─── Engine ─── */}
        <Section title="Content Recommendation AI Engine" icon={Globe} defaultOpen={false}>
          <SettingRow label="Mode" description="Content Recommendation AI operates in 100% Client-Side Serverless Desktop Mode.">
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>Client Serverless Active</span>
          </SettingRow>
        </Section>

        {/* ─── Storage & Save Directory ─── */}
        <Section title="Storage & Save Directory" icon={FolderOpen} defaultOpen={true}>
          <SettingRow
            label="Save & Export Path"
            description="Directory path where exported JSON recommendation files and persistent history files are saved."
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', maxWidth: 280 }}>
              <input
                type="text"
                value={s.savePath || ''}
                onChange={e => s.setSavePath(e.target.value)}
                placeholder="Default System Path"
                style={{
                  flex: 1, padding: '5px 8px', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)',
                  color: 'var(--text-primary)', outline: 'none', fontFamily: 'monospace', fontSize: 11
                }}
              />
              <button
                onClick={async () => {
                  try {
                    const eApi = (window as any).electronAPI
                    if (eApi?.dialog?.openFolder) {
                      const selected = await eApi.dialog.openFolder()
                      if (selected) {
                        s.setSavePath(selected)
                        showToast(`Save path set to: ${selected}`, 'success')
                      }
                    } else {
                      showToast('Directory picker is available in Desktop build', 'info')
                    }
                  } catch (e) {
                    console.warn('Folder selection failed', e)
                  }
                }}
                style={{
                  padding: '5px 10px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-primary)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0
                }}
                title="Browse and select save directory"
              >
                <FolderOpen size={13} color="var(--accent)" /> Browse
              </button>
              {s.savePath && (
                <button
                  onClick={() => { s.setSavePath(''); showToast('Reset to default save path', 'info') }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 2 }}
                  title="Reset to default path"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </SettingRow>
        </Section>

        {/* ─── System & AI ─── */}
        <Section title="System & AI" icon={Sliders} defaultOpen={false}>
          <SettingRow 
            label="Explorer Depth"
            description="Controls the recursive folder scanning depth limit of the file explorer tree. Higher values display deeper subfolders but increase startup loading times."
          >
            <NumberInput value={s.explorerDepthLimit ?? 5} min={1} max={50} onChange={s.setExplorerDepthLimit}/>
          </SettingRow>
          <SettingRow 
            label="Agent Tool Limit"
            description="The maximum number of tools (file reads/writes/searches) a single agent worker is allowed to run per request step. Prevents single workers from spending excessive LLM tokens."
          >
            <NumberInput value={s.agentToolCallLimit ?? 30} min={5} max={200} onChange={s.setAgentToolCallLimit}/>
          </SettingRow>
          <SettingRow 
            label="Recursion Limit"
            description="The maximum LangGraph transition steps allowed for orchestrating supervisor-worker runs. Aborts runs that bounce repeatedly between supervisor and workers."
          >
            <NumberInput value={s.recursionLimit ?? 500} min={10} max={2000} onChange={s.setRecursionLimit}/>
          </SettingRow>
          <SettingRow 
            label="Hard Tool Limit"
            description="An absolute ceiling of total tool calls allowed across all agent workers and steps in a single chat session. Acts as a safety fuse against infinite retry loops."
          >
            <NumberInput value={s.maxToolCallHard ?? 200} min={10} max={1000} onChange={s.setMaxToolCallHard}/>
          </SettingRow>
          <SettingRow 
            label="Human-in-the-Loop Approval"
            description="Require manual human confirmation before executing potentially destructive actions (e.g., file edits, scaffolding, or terminal commands)."
          >
            <input 
              type="checkbox" 
              checked={s.requireApproval} 
              onChange={e => s.setRequireApproval(e.target.checked)} 
              style={{
                width: 16, height: 16, cursor: 'pointer',
                accentColor: 'var(--accent)'
              }}
            />
          </SettingRow>
          <SettingRow
            label="Ollama Base URL"
            description="Base URL endpoint for Ollama via the LLM Proxy (default: http://localhost:2002/ollama)."
          >
            <input
              type="text"
              value={s.ollamaBaseUrl || 'http://localhost:2002/ollama'}
              onChange={e => s.setOllamaBaseUrl(e.target.value)}
              placeholder="http://localhost:2002/ollama"
              style={{
                width: 170, padding: '5px 8px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)',
                color: 'var(--text-primary)', outline: 'none', fontFamily: 'monospace', fontSize: 11
              }}
            />
          </SettingRow>

          <SettingRow
            label="OpenRouter Base URL"
            description="Base URL endpoint for OpenRouter via the LLM Proxy (default: http://localhost:2002/openrouter/api/v1)."
          >
            <input
              type="text"
              value={s.openrouterBaseUrl || 'http://localhost:2002/openrouter/api/v1'}
              onChange={e => s.setOpenrouterBaseUrl(e.target.value)}
              placeholder="http://localhost:2002/openrouter/api/v1"
              style={{
                width: 170, padding: '5px 8px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)',
                color: 'var(--text-primary)', outline: 'none', fontFamily: 'monospace', fontSize: 11
              }}
            />
          </SettingRow>

          <SettingRow
            label="Mistral Base URL"
            description="Base URL endpoint for Mistral AI via the LLM Proxy (default: http://localhost:2002/mistral/v1)."
          >
            <input
              type="text"
              value={s.mistralBaseUrl || 'http://localhost:2002/mistral/v1'}
              onChange={e => s.setMistralBaseUrl(e.target.value)}
              placeholder="http://localhost:2002/mistral/v1"
              style={{
                width: 170, padding: '5px 8px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)', backgroundColor: 'var(--bg-input)',
                color: 'var(--text-primary)', outline: 'none', fontFamily: 'monospace', fontSize: 11
              }}
            />
          </SettingRow>
        </Section>

        {/* ─── Effects ─── */}
        <Section title="Effects" icon={Sliders} defaultOpen={false}>
          <SettingRow label="Glass Opacity">
            <input type="range" min={0} max={1} step={0.1} value={s.glassOpacity} onChange={e => s.setGlassOpacity(Number(e.target.value))} style={{ width: 80 }}/>
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)', width: 24 }}>{s.glassOpacity}</span>
          </SettingRow>
          <SettingRow label="Glass Blur">
            <NumberInput value={s.glassBlur} min={0} max={32} onChange={s.setGlassBlur}/>
          </SettingRow>
          <SettingRow label="Border Radius">
            <NumberInput value={s.borderRadius} min={0} max={24} onChange={s.setBorderRadius}/>
          </SettingRow>
        </Section>

        {/* ─── Reset ─── */}
        <div style={{ padding: 14 }}>
          <button onClick={() => { s.resetTheme(); showToast('Settings reset to defaults', 'info') }} style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            padding: '8px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--error)',
            background: 'var(--error-muted)', color: 'var(--error)', fontSize: 12, fontWeight: 500, cursor: 'pointer',
          }}>
            <RotateCcw size={12}/> Reset All Settings
          </button>
        </div>
      </div>
    </>
  )
}
