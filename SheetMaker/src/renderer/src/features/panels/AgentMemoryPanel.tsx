/**
 * 🧠 Agent Memory Panel — View the AI's episodic memory clusters
 * Connects to /api/memory endpoints via agentMemoryStore
 */

import { useState, useEffect } from 'react'
import { Brain, RefreshCw, Trash2, Search, Database, Layers, Clock, Zap, TrendingUp, BarChart3, Download } from 'lucide-react'
import { useAIStore } from '../../stores/aiStore'
import { useAgentMemoryStore } from '../../stores/agentMemoryStore'
import { memoryAPI } from '../../services/apiClient'
import { showToast } from '../../utils/toast'

type TabId = 'memories' | 'clusters' | 'stats'

export function AgentMemoryPanel() {
  const activeSessionId = useAIStore(s => s.activeSessionId)
  const {
    isLoading, memories, clusters, summary, learningStats, error,
    fetchMemories, fetchClusters, fetchSummary, fetchLearningStats,
    deleteMemory, reindexCodebase, clearAll
  } = useAgentMemoryStore()

  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<TabId>('memories')

  // Auto-fetch when session changes
  useEffect(() => {
    if (activeSessionId) {
      fetchMemories(activeSessionId)
      fetchClusters(activeSessionId)
      fetchLearningStats(activeSessionId)
      fetchSummary(activeSessionId)
    } else {
      clearAll()
    }
  }, [activeSessionId])

  const handleRefresh = () => {
    if (!activeSessionId) return
    fetchMemories(activeSessionId)
    fetchClusters(activeSessionId)
    fetchLearningStats(activeSessionId)
    fetchSummary(activeSessionId)
  }

  const handleDelete = async (memoryId: string) => {
    if (!activeSessionId) return
    await deleteMemory(activeSessionId, memoryId)
  }

  const handleReindex = async () => {
    if (!activeSessionId) return
    await reindexCodebase(activeSessionId)
  }

  const handleExport = async () => {
    if (!activeSessionId) return
    try {
      const data = await memoryAPI.getMemories(activeSessionId)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `memories_${activeSessionId.slice(0, 8)}.json`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Memories exported', 'success')
    } catch {
      showToast('Export failed', 'error')
    }
  }

  const filteredMemories = searchQuery
    ? memories.filter(m =>
        m.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.type?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : memories

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'memories', label: 'Memories', icon: <Database size={12} /> },
    { id: 'clusters', label: 'Clusters', icon: <Layers size={12} /> },
    { id: 'stats', label: 'Learning', icon: <TrendingUp size={12} /> },
  ]

  const memoryCount = memories.length
  const clusterCount = clusters.length
  const categories = new Set(memories.map(m => m.type).filter(Boolean)).size

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
      {/* Header Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, padding: 12, borderBottom: '1px solid var(--border)', flexShrink: 0, background: 'var(--bg-secondary)' }}>
        <div style={{ padding: 10, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', background: 'var(--bg-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 4 }}>Total Memories</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#8b5cf6' }}>{memoryCount}</div>
          </div>
          <div style={{ padding: 6, borderRadius: 'var(--radius-md)', background: 'rgba(139,92,246,0.12)', color: '#8b5cf6' }}><Database size={16} /></div>
        </div>
        <div style={{ padding: 10, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', background: 'var(--bg-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 4 }}>Clusters</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#3b82f6' }}>{clusterCount}</div>
          </div>
          <div style={{ padding: 6, borderRadius: 'var(--radius-md)', background: 'rgba(59,130,246,0.12)', color: '#3b82f6' }}><Layers size={16} /></div>
        </div>
        <div style={{ padding: 10, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', background: 'var(--bg-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 4 }}>Categories</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#10b981' }}>{categories}</div>
          </div>
          <div style={{ padding: 6, borderRadius: 'var(--radius-md)', background: 'rgba(16,185,129,0.12)', color: '#10b981' }}><Zap size={16} /></div>
        </div>
      </div>

      {/* Tab Bar + Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', fontSize: 10, fontWeight: activeTab === tab.id ? 600 : 500,
            background: activeTab === tab.id ? 'var(--accent-muted)' : 'transparent', color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-tertiary)',
            border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontFamily: 'inherit',
          }}>{tab.icon}{tab.label}</button>
        ))}

        <div style={{ flex: 1 }} />

        <button onClick={handleReindex} style={{ padding: '4px 8px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }} title="Re-index codebase">
          <BarChart3 size={12} /> Re-index
        </button>
        <button onClick={handleExport} style={{ padding: '4px 8px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }} title="Export memories">
          <Download size={12} />
        </button>
        <button onClick={handleRefresh} style={{ padding: '4px 8px', background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }} title="Refresh">
          <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Search (for memories tab) */}
      {activeTab === 'memories' && (
        <div style={{ display: 'flex', gap: 6, padding: '6px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', padding: '4px 8px', border: '1px solid var(--border)' }}>
            <Search size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search memories..." style={{
              flex: 1, background: 'none', border: 'none', color: 'var(--text-primary)', fontSize: 11, outline: 'none', fontFamily: 'inherit'
            }} />
          </div>
        </div>
      )}

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
        {!activeSessionId ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8, color: 'var(--text-tertiary)' }}>
            <Brain size={28} style={{ opacity: 0.4 }} />
            <span style={{ fontSize: 12, fontWeight: 500 }}>Select a session to view agent memories</span>
          </div>
        ) : activeTab === 'memories' ? (
          /* ─── Memories Tab ─── */
          filteredMemories.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8, color: 'var(--text-tertiary)' }}>
              <Brain size={28} style={{ opacity: 0.4 }} />
              <span style={{ fontSize: 12, fontWeight: 500 }}>{isLoading ? 'Loading...' : 'No memories stored yet'}</span>
              <span style={{ fontSize: 10, opacity: 0.6 }}>Agent memories will appear as you interact with the AI</span>
            </div>
          ) : (
            filteredMemories.map((mem, i) => (
              <div key={mem.id || i} style={{
                padding: 10, marginBottom: 8, borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)', background: 'var(--bg-secondary)',
                transition: 'background 0.15s',
              }} onMouseOver={e => e.currentTarget.style.background = 'var(--hover)'} onMouseOut={e => e.currentTarget.style.background = 'var(--bg-secondary)'}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  {mem.type && (
                    <span style={{ fontSize: 9, fontWeight: 600, textTransform: 'uppercase', padding: '2px 6px', borderRadius: 'var(--radius-full)', background: 'var(--accent-muted)', color: 'var(--accent)' }}>
                      {mem.type}
                    </span>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {mem.timestamp && (
                      <span style={{ fontSize: 9, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={10} /> {new Date(mem.timestamp).toLocaleString()}
                      </span>
                    )}
                    <button onClick={() => handleDelete(mem.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2 }} title="Delete">
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 11, lineHeight: 1.6, color: 'var(--text-secondary)', wordBreak: 'break-word' }}>{mem.content}</div>
                {mem.importance !== undefined && (
                  <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(100, (mem.importance || 0) * 100)}%`, height: '100%', borderRadius: 2, background: 'var(--accent)' }} />
                    </div>
                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{Math.round((mem.importance || 0) * 100)}%</span>
                  </div>
                )}
              </div>
            ))
          )
        ) : activeTab === 'clusters' ? (
          /* ─── Clusters Tab ─── */
          clusters.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8, color: 'var(--text-tertiary)' }}>
              <Layers size={28} style={{ opacity: 0.4 }} />
              <span style={{ fontSize: 12, fontWeight: 500 }}>{isLoading ? 'Loading...' : 'No clusters yet'}</span>
              <span style={{ fontSize: 10, opacity: 0.6 }}>Clusters form as the AI learns patterns from your interactions</span>
            </div>
          ) : (
            clusters.map((cluster, i) => (
              <div key={i} style={{
                padding: 12, marginBottom: 10, borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border)', background: 'var(--bg-secondary)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#3b82f6' }}>{cluster.name || `Cluster ${i + 1}`}</span>
                  <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 'var(--radius-full)', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontWeight: 600 }}>
                    {cluster.entries?.length || 0} entries
                  </span>
                </div>
                {cluster.summary && (
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 6 }}>{cluster.summary}</div>
                )}
                {cluster.entries?.slice(0, 3).map((entry, j) => (
                  <div key={j} style={{ fontSize: 10, color: 'var(--text-tertiary)', padding: '3px 0', borderTop: j > 0 ? '1px solid var(--border-subtle)' : 'none' }}>
                    {entry.content?.slice(0, 150)}{(entry.content?.length || 0) > 150 ? '...' : ''}
                  </div>
                ))}
              </div>
            ))
          )
        ) : activeTab === 'stats' ? (
          /* ─── Learning Stats Tab ─── */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Summary Section */}
            {summary && (
              <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)', marginBottom: 6 }}>Session Summary</div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {typeof summary === 'string' ? summary : (
                    <>
                      <div>Total memories: {summary.total_memories ?? summary.total ?? 0}</div>
                      {summary.memory_types && <div>Types: {Object.entries(summary.memory_types).map(([k, v]) => `${k}: ${v}`).join(', ')}</div>}
                      {summary.avg_importance && <div>Avg importance: {(summary.avg_importance * 100).toFixed(0)}%</div>}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Learning Stats */}
            {learningStats ? (
              <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#10b981', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={14} /> Learning Progress
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {learningStats.learning_velocity !== undefined && (
                    <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 9, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 2 }}>Learning Velocity</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#10b981' }}>{typeof learningStats.learning_velocity === 'number' ? learningStats.learning_velocity.toFixed(2) : learningStats.learning_velocity}</div>
                    </div>
                  )}
                  {learningStats.total_interactions !== undefined && (
                    <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 9, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 2 }}>Interactions</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#8b5cf6' }}>{learningStats.total_interactions}</div>
                    </div>
                  )}
                  {learningStats.domains_explored !== undefined && (
                    <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 9, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 2 }}>Domains Explored</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#3b82f6' }}>{learningStats.domains_explored}</div>
                    </div>
                  )}
                  {learningStats.code_patterns_learned !== undefined && (
                    <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 9, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 2 }}>Patterns Learned</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#f59e0b' }}>{learningStats.code_patterns_learned}</div>
                    </div>
                  )}
                </div>

                {/* Domain mastery bars */}
                {learningStats.domain_mastery && Object.keys(learningStats.domain_mastery).length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Domain Mastery</div>
                    {Object.entries(learningStats.domain_mastery).map(([domain, level]: [string, any]) => (
                      <div key={domain} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 10, color: 'var(--text-tertiary)', minWidth: 80, textTransform: 'capitalize' }}>{domain}</span>
                        <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.min(100, (typeof level === 'number' ? level : 0) * 100)}%`, height: '100%', borderRadius: 2, background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)' }} />
                        </div>
                        <span style={{ fontSize: 9, color: 'var(--text-tertiary)', minWidth: 30 }}>{typeof level === 'number' ? `${(level * 100).toFixed(0)}%` : level}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, gap: 8, color: 'var(--text-tertiary)' }}>
                <TrendingUp size={28} style={{ opacity: 0.4 }} />
                <span style={{ fontSize: 12, fontWeight: 500 }}>{isLoading ? 'Loading stats...' : 'No learning data yet'}</span>
              </div>
            )}
          </div>
        ) : null}

        {/* Error display */}
        {error && (
          <div style={{ padding: 8, margin: '8px 0', borderRadius: 'var(--radius-sm)', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', fontSize: 11 }}>
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
