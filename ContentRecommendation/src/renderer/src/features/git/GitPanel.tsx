/**
 * 🔀 Git Panel — Real source control using simple-git via IPC
 * Shows actual git status, supports staging, unstaging, committing,
 * branch switching, push, pull, and diff viewing.
 */

import { useState, useEffect, useCallback } from 'react'
import {
  GitBranch, Check, RefreshCw, Plus, Minus, MoreVertical,
  ChevronDown, ChevronRight, FileText, Upload, Download,
  GitCommit, Loader2, FolderGit2, RotateCcw, Wand2
} from 'lucide-react'
import { useFileStore } from '../../stores/fileStore'
import { useAIStore } from '../../stores/aiStore'
import { showToast } from '../../utils/toast'
import { devAPI } from '../../services/apiClient'

/* ── Types ── */
interface ChangedFile {
  path: string
  index: string   // status in index (staged area)
  working_dir: string // status in working directory
}

export function GitPanel() {
  const { workspacePath } = useFileStore()

  const [isRepo, setIsRepo] = useState<boolean | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [commitMessage, setCommitMessage] = useState('')

  // Git state
  const [currentBranch, setCurrentBranch] = useState('')
  const [branches, setBranches] = useState<string[]>([])
  const [showBranchDropdown, setShowBranchDropdown] = useState(false)

  // File lists
  const [stagedFiles, setStagedFiles] = useState<ChangedFile[]>([])
  const [changedFiles, setChangedFiles] = useState<ChangedFile[]>([])
  const [untrackedFiles, setUntrackedFiles] = useState<string[]>([])

  // Sections
  const [stagedExpanded, setStagedExpanded] = useState(true)
  const [changesExpanded, setChangesExpanded] = useState(true)
  const [untrackedExpanded, setUntrackedExpanded] = useState(true)
  const [isGeneratingMsg, setIsGeneratingMsg] = useState(false)

  // AI Auto-Commit Message Generator
  const handleAICommitMessage = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    setIsGeneratingMsg(true)
    try {
      const diff = await window.electronAPI.git.diff(workspacePath)
      if (!diff || typeof diff !== 'string' || diff.trim().length === 0) {
        const status = await window.electronAPI.git.status(workspacePath)
        if (!status?.files || status.files.length === 0) {
          showToast('No changes to describe', 'warning')
          setIsGeneratingMsg(false)
          return
        }
        const summary = status.files.map((f: any) => `${f.index || f.working_dir || '?'} ${f.path}`).join('\n')
        setCommitMessage(genLocalMsg(summary))
        setIsGeneratingMsg(false)
        return
      }
      const { activeSessionId, model } = useAIStore.getState()
      if (activeSessionId) {
        try {
          const prompt = `Generate a concise conventional git commit message (max 72 chars subject) for this diff. Return ONLY the message:\n\n${diff.substring(0, 4000)}`
          const response = await devAPI.chat(activeSessionId, prompt, model, undefined, false, workspacePath)
          if (response.ok && response.body) {
            const reader = response.body.getReader()
            const decoder = new TextDecoder()
            let result = ''
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              const chunk = decoder.decode(value, { stream: true })
              for (const line of chunk.split('\n')) {
                if (line.startsWith('data: ')) {
                  try { const d = JSON.parse(line.slice(6)); if (d.content) result += d.content } catch {}
                }
              }
            }
            if (result.trim()) {
              setCommitMessage(result.trim().replace(/^```[a-z]*\n?/gi, '').replace(/```$/gi, '').replace(/^["'`]+|["'`]+$/g, '').trim())
              showToast('✨ AI commit message generated', 'success')
              setIsGeneratingMsg(false)
              return
            }
          }
        } catch { /* fallback below */ }
      }
      setCommitMessage(genLocalMsg(diff))
      showToast('Commit message generated (local)', 'info')
    } catch (err: any) { showToast(`Failed: ${err.message}`, 'error') }
    setIsGeneratingMsg(false)
  }

  function genLocalMsg(text: string): string {
    const files: string[] = []
    for (const line of text.split('\n')) {
      const m = line.match(/^diff --git a\/(.*?) b\//)
      if (m) files.push(m[1])
      if (/^[AMD?] /.test(line)) files.push(line.slice(2).trim())
    }
    return files.length > 0 ? `update ${[...new Set(files)].slice(0, 3).join(', ')}`.substring(0, 72) : 'chore: update files'
  }

  // Check if repo and fetch status
  const refreshStatus = useCallback(async () => {
    if (!workspacePath || !window.electronAPI?.git) return

    setIsLoading(true)
    try {
      const repoCheck = await window.electronAPI.git.isRepo(workspacePath)
      setIsRepo(repoCheck)
      if (!repoCheck) { setIsLoading(false); return }

      // Get status
      const status = await window.electronAPI.git.status(workspacePath)
      if (status?.error) {
        showToast(`Git error: ${status.error}`, 'error')
        setIsLoading(false)
        return
      }

      setCurrentBranch(status.current || 'unknown')

      // Parse files
      const staged: ChangedFile[] = []
      const changed: ChangedFile[] = []
      const untracked: string[] = []

      if (status.files) {
        for (const f of status.files) {
          // Staged files have a non-empty, non-'?' index status
          if (f.index && f.index !== ' ' && f.index !== '?') {
            staged.push(f)
          }
          // Changed (unstaged) files have a non-empty working_dir status
          if (f.working_dir && f.working_dir !== ' ' && f.working_dir !== '?') {
            changed.push(f)
          }
          // Untracked
          if (f.index === '?' && f.working_dir === '?') {
            untracked.push(f.path)
          }
        }
      }

      setStagedFiles(staged)
      setChangedFiles(changed)
      setUntrackedFiles(untracked)

      // Get branches
      const branchResult = await window.electronAPI.git.branches(workspacePath)
      if (branchResult && !branchResult.error && branchResult.all) {
        setBranches(branchResult.all)
      }
    } catch (err: any) {
      console.error('Git refresh failed:', err)
    } finally {
      setIsLoading(false)
    }
  }, [workspacePath])

  useEffect(() => {
    refreshStatus()
  }, [workspacePath])

  // Actions
  const handleInitRepo = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    const result = await window.electronAPI.git.init(workspacePath)
    if (result?.success) {
      showToast('Git repository initialized', 'success')
      refreshStatus()
    } else {
      showToast(`Failed: ${result?.error}`, 'error')
    }
  }

  const handleStageFile = async (filePath: string) => {
    if (!workspacePath || !window.electronAPI?.git) return
    const result = await window.electronAPI.git.add(workspacePath, [filePath])
    if (result?.success) refreshStatus()
    else showToast(`Stage failed: ${result?.error}`, 'error')
  }

  const handleUnstageFile = async (filePath: string) => {
    if (!workspacePath || !window.electronAPI?.git) return
    const result = await window.electronAPI.git.reset(workspacePath, [filePath])
    if (result?.success) refreshStatus()
    else showToast(`Unstage failed: ${result?.error}`, 'error')
  }

  const handleStageAll = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    const allFiles = [...changedFiles.map(f => f.path), ...untrackedFiles]
    if (allFiles.length === 0) return
    const result = await window.electronAPI.git.add(workspacePath, allFiles)
    if (result?.success) refreshStatus()
    else showToast(`Stage all failed: ${result?.error}`, 'error')
  }

  const handleUnstageAll = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    const allFiles = stagedFiles.map(f => f.path)
    if (allFiles.length === 0) return
    const result = await window.electronAPI.git.reset(workspacePath, allFiles)
    if (result?.success) refreshStatus()
    else showToast(`Unstage all failed: ${result?.error}`, 'error')
  }

  const handleCommit = async () => {
    if (!commitMessage.trim() || !workspacePath || !window.electronAPI?.git) return
    if (stagedFiles.length === 0) {
      showToast('No staged changes to commit', 'warning')
      return
    }
    setIsLoading(true)
    const result = await window.electronAPI.git.commit(workspacePath, commitMessage.trim())
    if (result?.success) {
      showToast('Committed successfully', 'success')
      setCommitMessage('')
      refreshStatus()
    } else {
      showToast(`Commit failed: ${result?.error}`, 'error')
    }
    setIsLoading(false)
  }

  const handlePush = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    setIsLoading(true)
    const result = await window.electronAPI.git.push(workspacePath)
    if (result?.success) showToast('Pushed successfully', 'success')
    else showToast(`Push failed: ${result?.error}`, 'error')
    setIsLoading(false)
  }

  const handlePull = async () => {
    if (!workspacePath || !window.electronAPI?.git) return
    setIsLoading(true)
    const result = await window.electronAPI.git.pull(workspacePath)
    if (result?.success) showToast('Pulled successfully', 'success')
    else showToast(`Pull failed: ${result?.error}`, 'error')
    setIsLoading(false)
  }

  const handleCheckout = async (branch: string) => {
    if (!workspacePath || !window.electronAPI?.git) return
    setShowBranchDropdown(false)
    setIsLoading(true)
    const result = await window.electronAPI.git.checkout(workspacePath, branch)
    if (result?.success) {
      showToast(`Switched to ${branch}`, 'success')
      refreshStatus()
    } else {
      showToast(`Checkout failed: ${result?.error}`, 'error')
    }
    setIsLoading(false)
  }

  // Status badge color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'M': return 'var(--warning)'
      case 'A': return 'var(--success)'
      case 'D': return 'var(--error)'
      case 'R': return 'var(--info)'
      case '?': return 'var(--text-tertiary)'
      default: return 'var(--text-secondary)'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'M': return 'Modified'
      case 'A': return 'Added'
      case 'D': return 'Deleted'
      case 'R': return 'Renamed'
      case '?': return 'Untracked'
      default: return status
    }
  }

  /* ── No workspace ── */
  if (!workspacePath) {
    return (
      <div style={{ padding: 16, textAlign: 'center' }}>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Please open a folder to view source control.
        </p>
      </div>
    )
  }

  /* ── Not a git repo ── */
  if (isRepo === false) {
    return (
      <>
        <div className="sidebar__header"><span>Source Control</span></div>
        <div style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: 16, padding: 24, textAlign: 'center'
        }}>
          <FolderGit2 size={40} style={{ color: 'var(--text-tertiary)', opacity: 0.4 }} />
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            This folder is not a Git repository.
          </p>
          <button onClick={handleInitRepo} style={{
            padding: '8px 20px', background: 'var(--accent)', color: 'white',
            borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: 8
          }}>
            <GitBranch size={14} /> Initialize Repository
          </button>
        </div>
      </>
    )
  }

  const totalChanges = changedFiles.length + untrackedFiles.length

  /* ── Main Git Panel ── */
  return (
    <>
      <div className="sidebar__header">
        <span>Source Control</span>
        <div className="sidebar__header-actions">
          <button className="sidebar__header-btn" onClick={refreshStatus} title="Refresh">
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          </button>
          <button className="sidebar__header-btn" onClick={handlePull} title="Pull">
            <Download size={14} />
          </button>
          <button className="sidebar__header-btn" onClick={handlePush} title="Push">
            <Upload size={14} />
          </button>
        </div>
      </div>

      <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 8, overflow: 'auto', flex: 1 }}>
        {/* Branch selector */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowBranchDropdown(!showBranchDropdown)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, width: '100%',
              padding: '6px 8px', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)', fontSize: 12, color: 'var(--text-primary)',
              cursor: 'pointer', fontFamily: 'inherit'
            }}
          >
            <GitBranch size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span style={{ flex: 1, textAlign: 'left' }}>{currentBranch || 'loading...'}</span>
            <ChevronDown size={12} style={{ color: 'var(--text-tertiary)' }} />
          </button>

          {showBranchDropdown && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
              padding: 4, marginTop: 2, maxHeight: 200, overflowY: 'auto'
            }}>
              {branches.map(branch => (
                <button
                  key={branch}
                  onClick={() => handleCheckout(branch)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                    padding: '5px 8px', border: 'none', cursor: 'pointer',
                    background: branch === currentBranch ? 'var(--accent-muted)' : 'none',
                    color: branch === currentBranch ? 'var(--accent)' : 'var(--text-primary)',
                    fontSize: 12, fontFamily: 'inherit', borderRadius: 'var(--radius-sm)',
                    textAlign: 'left', fontWeight: branch === currentBranch ? 600 : 400
                  }}
                  onMouseOver={e => e.currentTarget.style.background = branch === currentBranch ? 'var(--accent-muted)' : 'var(--hover)'}
                  onMouseOut={e => e.currentTarget.style.background = branch === currentBranch ? 'var(--accent-muted)' : 'none'}
                >
                  {branch === currentBranch && <Check size={12} />}
                  {branch}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Commit input */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              value={commitMessage}
              onChange={e => setCommitMessage(e.target.value)}
              placeholder="Commit message (Ctrl+Enter)"
              onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) handleCommit() }}
              style={{
                flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)', padding: '6px 8px', fontSize: 12,
                color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit'
              }}
            />
            <button
              onClick={handleAICommitMessage}
              disabled={isGeneratingMsg || (changedFiles.length === 0 && stagedFiles.length === 0 && untrackedFiles.length === 0)}
              title="✨ AI: Generate commit message from diff"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                background: isGeneratingMsg ? 'var(--accent-muted)' : 'var(--bg-tertiary)',
                border: '1px solid var(--border)', cursor: 'pointer',
                color: isGeneratingMsg ? 'var(--accent)' : 'var(--text-secondary)',
                transition: 'all 0.15s', flexShrink: 0
              }}
              onMouseOver={e => { if (!isGeneratingMsg) { e.currentTarget.style.background = 'var(--accent-muted)'; e.currentTarget.style.color = 'var(--accent)' } }}
              onMouseOut={e => { if (!isGeneratingMsg) { e.currentTarget.style.background = 'var(--bg-tertiary)'; e.currentTarget.style.color = 'var(--text-secondary)' } }}
            >
              {isGeneratingMsg ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
            </button>
          </div>
          <button
            onClick={handleCommit}
            disabled={!commitMessage.trim() || stagedFiles.length === 0 || isLoading}
            style={{
              width: '100%', padding: '6px', background: 'var(--accent)', color: 'white',
              border: 'none', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600,
              cursor: commitMessage.trim() && stagedFiles.length > 0 && !isLoading ? 'pointer' : 'not-allowed',
              opacity: commitMessage.trim() && stagedFiles.length > 0 && !isLoading ? 1 : 0.5,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
          >
            {isLoading ? <Loader2 size={14} className="animate-spin" /> : <GitCommit size={14} />}
            Commit{stagedFiles.length > 0 ? ` (${stagedFiles.length})` : ''}
          </button>
        </div>

        {/* ── Staged Changes ── */}
        {stagedFiles.length > 0 && (
          <div style={{ marginTop: 4 }}>
            <button
              onClick={() => setStagedExpanded(!stagedExpanded)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                width: '100%', padding: '4px 4px', border: 'none', background: 'none',
                cursor: 'pointer', color: 'var(--text-secondary)', fontFamily: 'inherit'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {stagedExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>Staged Changes</span>
                <span style={{ fontSize: 10, background: 'var(--success-muted)', color: 'var(--success)', padding: '1px 6px', borderRadius: 10, fontWeight: 600 }}>
                  {stagedFiles.length}
                </span>
              </div>
              <button onClick={e => { e.stopPropagation(); handleUnstageAll() }} title="Unstage All" style={{
                display: 'flex', alignItems: 'center', padding: 2, borderRadius: 'var(--radius-sm)',
                color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer'
              }}>
                <Minus size={14} />
              </button>
            </button>
            {stagedExpanded && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {stagedFiles.map(file => (
                  <FileRow
                    key={`staged-${file.path}`}
                    filePath={file.path}
                    status={file.index}
                    statusColor={getStatusColor(file.index)}
                    statusLabel={getStatusLabel(file.index)}
                    actionIcon={<Minus size={14} />}
                    actionTitle="Unstage"
                    onAction={() => handleUnstageFile(file.path)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Changed Files ── */}
        {changedFiles.length > 0 && (
          <div style={{ marginTop: 4 }}>
            <button
              onClick={() => setChangesExpanded(!changesExpanded)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                width: '100%', padding: '4px 4px', border: 'none', background: 'none',
                cursor: 'pointer', color: 'var(--text-secondary)', fontFamily: 'inherit'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {changesExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>Changes</span>
                <span style={{ fontSize: 10, background: 'var(--warning-muted)', color: 'var(--warning)', padding: '1px 6px', borderRadius: 10, fontWeight: 600 }}>
                  {changedFiles.length}
                </span>
              </div>
              <button onClick={e => { e.stopPropagation(); handleStageAll() }} title="Stage All" style={{
                display: 'flex', alignItems: 'center', padding: 2, borderRadius: 'var(--radius-sm)',
                color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer'
              }}>
                <Plus size={14} />
              </button>
            </button>
            {changesExpanded && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {changedFiles.map(file => (
                  <FileRow
                    key={`changed-${file.path}`}
                    filePath={file.path}
                    status={file.working_dir}
                    statusColor={getStatusColor(file.working_dir)}
                    statusLabel={getStatusLabel(file.working_dir)}
                    actionIcon={<Plus size={14} />}
                    actionTitle="Stage"
                    onAction={() => handleStageFile(file.path)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Untracked Files ── */}
        {untrackedFiles.length > 0 && (
          <div style={{ marginTop: 4 }}>
            <button
              onClick={() => setUntrackedExpanded(!untrackedExpanded)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                width: '100%', padding: '4px 4px', border: 'none', background: 'none',
                cursor: 'pointer', color: 'var(--text-secondary)', fontFamily: 'inherit'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {untrackedExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase' }}>Untracked</span>
                <span style={{ fontSize: 10, background: 'var(--bg-tertiary)', color: 'var(--text-tertiary)', padding: '1px 6px', borderRadius: 10, fontWeight: 600 }}>
                  {untrackedFiles.length}
                </span>
              </div>
              <button onClick={e => { e.stopPropagation(); handleStageAll() }} title="Stage All" style={{
                display: 'flex', alignItems: 'center', padding: 2, borderRadius: 'var(--radius-sm)',
                color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer'
              }}>
                <Plus size={14} />
              </button>
            </button>
            {untrackedExpanded && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {untrackedFiles.map(filePath => (
                  <FileRow
                    key={`untracked-${filePath}`}
                    filePath={filePath}
                    status="?"
                    statusColor={getStatusColor('?')}
                    statusLabel="Untracked"
                    actionIcon={<Plus size={14} />}
                    actionTitle="Stage"
                    onAction={() => handleStageFile(filePath)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Clean state ── */}
        {stagedFiles.length === 0 && changedFiles.length === 0 && untrackedFiles.length === 0 && isRepo && !isLoading && (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Check size={32} style={{ color: 'var(--success)', margin: '0 auto 12px', opacity: 0.5 }} />
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>No changes detected.</p>
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, opacity: 0.7 }}>
              Working tree is clean.
            </p>
          </div>
        )}
      </div>
    </>
  )
}

/* ── File Row Component ── */
function FileRow({ filePath, status, statusColor, statusLabel, actionIcon, actionTitle, onAction }: {
  filePath: string, status: string, statusColor: string, statusLabel: string,
  actionIcon: React.ReactNode, actionTitle: string, onAction: () => void
}) {
  const fileName = filePath.split(/[/\\]/).pop() || filePath
  const fileDir = filePath.split(/[/\\]/).slice(0, -1).join('/')

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '3px 8px 3px 20px', borderRadius: 'var(--radius-sm)',
        cursor: 'pointer', fontSize: 12, color: 'var(--text-primary)',
        transition: 'background 0.1s'
      }}
      onMouseOver={e => e.currentTarget.style.background = 'var(--hover)'}
      onMouseOut={e => e.currentTarget.style.background = 'transparent'}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', flex: 1 }}>
        <FileText size={14} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {fileName}
        </span>
        {fileDir && (
          <span style={{ fontSize: 10, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {fileDir}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: statusColor, width: 14, textAlign: 'center' }} title={statusLabel}>
          {status}
        </span>
        <button
          onClick={e => { e.stopPropagation(); onAction() }}
          title={actionTitle}
          style={{
            display: 'flex', alignItems: 'center', padding: 2,
            borderRadius: 'var(--radius-sm)', cursor: 'pointer',
            color: 'var(--text-tertiary)', background: 'none', border: 'none',
            opacity: 0.6, transition: 'opacity 0.1s'
          }}
          onMouseOver={e => { e.currentTarget.style.opacity = '1' }}
          onMouseOut={e => { e.currentTarget.style.opacity = '0.6' }}
        >
          {actionIcon}
        </button>
      </div>
    </div>
  )
}
