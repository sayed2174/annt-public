/**
 * 🕌 Chat Session Manager
 * Left-panel session list: new session, rename, delete, load from workspace JSON.
 * Saves/loads .awms/islamic-ai/<id>.json in the open workspace.
 */

import { useState, useEffect, useCallback } from 'react'
import { Plus, Trash2, FileJson, Edit3, Check, X, FolderOpen, RefreshCw } from 'lucide-react'
import { useIslamicAIStore, saveSessionToWorkspace, loadSessionFromWorkspace,
         listWorkspaceSessions, deleteSessionFromWorkspace, type ChatSession } from './islamicAIStore'
import { showToast } from '../../utils/toast'

async function getWorkspacePath(): Promise<string | null> {
  try {
    const { useFileStore } = await import('../../stores/fileStore')
    return useFileStore.getState().workspacePath
  } catch { return null }
}

export function ChatSessionManager() {
  const {
    sessions, activeSessionId, chatHistory, topicCategory, madhab,
    createSession, switchSession, deleteSession, setSessionTitle, updateSession,
  } = useIslamicAIStore()

  const [wsSessions, setWsSessions]   = useState<ChatSession[]>([])
  const [wsLoading, setWsLoading]     = useState(false)
  const [renamingId, setRenamingId]   = useState<string | null>(null)
  const [renameVal, setRenameVal]     = useState('')

  // ── Save current session to workspace ─────────────────────────────────────
  const handleSaveToWorkspace = useCallback(async () => {
    const wp = await getWorkspacePath()
    if (!wp) { showToast('Open a workspace folder first', 'warning'); return }

    let sess = sessions.find(s => s.id === activeSessionId)
    if (!sess) {
      sess = createSession()
    }
    const filePath = await saveSessionToWorkspace(wp, sess, chatHistory)
    if (filePath) {
      updateSession(sess.id, { filePath })
      showToast(`Session saved → ${filePath.split(/[\\/]/).pop()}`, 'success')
    } else {
      showToast('Failed to save session — check workspace permissions', 'error')
    }
  }, [sessions, activeSessionId, chatHistory, createSession, updateSession])

  // ── Load sessions list from workspace ─────────────────────────────────────
  const loadWsSessions = useCallback(async () => {
    const wp = await getWorkspacePath()
    if (!wp) return
    setWsLoading(true)
    const list = await listWorkspaceSessions(wp)
    if (list) setWsSessions(list)
    setWsLoading(false)
  }, [])

  useEffect(() => { loadWsSessions() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load a session from workspace into store ───────────────────────────────
  const handleLoadWsSession = async (sess: ChatSession) => {
    const wp = await getWorkspacePath()
    if (!wp) return
    const loaded = await loadSessionFromWorkspace(wp, sess.id)
    if (!loaded) { showToast('Could not load session file', 'error'); return }

    // Merge into store sessions if not already there
    const exists = sessions.find(s => s.id === sess.id)
    if (!exists) {
      useIslamicAIStore.setState(s => ({
        sessions: [{ ...loaded.session }, ...s.sessions],
      }))
    }
    switchSession(loaded.session.id, loaded.messages)
    showToast(`Session loaded: ${loaded.session.title}`, 'success')
  }

  // ── Delete a workspace session file ───────────────────────────────────────
  const handleDeleteWsSession = async (sess: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`Delete "${sess.title}" from workspace?`)) return
    const wp = await getWorkspacePath()
    if (wp) await deleteSessionFromWorkspace(wp, sess.id)
    setWsSessions(prev => prev.filter(s => s.id !== sess.id))
    showToast('Session deleted', 'info')
  }

  // ── New in-memory session ─────────────────────────────────────────────────
  const handleNewSession = () => {
    createSession()
    showToast('New session started', 'success')
  }

  // ── Rename ────────────────────────────────────────────────────────────────
  const startRename = (sess: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation()
    setRenamingId(sess.id)
    setRenameVal(sess.title)
  }
  const commitRename = (id: string) => {
    if (renameVal.trim()) setSessionTitle(id, renameVal.trim())
    setRenamingId(null)
  }

  // ── Load workspace session on click ───────────────────────────────────────
  const handleSwitchMemSession = async (sess: ChatSession) => {
    if (sess.id === activeSessionId) return
    if (sess.filePath) {
      // Try loading from file (has full messages)
      const wp = await getWorkspacePath()
      if (wp) {
        const loaded = await loadSessionFromWorkspace(wp, sess.id)
        if (loaded) { switchSession(loaded.session.id, loaded.messages); return }
      }
    }
    switchSession(sess.id, [])
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, color: 'var(--text-tertiary)' }}>
          Sessions
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button onClick={loadWsSessions} disabled={wsLoading} title="Refresh from workspace" style={iconBtnStyle}>
            <RefreshCw size={12} style={wsLoading ? { animation: 'spin 1s linear infinite' } : {}} />
          </button>
          <button onClick={handleSaveToWorkspace} title="Save current session to workspace" style={iconBtnStyle}>
            <FileJson size={12} />
          </button>
          <button onClick={handleNewSession} title="New session" style={{ ...iconBtnStyle, color: 'var(--islamic-green)' }}>
            <Plus size={12} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>

        {/* In-memory sessions */}
        {sessions.length > 0 && (
          <div style={{ padding: '6px 0' }}>
            <div style={{ padding: '4px 12px 2px', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--text-tertiary)' }}>
              Active
            </div>
            {sessions.map(sess => {
              const isActive = sess.id === activeSessionId
              return (
                <div
                  key={sess.id}
                  onClick={() => handleSwitchMemSession(sess)}
                  className={`topic-nav__item ${isActive ? 'topic-nav__item--active' : ''}`}
                  style={{ paddingRight: 6 }}
                >
                  {renamingId === sess.id ? (
                    <input
                      value={renameVal}
                      onChange={e => setRenameVal(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitRename(sess.id); if (e.key === 'Escape') setRenamingId(null) }}
                      autoFocus
                      onClick={e => e.stopPropagation()}
                      style={{ flex: 1, fontSize: 11, background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '2px 6px', color: 'var(--text-primary)', fontFamily: 'inherit' }}
                    />
                  ) : (
                    <span style={{ flex: 1, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {sess.title}
                    </span>
                  )}
                  <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                    {renamingId === sess.id ? (
                      <>
                        <button onClick={e => { e.stopPropagation(); commitRename(sess.id) }} style={iconBtnStyle}><Check size={10} /></button>
                        <button onClick={e => { e.stopPropagation(); setRenamingId(null) }} style={iconBtnStyle}><X size={10} /></button>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: 9, color: 'var(--text-tertiary)', paddingRight: 2 }}>{sess.messageCount}</span>
                        <button onClick={e => startRename(sess, e)} title="Rename" style={iconBtnStyle}><Edit3 size={10} /></button>
                        <button onClick={e => { e.stopPropagation(); deleteSession(sess.id) }} title="Remove" style={{ ...iconBtnStyle, color: 'var(--error)' }}><Trash2 size={10} /></button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Workspace saved sessions */}
        {wsSessions.length > 0 && (
          <div style={{ padding: '6px 0', borderTop: '1px solid var(--border)' }}>
            <div style={{ padding: '4px 12px 2px', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <FolderOpen size={10} /> Workspace Files
            </div>
            {wsSessions.map(sess => (
              <div
                key={sess.id}
                onClick={() => handleLoadWsSession(sess)}
                className="topic-nav__item"
                style={{ paddingRight: 6 }}
              >
                <span style={{ flex: 1, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {sess.title}
                </span>
                <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                  <span style={{ fontSize: 9, color: 'var(--text-tertiary)', paddingRight: 2 }}>{sess.messageCount}</span>
                  <button onClick={e => handleDeleteWsSession(sess, e)} title="Delete file" style={{ ...iconBtnStyle, color: 'var(--error)' }}><Trash2 size={10} /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {sessions.length === 0 && wsSessions.length === 0 && (
          <div style={{ padding: 16, textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)' }}>
            <div style={{ marginBottom: 8, opacity: 0.5 }}>💬</div>
            No sessions yet.<br />Click + to start one.
          </div>
        )}
      </div>
    </div>
  )
}

const iconBtnStyle: React.CSSProperties = {
  background: 'none', border: 'none', cursor: 'pointer',
  color: 'var(--text-tertiary)', padding: 3,
  display: 'flex', alignItems: 'center', borderRadius: 3,
  transition: 'color 0.1s',
}
