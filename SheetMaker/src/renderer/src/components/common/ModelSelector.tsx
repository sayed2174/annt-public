/**
 * 🤖 Reusable ModelSelector Component
 * Styled after AIChatPanel.tsx Model Dropdown Selector
 * Connects to useAIStore for available models and ModelManagerModal.
 */

import React, { useState, useMemo } from 'react'
import { ChevronDown, Check, Settings, Sparkles, Cpu } from 'lucide-react'
import { useAIStore } from '../../stores/aiStore'
import { ModelManagerModal } from '../../features/ai-chat/ModelManagerModal'

interface ModelSelectorProps {
  compact?: boolean
  style?: React.CSSProperties
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({ compact = false, style }) => {
  const { model, setModel, availableModels } = useAIStore()
  const [showMenu, setShowMenu] = useState(false)
  const [showManagerModal, setShowManagerModal] = useState(false)

  const activeModels = useMemo(() => {
    return availableModels.filter(m => m.is_active !== false)
  }, [availableModels])

  const selectedModelObj = useMemo(() => {
    return availableModels.find(m => m.id === model) || { name: model, provider: 'AI', max_tokens: 128000 }
  }, [availableModels, model])

  // Format short display label
  const displayLabel = useMemo(() => {
    if (selectedModelObj.name) {
      return selectedModelObj.name.length > 20 ? selectedModelObj.name.slice(0, 18) + '...' : selectedModelObj.name
    }
    return model.split('-').slice(0, 2).join('-')
  }, [selectedModelObj, model])

  return (
    <>
      {showManagerModal && <ModelManagerModal onClose={() => setShowManagerModal(false)} />}

      <div style={{ position: 'relative', display: 'inline-block', ...style }}>
        {/* Trigger Button */}
        <button
          onClick={() => setShowMenu(!showMenu)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: compact ? '4px 8px' : '5px 12px',
            borderRadius: 'var(--radius-md)', background: showMenu ? 'var(--accent-muted)' : 'var(--bg-elevated)',
            border: `1px solid ${showMenu ? 'var(--accent)' : 'var(--border)'}`,
            fontSize: 11, fontWeight: 600, color: showMenu ? 'var(--accent)' : 'var(--text-primary)',
            cursor: 'pointer', transition: 'all 0.2s ease', whiteSpace: 'nowrap'
          }}
          title={`Active Model: ${selectedModelObj.name || model} (${selectedModelObj.provider || 'AI'})`}
        >
          <Cpu size={12} color="var(--accent)" />
          <span>{displayLabel}</span>
          <ChevronDown size={10} style={{ opacity: 0.6, transform: showMenu ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </button>

        {/* Dropdown Overlay */}
        {showMenu && (
          <>
            <div
              onClick={() => setShowMenu(false)}
              style={{ position: 'fixed', inset: 0, zIndex: 998 }}
            />
            <div
              style={{
                position: 'absolute', top: '100%', right: 0, marginTop: 6, zIndex: 999,
                background: 'var(--bg-secondary)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-xl)',
                width: 260, maxHeight: 320, overflowY: 'auto', padding: 4
              }}
            >
              <div style={{ padding: '6px 10px', fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, borderBottom: '1px solid var(--border-subtle)' }}>
                Select AI Model
              </div>

              {activeModels.map(m => {
                const isActive = model === m.id
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      setModel(m.id)
                      setShowMenu(false)
                    }}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '8px 10px', border: 'none', cursor: 'pointer', textAlign: 'left',
                      background: isActive ? 'var(--accent-muted)' : 'transparent',
                      borderRadius: 'var(--radius-sm)', transition: 'background 0.15s', margin: '2px 0'
                    }}
                    onMouseEnter={e => !isActive && (e.currentTarget.style.background = 'var(--hover)')}
                    onMouseLeave={e => !isActive && (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: isActive ? 'var(--accent)' : 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.name || m.id}
                      </div>
                      <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>
                        {m.provider || 'AI'} · {m.max_tokens ? `${Math.round(m.max_tokens / 1000)}K context` : '128K context'}
                      </div>
                    </div>
                    {isActive && <Check size={14} color="var(--accent)" style={{ flexShrink: 0 }} />}
                  </button>
                )
              })}

              <div style={{ height: 1, background: 'var(--border-subtle)', margin: '4px 0' }} />

              <button
                onClick={() => {
                  setShowManagerModal(true)
                  setShowMenu(false)
                }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '8px 10px',
                  border: 'none', cursor: 'pointer', background: 'transparent', color: 'var(--text-primary)',
                  fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-sm)'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <Settings size={13} color="var(--text-secondary)" />
                <span>⚙️ Manage Models & API Keys...</span>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

export default ModelSelector
