/**
 * 🤖 AI Chat Panel — Premium multi-agent chat with session + flavor controls
 * Ported from frontend Panel.jsx AIChatTab
 */

import React, { useState, useRef, useEffect, KeyboardEvent, useMemo } from 'react'
import {
  Send, Bot, User, Sparkles, Loader2, StopCircle, Pause, Play, Copy, Check,
  Brain, Zap, ChevronDown, ChevronRight, Plus, Trash2, RefreshCw, FolderOpen,
  PanelBottom, PanelRight, Edit3, MoreHorizontal, RotateCcw, X, Mic, MicOff, Paperclip, ScanSearch, Cpu
} from 'lucide-react'
import MarkdownRenderer from '../../components/common/MarkdownRenderer'
import { useAIStore, type ChatMessage } from '../../stores/aiStore'
import { useFileStore } from '../../stores/fileStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useUIStore } from '../../stores/uiStore'
import { useAuthStore } from '../../stores/authStore'
import { useEditorContextStore } from '../../stores/editorContextStore'
import { ModelManagerModal } from './ModelManagerModal'
import { MultiAgentThoughtsViewer } from './MultiAgentThoughtsViewer'
import { showToast } from '../../utils/toast'
import models from '../../config/models.json'

const AGENTS = [
  { id: 'auto', label: '✨ Auto-Detect', color: 'var(--accent)' },
  { id: 'research_online', label: '🌐 Web Research', color: '#0EA5E9' },
  { id: 'code_generator', label: '🏗️ Generator', color: '#3B82F6' },
  { id: 'code_updater', label: '🔄 Updater', color: '#8B5CF6' },
  { id: 'code_fixer', label: '🐛 Fixer', color: '#EF4444' },
  { id: 'file_organizer', label: '📁 Organizer', color: '#10B981' },
  { id: 'refactoring_engine', label: '🔧 Refactor', color: '#F59E0B' },
  { id: 'auto_improvementer', label: '✨ Improve', color: '#6366F1' },
  { id: 'performance_metricer', label: '⚡ Perf', color: '#EAB308' },
  { id: 'security_auditor', label: '🔒 Security', color: '#DC2626' },
  { id: 'documentation_writer', label: '📝 Docs', color: '#06B6D4' },
  { id: 'test_generator', label: '🧪 Tests', color: '#EC4899' },
  { id: 'porting_engine', label: '🚀 Porting', color: '#84CC16' },
  { id: 'general_chat', label: '💬 General', color: '#64748B' },
]



/* ─── Main Component ──────────────────────── */
/* ─── Inline Dropdown ──── */
const Dropdown = ({ show, onClose, children, style }: any) => {
  if (!show) return null
  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 99 }} />
      <div style={{
        position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 100,
        background: 'var(--bg-secondary)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
        maxHeight: 280, overflowY: 'auto', minWidth: 200, ...style,
      }}>{children}</div>
    </>
  )
}

const DropItem = ({ active, onClick, children }: any) => (
  <button onClick={onClick} style={{
    width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px',
    border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
    background: active ? 'var(--accent-muted)' : 'transparent', color: 'var(--text-primary)', fontSize: 12,
  }}
    onMouseOver={e => { if (!active) e.currentTarget.style.background = 'var(--hover)' }}
    onMouseOut={e => { if (!active) e.currentTarget.style.background = 'transparent' }}
  >{children}</button>
)

export function AIChatPanel() {
  const {
    messages, isStreaming, isStreamPaused, sendMessage, cancelStream, pauseStream, resumeStream, agentThoughts,
    model, setModel, useMultiAgent, setUseMultiAgent,
    useQueryOptimizer, setUseQueryOptimizer, optimizerModel, setOptimizerModel, optimizePrompt, isOptimizingQuery,
    activeSessionId, currentAgent,
    sessions, fetchSessions, createSession, setActiveSession, isLoading,
    saveFileToWorkspace, deleteSession, renameSession, clearSessionHistory,
    bindWorkspaceToSession, scanCodebase, availableModels, pendingApproval, resolveApproval
  } = useAIStore()
  const { aiPanelPosition, toggleAIPanelPosition } = useUIStore()

  const [input, setInput] = useState('')
  const [showModelMenu, setShowModelMenu] = useState(false)
  const [showOptimizerMenu, setShowOptimizerMenu] = useState(false)
  const [showSessionMenu, setShowSessionMenu] = useState(false)
  const [showModelManager, setShowModelManager] = useState(false)
  const [newSessionName, setNewSessionName] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [sessionActionsId, setSessionActionsId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [showThoughts, setShowThoughts] = useState(true)
  const [fileUploads, setFileUploads] = useState<File[]>([])
  const [isServerlessState, setIsServerlessState] = useState(() => {
    try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true }
  })

  const toggleServerless = () => {
    const next = !isServerlessState
    if (next) {
      localStorage.setItem('AWMS_SERVERLESS_MODE', 'true')
      localStorage.setItem('WORD_AGENT_MODE', 'serverless')
      localStorage.setItem('PPT_AGENT_MODE', 'serverless')
      showToast('Serverless Mode Activated — Auth Bypassed & Client-Side AI Engine Active ⚡', 'success')
    } else {
      localStorage.setItem('AWMS_SERVERLESS_MODE', 'false')
      localStorage.setItem('WORD_AGENT_MODE', 'backend')
      localStorage.setItem('PPT_AGENT_MODE', 'backend')
      showToast('FastAPI Backend Mode Activated — Using FastAPI & PostgreSQL Database 🌐', 'info')
    }
    setIsServerlessState(next)
    try { useAuthStore.getState().validate() } catch {}
  }


  // Microphone State
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  const activeModels = useMemo(() => availableModels.filter(m => m.is_active !== false), [availableModels])
  const activeSession = sessions.find(s => s.id === activeSessionId)

  // Workspace awareness
  const workspacePath = useFileStore(s => s.workspacePath)
  const workspaceName = workspacePath ? workspacePath.split(/[\\/]/).pop() || 'Workspace' : null

  // Ensure last active session loads on startup (run ONCE)
  useEffect(() => {
    fetchSessions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages])


  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch (err) {
      console.error('Failed to copy', err)
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFileUploads(prev => [...prev, ...Array.from(e.target.files!)])
      showToast('Files attached to prompt', 'success')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const removeFile = (index: number) => {
    setFileUploads(prev => prev.filter((_, i) => i !== index))
  }

  const toggleRecording = async () => {
    if (isRecording) {
      // Stop recording
      mediaRecorderRef.current?.stop()
      setIsRecording(false)
      setIsTranscribing(true)
    } else {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
        mediaRecorderRef.current = mediaRecorder
        audioChunksRef.current = []

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) audioChunksRef.current.push(event.data)
        }

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
          const buffer = await audioBlob.arrayBuffer()

          try {
            // Send to backend via IPC for speech-to-text
            const transcript = await window.electronAPI.fs.transcribeAudio(new Uint8Array(buffer))
            if (transcript) {
              setInput(prev => prev ? `${prev} ${transcript}` : transcript)
              showToast('Audio transcribed', 'success')
            }
          } catch (error) {
            console.error('Transcription failed:', error)
            showToast('Transcription failed', 'error')
          } finally {
            setIsTranscribing(false)
            stream.getTracks().forEach(track => track.stop())
          }
        }

        mediaRecorder.start()
        setIsRecording(true)
      } catch (err) {
        console.error('Mic error:', err)
        showToast('Microphone access denied', 'error')
      }
    }
  }

  const handleCreateSession = async () => {
    if (!newSessionName.trim()) return
    setCreatingSession(true)
    try {
      const session = await createSession(newSessionName)
      if (session) {
        setActiveSession(session.id)
        setNewSessionName('')
        setShowSessionMenu(false)
        if (workspacePath) await bindWorkspaceToSession(session.id, workspacePath)
      }
    } catch (err) {
      showToast('Failed to create session', 'error')
    } finally {
      setCreatingSession(false)
    }
  }

  const getFileTreeSummary = (nodes: any[], depth = 0): string => {
    if (depth > 2) return '' // Cap depth to avoid excessive context length
    return nodes.map(node => {
      const indent = '  '.repeat(depth)
      const icon = node.isDirectory ? '📁' : '📄'
      let line = `${indent}${icon} ${node.name}`
      if (node.isDirectory && node.children && depth < 2) {
        const sub = getFileTreeSummary(node.children, depth + 1)
        if (sub) line += '\n' + sub
      }
      return line
    }).join('\n')
  }

  const handleSend = async () => {
    if (!input.trim() && fileUploads.length === 0) return
    if (isStreaming) return

    let currentSessionId = activeSessionId
    if (!currentSessionId) {
      // Auto-create session if none active
      try {
        const session = await createSession(workspaceName ? `Chat: ${workspaceName}` : 'New Session')
        if (session) {
          currentSessionId = session.id
          setActiveSession(session.id)
          if (workspacePath) await bindWorkspaceToSession(session.id, workspacePath)
        }
      } catch (err) {
        showToast('Failed to auto-create session', 'error')
        return
      }
    }

    const { activeFileName, selectedText } = useEditorContextStore.getState()
    let finalInput = input

    // Append file contents if uploaded
    if (fileUploads.length > 0) {
      for (const file of fileUploads) {
        try {
          const text = await file.text()
          finalInput += `\n\n[File Attached: ${file.name}]\n\`\`\`\n${text}\n\`\`\``
        } catch (e) {
          console.error('Failed to read file attachment', e)
        }
      }
      setFileUploads([]) // clear after attach
    }

    // The backend now handles workspace context and system prompts natively.
    // We only append dynamic editor context (active file/selection) here.
    if (activeFileName || selectedText) {
      finalInput = `[Context] Active File: ${activeFileName || 'None'}\nSelected Text:\n${selectedText || 'None'}\n\n${finalInput}`
    }

    setInput('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    sendMessage(finalInput)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="ai-panel">
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}
      {/* ─── Header ─── */}
      <div className="ai-panel__header">
        <div className="ai-panel__title"><Sparkles size={14} /> AI Assistant</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Serverless / FastAPI Mode Toggler */}
          <button onClick={toggleServerless} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 'var(--radius-full)',
            border: `1px solid ${isServerlessState ? '#10b981' : 'var(--border)'}`,
            background: isServerlessState ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-tertiary)',
            color: isServerlessState ? '#10b981' : 'var(--text-tertiary)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.2s ease', letterSpacing: '0.02em',
          }} title={isServerlessState ? "Serverless Mode Active (Client-Side AI & Storage, Auth Bypassed)" : "FastAPI Backend Mode Active (FastAPI & PostgreSQL)"}>
            <Cpu size={10} style={{ color: isServerlessState ? '#10b981' : 'inherit' }} />
            {isServerlessState ? 'SERVERLESS' : 'FASTAPI'}
          </button>

          {/* Single / Multi-Agent Toggler */}
          <button onClick={() => setUseMultiAgent(!useMultiAgent)} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 'var(--radius-full)',
            border: `1px solid ${useMultiAgent ? 'var(--accent-muted)' : 'var(--border)'}`,
            background: useMultiAgent ? 'var(--accent-muted)' : 'var(--bg-tertiary)',
            color: useMultiAgent ? 'var(--accent)' : 'var(--text-tertiary)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.2s ease', letterSpacing: '0.02em',
          }}>
            <Zap size={10} style={{ color: useMultiAgent ? 'var(--accent)' : 'inherit' }} />
            {useMultiAgent ? 'MULTI-AGENT' : 'SINGLE'}
          </button>
          <button onClick={toggleAIPanelPosition} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 24, height: 24, borderRadius: 'var(--radius-sm)', border: 'none',
            background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer',
            transition: 'all 0.2s ease',
          }} onMouseOver={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseOut={e => e.currentTarget.style.color = 'var(--text-tertiary)'} title={`Dock to ${aiPanelPosition === 'right' ? 'Bottom' : 'Right'}`}>
            {aiPanelPosition === 'right' ? <PanelBottom size={14} /> : <PanelRight size={14} />}
          </button>
        </div>
      </div>

      {/* ─── Toolbar: Session / Flavor / Model ─── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
        borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, flexWrap: 'wrap',
        background: 'var(--bg-tertiary)'
      }}>
        {/* Session Selector */}
        <div style={{ position: 'relative' }}>
          <button onClick={() => { setShowSessionMenu(!showSessionMenu); setShowModelMenu(false); setShowOptimizerMenu(false) }} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 'var(--radius-sm)',
            background: showSessionMenu ? 'var(--accent-muted)' : 'var(--bg-elevated)',
            border: `1px solid ${showSessionMenu ? 'var(--accent-muted)' : 'var(--border)'}`,
            fontSize: 10, fontWeight: 500, color: showSessionMenu ? 'var(--text-primary)' : 'var(--text-secondary)', cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}>
            <FolderOpen size={10} style={{ color: showSessionMenu ? 'var(--accent)' : 'inherit' }} />
            {activeSession ? (activeSession.name || activeSession.title || 'Unnamed').slice(0, 16) : 'No Session'}
            <ChevronDown size={8} style={{ opacity: 0.6 }} />
          </button>
          <Dropdown show={showSessionMenu} onClose={() => { setShowSessionMenu(false); setRenamingId(null); setSessionActionsId(null) }} style={{ width: 280 }}>
            {/* Create new */}
            <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                <input value={newSessionName} onChange={e => setNewSessionName(e.target.value)} placeholder="New session..."
                  onKeyDown={e => e.key === 'Enter' && handleCreateSession()}
                  style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '5px 8px', fontSize: 11, color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit', transition: 'border-color 0.2s' }} />
                <button onClick={handleCreateSession} disabled={creatingSession || !newSessionName.trim()} style={{
                  padding: '5px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)', color: 'white', fontSize: 10, cursor: 'pointer', border: 'none', opacity: creatingSession ? 0.5 : 1, transition: 'transform 0.1s'
                }}><Plus size={10} /></button>
              </div>
            </div>
            {sessions.length === 0 && <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 11 }}>No sessions yet</div>}
            {sessions.map(s => (
              <div key={s.id} style={{
                display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px',
                background: s.id === activeSessionId ? 'var(--accent-muted)' : 'transparent',
                cursor: 'pointer', borderBottom: '1px solid var(--border-subtle)',
                transition: 'background 0.15s',
              }}
                onMouseOver={e => { if (s.id !== activeSessionId) e.currentTarget.style.background = 'var(--bg-hover)' }}
                onMouseOut={e => { if (s.id !== activeSessionId) e.currentTarget.style.background = 'transparent' }}
              >
                {renamingId === s.id ? (
                  /* Inline rename */
                  <div style={{ flex: 1, display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                    <input autoFocus value={renameValue} onChange={e => setRenameValue(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && renameValue.trim()) { renameSession(s.id, renameValue.trim()); setRenamingId(null) }
                        if (e.key === 'Escape') setRenamingId(null)
                      }}
                      onBlur={() => {
                        const newName = renameValue.trim();
                        const oldName = s.name || s.title;
                        if (newName && newName !== oldName) {
                          renameSession(s.id, newName);
                        }
                        setRenamingId(null)
                      }}
                      style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)', padding: '3px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit' }}
                    />
                  </div>
                ) : (
                  /* Normal session row */
                  <>
                    <div onClick={() => { setActiveSession(s.id); setShowSessionMenu(false); setSessionActionsId(null) }} style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden', minWidth: 0 }}>
                      <FolderOpen size={12} style={{ flexShrink: 0, color: s.id === activeSessionId ? 'var(--accent)' : 'var(--text-tertiary)', filter: s.id === activeSessionId ? 'drop-shadow(0 0 4px rgba(124,92,252,0.4))' : 'none' }} />
                      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                        <div style={{ fontSize: 11, fontWeight: s.id === activeSessionId ? 600 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: s.id === activeSessionId ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                          {s.name || s.title || 'Unnamed'}
                        </div>
                        <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>{s.created_at ? new Date(s.created_at).toLocaleDateString() : 'Session'}</div>
                      </div>
                    </div>
                    {/* Actions button */}
                    <button
                      onClick={e => { e.stopPropagation(); setSessionActionsId(sessionActionsId === s.id ? null : s.id) }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, borderRadius: 'var(--radius-sm)', flexShrink: 0, transition: 'all 0.15s' }}
                      onMouseOver={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-hover)' }}
                      onMouseOut={e => { e.currentTarget.style.color = 'var(--text-tertiary)'; e.currentTarget.style.background = 'none' }}
                    >
                      <MoreHorizontal size={14} />
                    </button>
                  </>
                )}

                {/* Inline actions popover */}
                {sessionActionsId === s.id && renamingId !== s.id && (
                  <div style={{
                    position: 'absolute', right: 8, marginTop: 0, zIndex: 110,
                    background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                    padding: 4, minWidth: 140
                  }}>
                    <button onClick={e => { e.stopPropagation(); setRenameValue(s.name || s.title || ''); setRenamingId(s.id); setSessionActionsId(null) }} style={sessionActionBtnStyle}>
                      <Edit3 size={12} /> Rename
                    </button>
                    <button onClick={e => { e.stopPropagation(); clearSessionHistory(s.id); setSessionActionsId(null) }} style={sessionActionBtnStyle}>
                      <RotateCcw size={12} /> Clear History
                    </button>
                    <div style={{ height: 1, background: 'var(--border-subtle)', margin: '4px 0' }} />
                    <button onClick={e => {
                      e.stopPropagation()
                      if (confirm(`Delete session "${s.name || s.title || 'Unnamed'}"?`)) {
                        deleteSession(s.id); setSessionActionsId(null)
                      }
                    }} style={{ ...sessionActionBtnStyle, color: 'var(--error)' }}>
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </Dropdown>
        </div>

        {/* Query Optimizer System Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            onClick={() => setUseQueryOptimizer(!useQueryOptimizer)}
            title={useQueryOptimizer ? "Query Optimizer is ENABLED (prompts are expanded into technical specs)" : "Enable Query Optimizer"}
            style={{
              display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 'var(--radius-sm)',
              background: useQueryOptimizer ? 'rgba(16,185,129,0.15)' : 'var(--bg-elevated)',
              border: `1px solid ${useQueryOptimizer ? '#10b981' : 'var(--border)'}`,
              fontSize: 10, fontWeight: 600, color: useQueryOptimizer ? '#34d399' : 'var(--text-secondary)', cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            <Zap size={11} style={{ color: useQueryOptimizer ? '#10b981' : 'var(--text-tertiary)' }} />
            {useQueryOptimizer ? '⚡ Optimizer ON' : '⚡ Optimizer OFF'}
          </button>

          {useQueryOptimizer && (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => { setShowOptimizerMenu(!showOptimizerMenu); setShowModelMenu(false); setShowSessionMenu(false) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  fontSize: 9, fontWeight: 500, color: 'var(--text-secondary)', cursor: 'pointer',
                }}
              >
                <span style={{ opacity: 0.6 }}>Opt Model:</span> {optimizerModel} <ChevronDown size={8} />
              </button>
              <Dropdown show={showOptimizerMenu} onClose={() => setShowOptimizerMenu(false)} style={{ width: 180 }}>
                {availableModels.map(m => (
                  <DropItem key={m.id} active={m.id === optimizerModel} onClick={() => { setOptimizerModel(m.id); setShowOptimizerMenu(false) }}>
                    {m.name || m.id}
                  </DropItem>
                ))}
              </Dropdown>
            </div>
          )}
        </div>

        {/* Model Selector */}
        <div style={{ position: 'relative', marginLeft: 'auto' }}>
          <button onClick={() => { setShowModelMenu(!showModelMenu); setShowOptimizerMenu(false); setShowSessionMenu(false) }} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 'var(--radius-sm)',
            background: showModelMenu ? 'var(--accent-muted)' : 'var(--bg-elevated)',
            border: `1px solid ${showModelMenu ? 'var(--accent-muted)' : 'var(--border)'}`,
            fontSize: 10, fontWeight: 500, color: showModelMenu ? 'var(--text-primary)' : 'var(--text-secondary)', cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}>
            {model.split('-').slice(0, 2).join('-')} <ChevronDown size={8} style={{ opacity: 0.6 }} />
          </button>
          <Dropdown show={showModelMenu} onClose={() => setShowModelMenu(false)} style={{ right: 0, left: 'auto', width: 260 }}>
            {activeModels.map(m => (
              <DropItem key={m.id} active={model === m.id} onClick={() => { setModel(m.id); setShowModelMenu(false) }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: model === m.id ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{m.name}</div>
                  <div style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2 }}>{m.provider} · {(m.max_tokens / 1000).toFixed(0)}K</div>
                </div>
              </DropItem>
            ))}
            <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
            <DropItem onClick={() => { setShowModelManager(true); setShowModelMenu(false) }}>
              <div style={{ flex: 1, fontSize: 11, fontWeight: 500, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                ⚙️ Manage Models...
              </div>
            </DropItem>
          </Dropdown>
        </div>

        {/* Scan Codebase */}
        <button onClick={() => scanCodebase()} disabled={!activeSessionId || isLoading} title="Scan Codebase" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border)', background: 'var(--bg-elevated)',
          color: 'var(--text-secondary)', cursor: 'pointer', flexShrink: 0,
          opacity: !activeSessionId || isLoading ? 0.4 : 1, transition: 'all 0.2s ease'
        }} onMouseOver={e => { if (activeSessionId && !isLoading) { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-hover)' } }}
          onMouseOut={e => { if (activeSessionId && !isLoading) { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.background = 'var(--bg-elevated)' } }}>
          {isLoading ? <Loader2 size={12} className="animate-spin" /> : <ScanSearch size={12} />}
        </button>
      </div>

      {/* ─── Agent Thoughts (Collapsible) ─── */}
      {(isLoading || agentThoughts.length > 0) && (
        <div style={{ borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, background: 'var(--bg-tertiary)', display: 'flex', flexDirection: 'column' }}>
          <button onClick={() => setShowThoughts(!showThoughts)} style={{
            display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '6px 14px',
            background: 'linear-gradient(90deg, var(--accent-muted), transparent)',
            border: 'none', cursor: 'pointer', fontSize: 10, color: 'var(--accent)', fontWeight: 600, fontFamily: 'inherit',
          }}>
            <ChevronRight size={10} style={{ transform: showThoughts ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }} />
            <Brain size={10} style={{ filter: 'drop-shadow(0 0 4px rgba(124,92,252,0.4))' }} />
            {currentAgent || 'Agentic Multi-Developer Workflow'}
            <span style={{ marginLeft: 'auto', color: 'var(--text-tertiary)', fontWeight: 500, background: 'var(--border-subtle)', padding: '2px 6px', borderRadius: '4px' }}>
              {agentThoughts.length} step{agentThoughts.length !== 1 ? 's' : ''}
            </span>
          </button>
          
          {showThoughts && (
            <MultiAgentThoughtsViewer thoughts={agentThoughts} isLoading={isLoading} />
          )}
        </div>
      )}

      {/* ─── Messages ─── */}
      <div className="ai-panel__messages">
        {isLoading && messages.length === 0 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12, color: 'var(--text-tertiary)' }}>
            <Loader2 size={18} className="animate-spin" style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 12, fontWeight: 500 }}>Initializing AI Session...</span>
          </div>
        )}

        {!isLoading && messages.length === 0 && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            height: '100%', padding: '32px 24px', textAlign: 'center', color: 'var(--text-tertiary)'
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: 'var(--accent-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, border: '1px solid var(--accent-muted)',
              boxShadow: '0 8px 32px var(--shadow-lg)'
            }}>
              <Bot style={{ width: 28, height: 28, color: 'var(--accent)', opacity: 0.8 }} />
            </div>
            <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>How can I help you code?</p>
            <p style={{ fontSize: 12, opacity: 0.8, lineHeight: 1.5, maxWidth: 280 }}>
              I'm your multi-agent AI assistant. I can write code, fix bugs, and refactor architecture.
            </p>
            {workspacePath ? (
              <div style={{
                marginTop: 20, padding: '8px 14px', borderRadius: 'var(--radius-md)',
                background: 'var(--accent-muted)', border: '1px solid var(--accent-muted)',
                display: 'inline-flex', alignItems: 'center', gap: 8
              }}>
                <FolderOpen size={13} style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>Workspace context active</span>
              </div>
            ) : (
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 20, background: 'var(--bg-elevated)', padding: '6px 12px', borderRadius: 6 }}>
                💡 Open a folder in Explorer for context
              </p>
            )}
          </div>
        )}

        {messages.map((msg: ChatMessage) => (
          <div key={msg.id} className={`ai-message ai-message--${msg.role} group`} style={{ position: 'relative' }}>
            <div className="ai-message__avatar">
              {msg.role === 'user' ? <User style={{ width: 14, height: 14 }} /> : <span style={{ fontSize: 11 }}>✨</span>}
            </div>
            <div className="ai-message__content">
              {msg.agentName && <div style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600, marginBottom: 3 }}>{msg.agentName}</div>}
              {msg.content ? (() => {
                const displayContent = msg.role === 'user'
                  ? msg.content
                    .replace(/^\[workspace:.*?\]\n?/, '')
                    .replace(/^\[SYSTEM:.*?\][\s\S]*?\n\n/, '')
                    .replace(/^\[Project Structure\][\s\S]*?\n\n/, '')
                    .replace(/^\[TOOL GUIDANCE\][\s\S]*?\n\n/, '')
                    .replace(/^\[INSTRUCTIONS\][\s\S]*?\n\n/, '')
                    .replace(/^\[Context\][\s\S]*?\n\n/, '')
                  : msg.content
                return msg.role !== 'user' ? (
                  <MarkdownRenderer content={displayContent} onSaveFile={(filename, code) => saveFileToWorkspace(filename, code)} />
                ) : <span style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.5 }}>{displayContent}</span>
              })() : (
                msg.isStreaming && <Loader2 className="animate-spin" style={{ width: 14, height: 14, color: 'var(--accent)' }} />
              )}
            </div>
            {/* Copy Button */}
            {msg.content && !msg.isStreaming && (
              <button
                onClick={() => handleCopy(msg.id, msg.content)}
                title="Copy"
                style={{
                  position: 'absolute', top: 4, right: 4, width: 22, height: 22,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
                  background: 'var(--bg-tertiary)', color: 'var(--text-tertiary)',
                  opacity: 0, transition: 'opacity 0.15s',
                }}
                className="ai-message__copy-btn"
              >
                {copiedId === msg.id ? <Check size={11} style={{ color: 'var(--success)' }} /> : <Copy size={11} />}
              </button>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* ─── Context Badge ─── */}
      <EditorContextBadge />

      {/* ─── Input ─── */}
      <div className="ai-panel__input-area">
        <input ref={fileInputRef} type="file" multiple hidden onChange={handleFileUpload} />

        {fileUploads.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {fileUploads.map((f, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px',
                background: 'var(--accent-muted)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-full)',
                fontSize: 10, color: 'var(--text-primary)',
              }}>
                <Paperclip size={10} style={{ color: 'var(--accent)' }} />
                <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <button onClick={() => removeFile(i)} style={{ color: 'var(--text-tertiary)', padding: 0, margin: 0, cursor: 'pointer' }}><X size={10} /></button>
              </div>
            ))}
          </div>
        )}

        <div className="ai-panel__input-wrapper">
          {/* File Upload */}
          <button onClick={() => fileInputRef.current?.click()} disabled={!activeSessionId} title="Upload Files" style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 28, height: 28, borderRadius: 'var(--radius-sm)', border: 'none',
            background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer', flexShrink: 0,
            opacity: !activeSessionId ? 0.4 : 1,
          }}
            onMouseOver={e => e.currentTarget.style.color = 'var(--text-primary)'}
            onMouseOut={e => e.currentTarget.style.color = 'var(--text-tertiary)'}
          >
            <Paperclip size={14} />
          </button>

          <textarea
            ref={textareaRef}
            className="ai-panel__input"
            placeholder={activeSessionId ? "Ask anything... (Enter to send)" : "Type to auto-create a session..."}
            value={input}
            onChange={e => {
              setInput(e.target.value)
              // Auto-resize
              const ta = e.target
              ta.style.height = 'auto'
              ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            style={{ overflow: input.includes('\n') || (textareaRef.current && textareaRef.current.scrollHeight > 36) ? 'auto' : 'hidden' }}
          />

          {/* Magic Query Optimizer Button */}
          <button
            onClick={async () => {
              if (!input.trim()) return
              const opt = await optimizePrompt(input)
              if (opt) setInput(opt)
            }}
            disabled={!input.trim() || isOptimizingQuery}
            title="Optimize prompt into detailed technical spec before sending"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '3px 7px', borderRadius: 'var(--radius-sm)', border: 'none',
              background: 'rgba(16,185,129,0.15)', color: '#34d399', cursor: input.trim() ? 'pointer' : 'not-allowed',
              flexShrink: 0, fontSize: 10, fontWeight: 600, gap: 3, opacity: !input.trim() ? 0.5 : 1
            }}
          >
            {isOptimizingQuery ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
            <span>{isOptimizingQuery ? 'Optimizing...' : 'Optimize'}</span>
          </button>

          {/* Mic Button */}
          <button
            onClick={toggleRecording}
            disabled={isTranscribing}
            title={isRecording ? 'Stop Recording' : isTranscribing ? 'Transcribing...' : 'Voice Input'}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 28, height: 28, borderRadius: 'var(--radius-sm)', border: 'none',
              background: isRecording ? 'var(--error)' : 'transparent',
              color: isRecording ? 'white' : isTranscribing ? 'var(--accent)' : 'var(--text-tertiary)',
              cursor: 'pointer', flexShrink: 0,
              animation: isRecording ? 'pulse 1.5s infinite' : 'none',
            }}
            onMouseOver={e => { if (!isRecording) e.currentTarget.style.color = 'var(--text-primary)' }}
            onMouseOut={e => { if (!isRecording) e.currentTarget.style.color = 'var(--text-tertiary)' }}
          >
            {isTranscribing ? <Loader2 size={14} className="animate-spin" /> : isRecording ? <MicOff size={14} /> : <Mic size={14} />}
          </button>

          {/* Send / Stream Controls */}
          {isStreaming ? (
            <div style={{ display: 'flex', gap: 4 }}>
              {isStreamPaused ? (
                <button className="ai-panel__send" onClick={resumeStream} title="Resume" style={{ background: 'var(--accent)' }}><Play /></button>
              ) : (
                <button className="ai-panel__send" onClick={pauseStream} title="Pause" style={{ background: 'var(--warning)' }}><Pause /></button>
              )}
              <button className="ai-panel__send" onClick={cancelStream} title="Stop" style={{ background: 'var(--error)' }}><StopCircle /></button>
            </div>
          ) : (
            <button className="ai-panel__send" onClick={handleSend} disabled={!input.trim() && fileUploads.length === 0}><Send /></button>
          )}
        </div>
      </div>

      {/* ── Human-in-the-Loop (HITL) Tool Approval Modal ── */}
      {pendingApproval && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 1000,
          background: 'rgba(15, 15, 25, 0.65)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20
        }}>
          <div style={{
            background: 'var(--bg-elevated)', border: '1px solid var(--accent)',
            borderRadius: 'var(--radius-lg)', padding: 24, maxWidth: '90%', width: 380,
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 0 15px var(--accent-muted)',
            display: 'flex', flexDirection: 'column', gap: 16
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--accent)' }}>
              <Brain size={24} className="animate-pulse" />
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Human-in-the-Loop Review</h3>
            </div>
            
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              The agent wants to execute a potentially destructive tool. Please review:
            </p>

            <div style={{
              background: 'var(--bg-primary)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: 12, display: 'flex', flexDirection: 'column', gap: 6
            }}>
              <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
                <span style={{ color: 'var(--text-tertiary)' }}>Tool:</span>
                <code style={{ color: 'var(--accent)', fontWeight: 600 }}>{pendingApproval.tool}</code>
              </div>
              {pendingApproval.details?.filename && (
                <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
                  <span style={{ color: 'var(--text-tertiary)' }}>File:</span>
                  <code style={{ color: 'var(--text-primary)' }}>{pendingApproval.details.filename}</code>
                </div>
              )}
              {pendingApproval.details?.action && (
                <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
                  <span style={{ color: 'var(--text-tertiary)' }}>Action:</span>
                  <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{pendingApproval.details.action}</span>
                </div>
              )}
              {pendingApproval.details?.command && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 }}>
                  <span style={{ color: 'var(--text-tertiary)' }}>Command:</span>
                  <code style={{
                    color: 'var(--text-primary)', background: 'var(--bg-secondary)',
                    padding: '4px 8px', borderRadius: 'var(--radius-sm)', overflowX: 'auto',
                    border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap'
                  }}>{pendingApproval.details.command}</code>
                </div>
              )}
              {pendingApproval.details?.build_command && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 }}>
                  <span style={{ color: 'var(--text-tertiary)' }}>Build Command:</span>
                  <code style={{
                    color: 'var(--text-primary)', background: 'var(--bg-secondary)',
                    padding: '4px 8px', borderRadius: 'var(--radius-sm)', overflowX: 'auto',
                    border: '1px solid var(--border-subtle)'
                  }}>{pendingApproval.details.build_command}</code>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                onClick={() => resolveApproval('approved')}
                style={{
                  flex: 1, padding: '9px 16px', background: 'var(--accent)', color: 'white',
                  border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                  fontWeight: 600, fontSize: 12, display: 'flex', alignItems: 'center',
                  justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                }}
                onMouseOver={e => e.currentTarget.style.filter = 'brightness(1.1)'}
                onMouseOut={e => e.currentTarget.style.filter = 'none'}
              >
                <Check size={14} /> Proceed
              </button>
              <button
                onClick={() => resolveApproval('cancelled')}
                style={{
                  flex: 1, padding: '9px 16px', background: 'var(--bg-primary)', color: 'var(--text-secondary)',
                  border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                  fontWeight: 600, fontSize: 12, display: 'flex', alignItems: 'center',
                  justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                }}
                onMouseOver={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--text-secondary)' }}
                onMouseOut={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border)' }}
              >
                <X size={14} /> Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const sessionActionBtnStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '6px 10px',
  border: 'none', cursor: 'pointer', borderRadius: 'var(--radius-sm)', fontSize: 11, fontFamily: 'inherit',
  background: 'none', color: 'var(--text-primary)', textAlign: 'left',
}

/* ── Editor Context Badge ── */
function EditorContextBadge() {
  const activeFile = useEditorContextStore(s => s.activeFileName)
  const selectedText = useEditorContextStore(s => s.selectedText)
  const cursorLine = useEditorContextStore(s => s.cursorLine)
  const language = useEditorContextStore(s => s.activeLanguage)

  if (!activeFile) return null

  return (
    <div style={{
      padding: '4px 10px', display: 'flex', alignItems: 'center', gap: 6,
      borderTop: '1px solid var(--border-subtle)', fontSize: 10,
      color: 'var(--text-tertiary)', flexShrink: 0, flexWrap: 'wrap'
    }}>
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 6px',
        background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)',
        color: 'var(--text-secondary)', fontWeight: 500
      }}>
        📄 {activeFile}
        <span style={{ color: 'var(--text-tertiary)' }}>Ln {cursorLine}</span>
      </span>
      {language && (
        <span style={{
          padding: '2px 6px', background: 'var(--accent-muted)', borderRadius: 'var(--radius-sm)',
          color: 'var(--accent)', fontWeight: 600
        }}>
          {language}
        </span>
      )}
      {selectedText && (
        <span style={{
          padding: '2px 6px', background: 'var(--info-muted)', borderRadius: 'var(--radius-sm)',
          color: 'var(--info)', fontWeight: 500
        }}>
          ✂️ {selectedText.split('\n').length} lines selected
        </span>
      )}
    </div>
  )
}
