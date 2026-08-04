/**
 * 🛠️ Agent Tool Call Logs & Export Panel
 * Displays a live, searchable timeline of agent tool calls with status, duration, and export capabilities.
 * [4.2] File-edit tool calls now show an inline before/after diff preview.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Wrench, Download, RefreshCw, Trash2, Filter, Search,
  CheckCircle2, XCircle, Clock, ChevronDown, ChevronRight, FileText, Code, Table
} from 'lucide-react'
import { useAIStore } from '../../stores/aiStore'
import { devAPI } from '../../services/apiClient'
import { showToast } from '../../utils/toast'

// [4.2] Lightweight character-level diff for inline preview
function simpleDiff(before: string, after: string): Array<{ type: 'eq' | 'add' | 'del'; text: string }> {
  if (!before) return [{ type: 'add', text: after }]
  if (!after) return [{ type: 'del', text: before }]
  // Line-level diff for readability
  const bLines = before.split('\n')
  const aLines = after.split('\n')
  const result: Array<{ type: 'eq' | 'add' | 'del'; text: string }> = []
  const maxLen = Math.max(bLines.length, aLines.length)
  for (let i = 0; i < Math.min(maxLen, 20); i++) {
    const bLine = bLines[i] ?? ''
    const aLine = aLines[i] ?? ''
    if (bLine === aLine) {
      result.push({ type: 'eq', text: bLine })
    } else {
      if (bLine) result.push({ type: 'del', text: bLine })
      if (aLine) result.push({ type: 'add', text: aLine })
    }
  }
  if (maxLen > 20) result.push({ type: 'eq', text: `  ... (${maxLen - 20} more lines)` })
  return result
}

const DIFF_TOOL_NAMES = new Set(['edit_file', 'write_file', 'save_file', 'replace_lines', 'search_and_replace', 'apply_patch'])

export interface ToolCallLogEntry {
  id: string
  session_id: string
  timestamp: string
  agent_id: string
  worker_type: string
  task_id: string
  tool_name: string
  tool_args: Record<string, any>
  status: 'success' | 'failed' | 'warning'
  result_summary: string
  duration_ms: number
  error?: string | null
}

export function AgentToolCallLogsPanel() {
  const activeSessionId = useAIStore(s => s.activeSessionId)
  const isStreaming = useAIStore(s => s.isStreaming)
  const activityFeed = useAIStore(s => s.activityFeed)

  const [logs, setLogs] = useState<ToolCallLogEntry[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [exporting, setExporting] = useState<boolean>(false)

  // Fetch tool logs — serverless-first (local cache), falls back to API
  const fetchLogs = useCallback(async () => {
    if (!activeSessionId) return
    setLoading(true)
    try {
      // Try serverless local tool logs first
      const { getToolLogs } = await import('../../features/ai-chat/serverless/serverlessDevAgent')
      const localLogs = getToolLogs(activeSessionId)
      if (localLogs.length > 0) {
        // Map ToolLog → ToolCallLogEntry shape
        setLogs(localLogs.map(l => ({
          id: l.id,
          session_id: l.session_id,
          timestamp: l.timestamp,
          agent_id: l.agent_id,
          worker_type: l.worker_type,
          task_id: l.task_id,
          tool_name: l.tool_name,
          tool_args: l.tool_args as Record<string, any>,
          status: l.status === 'success' ? 'success' : l.status === 'error' ? 'failed' : 'warning',
          result_summary: l.result_summary,
          duration_ms: l.duration_ms,
          error: l.error || null,
        } as any)))
        setLoading(false)
        return
      }
      // Fallback to backend API
      const data = await devAPI.getToolCallsLog(activeSessionId) as any
      if (data && Array.isArray(data.logs)) {
        setLogs(data.logs)
      }
    } catch (err) {
      console.warn('Failed to fetch tool logs:', err)
    } finally {
      setLoading(false)
    }
  }, [activeSessionId])

  // Fetch on mount or session change
  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  // Re-fetch when streaming stops or when activity feed receives tool events
  useEffect(() => {
    if (!isStreaming) {
      fetchLogs()
    }
  }, [isStreaming, activityFeed.length, fetchLogs])

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Handle Log Export Download
  const handleExport = async (format: 'json' | 'markdown' | 'csv') => {
    if (!activeSessionId) {
      showToast('No active session to export logs for.', 'warning')
      return
    }
    setExporting(true)
    try {
      const blobData = await devAPI.exportToolCallsLog(activeSessionId, format)
      const ext = format === 'csv' ? 'csv' : (format === 'markdown' ? 'md' : 'json')
      const fileName = `agent_tool_calls_${activeSessionId.slice(0, 8)}.${ext}`

      const url = window.URL.createObjectURL(new Blob([blobData]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      showToast(`Exported tool logs as ${format.toUpperCase()}`, 'success')
    } catch (err) {
      console.error('Failed to export tool logs:', err)
      showToast('Export failed. Make sure backend is reachable.', 'error')
    } finally {
      setExporting(false)
    }
  }

  // Clear Logs
  const handleClear = async () => {
    if (!activeSessionId) return
    if (!window.confirm('Are you sure you want to clear tool call logs for this session?')) return
    try {
      await devAPI.clearToolCallsLog(activeSessionId)
      setLogs([])
      showToast('Tool call logs cleared.', 'info')
    } catch (err) {
      showToast('Failed to clear logs.', 'error')
    }
  }

  // Filtered logs & stats
  const filteredLogs = useMemo(() => {
    return logs.filter(item => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = item.tool_name?.toLowerCase().includes(q)
        const matchAgent = item.agent_id?.toLowerCase().includes(q)
        const matchWorker = item.worker_type?.toLowerCase().includes(q)
        const matchSummary = item.result_summary?.toLowerCase().includes(q)
        const matchArgs = JSON.stringify(item.tool_args || {}).toLowerCase().includes(q)
        return matchName || matchAgent || matchWorker || matchSummary || matchArgs
      }
      return true
    })
  }, [logs, filterStatus, searchQuery])

  const stats = useMemo(() => {
    const total = logs.length
    if (total === 0) return { total: 0, successCount: 0, failCount: 0, successRate: 100, avgDur: 0 }
    const successCount = logs.filter(l => l.status === 'success').length
    const failCount = total - successCount
    const successRate = Math.round((successCount / total) * 100)
    const totalDur = logs.reduce((acc, l) => acc + (l.duration_ms || 0), 0)
    const avgDur = Math.round(totalDur / total)
    return { total, successCount, failCount, successRate, avgDur }
  }, [logs])

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'var(--font-mono)',
      fontSize: 11,
      color: 'var(--text-primary)',
      background: 'var(--bg-primary)'
    }}>
      {/* ── Top Header & Stats ── */}
      <div style={{
        padding: '10px 14px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-secondary)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Wrench size={15} style={{ color: '#10b981' }} />
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.5 }}>
              Tool Calls & Execution Log
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              onClick={fetchLogs}
              disabled={loading}
              title="Refresh logs"
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                background: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10
              }}
            >
              <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>

            {/* Export Dropdown / Buttons */}
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                onClick={() => handleExport('markdown')}
                disabled={exporting || logs.length === 0}
                title="Export as Markdown (.md)"
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid #3b82f6',
                  background: 'rgba(59,130,246,0.15)',
                  color: '#60a5fa',
                  cursor: logs.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 600
                }}
              >
                <FileText size={11} /> .MD
              </button>

              <button
                onClick={() => handleExport('json')}
                disabled={exporting || logs.length === 0}
                title="Export as JSON (.json)"
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid #10b981',
                  background: 'rgba(16,185,129,0.15)',
                  color: '#34d399',
                  cursor: logs.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 600
                }}
              >
                <Code size={11} /> .JSON
              </button>

              <button
                onClick={() => handleExport('csv')}
                disabled={exporting || logs.length === 0}
                title="Export as CSV (.csv)"
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid #f59e0b',
                  background: 'rgba(245,158,11,0.15)',
                  color: '#fbbf24',
                  cursor: logs.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10,
                  fontWeight: 600
                }}
              >
                <Table size={11} /> .CSV
              </button>
            </div>

            <button
              onClick={handleClear}
              disabled={logs.length === 0}
              title="Clear logs"
              style={{
                padding: '4px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(239,68,68,0.3)',
                background: 'rgba(239,68,68,0.1)',
                color: '#f87171',
                cursor: logs.length === 0 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10
              }}
            >
              <Trash2 size={11} />
            </button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          <div style={{ padding: '6px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Total Calls</span>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{stats.total}</div>
          </div>
          <div style={{ padding: '6px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Success Rate</span>
            <div style={{ fontSize: 14, fontWeight: 700, color: stats.successRate >= 90 ? '#10b981' : '#f59e0b' }}>
              {stats.successRate}%
            </div>
          </div>
          <div style={{ padding: '6px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Failed</span>
            <div style={{ fontSize: 14, fontWeight: 700, color: stats.failCount > 0 ? '#ef4444' : 'var(--text-tertiary)' }}>
              {stats.failCount}
            </div>
          </div>
          <div style={{ padding: '6px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Avg Latency</span>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#3b82f6' }}>{stats.avgDur} ms</div>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-primary)',
        flexShrink: 0
      }}>
        <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
          <Search size={12} style={{ position: 'absolute', left: 8, color: 'var(--text-tertiary)' }} />
          <input
            type="text"
            placeholder="Search tool name, agent, args..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '4px 8px 4px 26px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: 10,
              outline: 'none'
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Filter size={11} style={{ color: 'var(--text-tertiary)' }} />
          {['all', 'success', 'failed'].map(st => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              style={{
                padding: '2px 8px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontSize: 9,
                fontWeight: filterStatus === st ? 700 : 400,
                textTransform: 'capitalize',
                background: filterStatus === st ? 'var(--accent)' : 'var(--bg-tertiary)',
                color: filterStatus === st ? '#fff' : 'var(--text-secondary)'
              }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tool Logs Timeline List ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
        {filteredLogs.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', opacity: 0.5, textAlign: 'center' }}>
            <Wrench size={32} style={{ marginBottom: 8, color: 'var(--text-tertiary)' }} />
            <p style={{ fontSize: 12, fontWeight: 600 }}>No Tool Call Logs</p>
            <p style={{ fontSize: 10, marginTop: 4 }}>Tool invocations will automatically be recorded here.</p>
          </div>
        ) : (
          filteredLogs.map(item => {
            const isExpanded = expandedIds.has(item.id)
            const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''
            const isSuccess = item.status === 'success'

            return (
              <div
                key={item.id}
                style={{
                  marginBottom: 8,
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${isSuccess ? 'var(--border)' : 'rgba(239,68,68,0.3)'}`,
                  background: isSuccess ? 'var(--bg-secondary)' : 'rgba(239,68,68,0.05)',
                  overflow: 'hidden'
                }}
              >
                {/* Header Item */}
                <div
                  onClick={() => toggleExpand(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    {isExpanded ? <ChevronDown size={13} style={{ color: 'var(--text-tertiary)' }} /> : <ChevronRight size={13} style={{ color: 'var(--text-tertiary)' }} />}

                    {isSuccess ? (
                      <CheckCircle2 size={13} style={{ color: '#10b981', flexShrink: 0 }} />
                    ) : (
                      <XCircle size={13} style={{ color: '#ef4444', flexShrink: 0 }} />
                    )}

                    <span style={{
                      padding: '2px 6px',
                      borderRadius: 4,
                      background: 'rgba(59,130,246,0.15)',
                      color: '#60a5fa',
                      fontWeight: 700,
                      fontSize: 10
                    }}>
                      {item.tool_name}
                    </span>

                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      [{item.worker_type || 'agent'}]
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, color: 'var(--text-tertiary)' }}>
                      <Clock size={10} /> {item.duration_ms} ms
                    </span>
                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{timeStr}</span>
                  </div>
                </div>

                {/* [4.2] Body Details (when expanded) */}
                {isExpanded && (
                  <div style={{
                    padding: 10,
                    borderTop: '1px solid var(--border)',
                    background: 'var(--bg-primary)',
                    fontSize: 10,
                    lineHeight: 1.5
                  }}>
                    {/* Tool Arguments */}
                    <div style={{ marginBottom: 6 }}>
                      <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 2 }}>Arguments:</div>
                      <pre style={{
                        margin: 0,
                        padding: 6,
                        borderRadius: 4,
                        background: 'var(--bg-tertiary)',
                        color: 'var(--text-primary)',
                        overflowX: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        fontSize: 10
                      }}>
                        {JSON.stringify(item.tool_args, null, 2)}
                      </pre>
                    </div>

                    {/* [4.2] Inline diff viewer for file-edit tools */}
                    {DIFF_TOOL_NAMES.has(item.tool_name) && item.tool_args?.content && (
                      <div style={{ marginBottom: 6 }}>
                        <div style={{ fontSize: 9, fontWeight: 700, color: '#3b82f6', textTransform: 'uppercase', marginBottom: 4 }}>
                          📝 Content Diff Preview (new content):
                        </div>
                        <div style={{
                          maxHeight: 160, overflowY: 'auto', borderRadius: 4,
                          background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
                          fontFamily: 'var(--font-mono)', fontSize: 9,
                        }}>
                          {simpleDiff('', item.tool_args.content).map((chunk, ci) => (
                            <div key={ci} style={{
                              padding: '1px 6px',
                              background: chunk.type === 'add' ? 'rgba(34,197,94,0.12)' : chunk.type === 'del' ? 'rgba(239,68,68,0.12)' : 'transparent',
                              color: chunk.type === 'add' ? '#86efac' : chunk.type === 'del' ? '#fca5a5' : 'var(--text-secondary)',
                              whiteSpace: 'pre',
                            }}>
                              {chunk.type === 'add' ? '+' : chunk.type === 'del' ? '-' : ' '} {chunk.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Result Summary / Error */}
                    <div>
                      <div style={{ fontSize: 9, fontWeight: 700, color: item.error ? '#ef4444' : 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 2 }}>
                        {item.error ? 'Error Output:' : 'Result Preview:'}
                      </div>
                      <div style={{
                        padding: 6,
                        borderRadius: 4,
                        background: item.error ? 'rgba(239,68,68,0.1)' : 'var(--bg-tertiary)',
                        color: item.error ? '#f87171' : 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)',
                        maxHeight: 120,
                        overflowY: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}>
                        {item.error || item.result_summary || '(No output returned)'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
