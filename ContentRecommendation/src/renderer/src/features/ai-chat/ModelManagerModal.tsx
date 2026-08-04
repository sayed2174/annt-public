import React, { useState } from 'react'
import { useAIStore } from '../../stores/aiStore'
import { type ModelInfo } from '../../stores/aiStore'

interface ModelManagerModalProps {
  onClose: () => void
}

export function ModelManagerModal({ onClose }: ModelManagerModalProps) {
  const { availableModels, addModel, updateModel, deleteModel, resetModels } = useAIStore()
  
  const [isEditing, setIsEditing] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  
  const [formData, setFormData] = useState<Partial<ModelInfo>>({
    id: '',
    name: '',
    provider: 'Ollama',
    description: '',
    max_tokens: 128000,
    is_active: true
  })

  const handleEdit = (model: ModelInfo) => {
    setFormData({ ...model })
    setEditingId(model.id)
    setIsEditing(true)
  }

  const handleAddNew = () => {
    setFormData({
      id: '',
      name: '',
      provider: 'Ollama',
      description: '',
      max_tokens: 128000,
      is_active: true
    })
    setEditingId(null)
    setIsEditing(true)
  }

  const handleSave = () => {
    if (!formData.id || !formData.name) {
      alert("ID and Name are required.")
      return
    }

    if (editingId) {
      // If ID changed during edit, we should ideally handle it, but for simplicity we assume ID is immutable or we delete the old and add the new.
      // Since updateModel maps by ID, if they changed the ID field we might need to recreate it. 
      // To keep it safe, let's just use updateModel using the ORIGINAL editingId, and if they changed formData.id, we just replace it.
      if (editingId !== formData.id) {
        deleteModel(editingId)
        addModel(formData as ModelInfo)
      } else {
        updateModel(editingId, formData)
      }
    } else {
      addModel(formData as ModelInfo)
    }
    setIsEditing(false)
  }

  const providers = ["Ollama", "Google", "Anthropic", "Groq", "Mistral", "OpenAI"]

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Manage Models</h2>
          <button onClick={onClose} style={styles.closeBtn}>×</button>
        </div>

        <div style={styles.content}>
          {isEditing ? (
            <div style={styles.form}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Model ID (e.g., gpt-4o, llama3)</label>
                <input 
                  style={styles.input} 
                  value={formData.id} 
                  onChange={e => setFormData({ ...formData, id: e.target.value })} 
                  placeholder="Model ID used by the API/Ollama"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Display Name</label>
                <input 
                  style={styles.input} 
                  value={formData.name} 
                  onChange={e => setFormData({ ...formData, name: e.target.value })} 
                  placeholder="e.g., Llama 3 Local"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Provider</label>
                <select 
                  style={styles.input} 
                  value={formData.provider} 
                  onChange={e => setFormData({ ...formData, provider: e.target.value })}
                >
                  {providers.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Description</label>
                <input 
                  style={styles.input} 
                  value={formData.description} 
                  onChange={e => setFormData({ ...formData, description: e.target.value })} 
                  placeholder="Brief description"
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Max Tokens</label>
                <input 
                  type="number"
                  style={styles.input} 
                  value={formData.max_tokens} 
                  onChange={e => setFormData({ ...formData, max_tokens: parseInt(e.target.value) || 8192 })} 
                />
              </div>

              <div style={styles.formActions}>
                <button onClick={() => setIsEditing(false)} style={styles.btnSecondary}>Cancel</button>
                <button onClick={handleSave} style={styles.btnPrimary}>Save Model</button>
              </div>
            </div>
          ) : (
            <>
              <div style={styles.list}>
                {availableModels.map(model => (
                  <div key={model.id} style={styles.listItem}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: '13px' }}>{model.name} <span style={styles.badge}>{model.provider}</span></div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary, #888)' }}>{model.id} • {model.max_tokens} tokens</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => handleEdit(model)} style={styles.iconBtn}>✏️</button>
                      <button onClick={() => deleteModel(model.id)} style={{ ...styles.iconBtn, color: '#ff4444' }}>🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
              <div style={styles.footerActions}>
                <button onClick={resetModels} style={styles.btnDanger}>Reset to Defaults</button>
                <button onClick={handleAddNew} style={styles.btnPrimary}>+ Add Custom Model</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    backdropFilter: 'blur(4px)'
  },
  modal: {
    background: 'var(--bg-elevated)',
    borderRadius: 'var(--radius-lg)',
    width: '500px',
    maxHeight: '80vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: 'var(--shadow-lg)',
    border: '1px solid var(--border)',
    color: 'var(--text-primary)',
    fontFamily: 'inherit'
  },
  header: {
    padding: '16px 20px',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  closeBtn: {
    background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: '24px', cursor: 'pointer',
    lineHeight: 1, padding: 0
  },
  content: {
    padding: '20px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '400px',
    overflowY: 'auto',
    paddingRight: '8px'
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px',
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    justifyContent: 'space-between'
  },
  badge: {
    fontSize: '10px',
    padding: '2px 6px',
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
    marginLeft: '6px',
    verticalAlign: 'middle'
  },
  iconBtn: {
    background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: 'var(--text-secondary)'
  },
  footerActions: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '16px'
  },
  btnPrimary: {
    background: 'var(--accent)',
    color: '#fff',
    border: 'none',
    padding: '8px 16px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontWeight: 500,
    fontSize: '13px'
  },
  btnSecondary: {
    background: 'transparent',
    color: 'var(--text-primary)',
    border: '1px solid var(--border)',
    padding: '8px 16px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontWeight: 500,
    fontSize: '13px'
  },
  btnDanger: {
    background: 'transparent',
    color: 'var(--error)',
    border: '1px solid var(--border)',
    padding: '8px 16px',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    fontSize: '13px'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  label: {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    fontWeight: 500
  },
  input: {
    background: 'var(--bg-input)',
    border: '1px solid var(--border)',
    color: 'var(--text-primary)',
    padding: '8px 12px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '13px',
    outline: 'none',
    fontFamily: 'inherit'
  },
  formActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '16px'
  }
}
