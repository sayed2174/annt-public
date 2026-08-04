/**
 * 🧠 Agent Dashboard — Timeline of agent thoughts, actions, and tool calls
 * Ported from frontend AgentDashboardTab.jsx
 */

import { useMemo, useState } from 'react'
import { Activity, Cpu, Sparkles, Wrench, MessageSquare, ListFilter, Eye, AlertCircle, BookOpen, TestTube, Terminal as TermIcon } from 'lucide-react'
import { useAIStore } from '../../stores/aiStore'
import { useUIStore } from '../../stores/uiStore'

const getStepIcon = (step: string | undefined) => {
  switch (step?.toLowerCase()) {
    case 'plan': return <Sparkles size={14} style={{ color: '#60a5fa' }} />
    case 'observe': return <Eye size={14} style={{ color: '#4ade80' }} />
    case 'action': return <Wrench size={14} style={{ color: '#fb923c' }} />
    case 'error': return <AlertCircle size={14} style={{ color: '#f87171' }} />
    case 'document': return <BookOpen size={14} style={{ color: '#818cf8' }} />
    case 'test': return <TestTube size={14} style={{ color: '#f472b6' }} />
    case 'agent': return <Cpu size={14} style={{ color: '#a78bfa' }} />
    case 'tool': return <TermIcon size={14} style={{ color: '#2dd4bf' }} />
    default: return <Activity size={14} style={{ color: '#94a3b8' }} />
  }
}

const getStepColor = (step: string | undefined): string => {
  const m: Record<string, string> = {
    plan: 'rgba(59,130,246,0.12)', observe: 'rgba(34,197,94,0.12)', action: 'rgba(249,115,22,0.12)',
    error: 'rgba(239,68,68,0.12)', agent: 'rgba(139,92,246,0.12)', tool: 'rgba(20,184,166,0.12)',
  }
  return m[step?.toLowerCase() || ''] || 'var(--bg-tertiary)'
}

const formatTime = (ts: string | number) => {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function AgentDashboard() {
  const agentThoughts = useAIStore(s => s.agentThoughts)
  const messages = useAIStore(s => s.messages)
  const isStreaming = useAIStore(s => s.isStreaming)
  const [filter, setFilter] = useState('all')

  const thoughts = agentThoughts || []

  const timeline = useMemo(() => {
    const mapped = thoughts.map((t, i) => ({
      type: 'thought' as const, id: `thought-${i}`, step: t.step, content: t.reasoning, agent_name: t.agent_name,
      timestampVal: new Date(t.timestamp).getTime() || 0, timestamp: t.timestamp, role: undefined as string | undefined,
    }))
    const msgs = messages.map(m => ({
      type: 'message' as const, id: m.id, step: undefined as string | undefined, content: m.content, agent_name: undefined as string | undefined,
      timestampVal: new Date(m.timestamp).getTime() || 0, timestamp: m.timestamp, role: m.role,
    }))
    let combined = [...mapped, ...msgs].sort((a, b) => a.timestampVal - b.timestampVal)
    if (filter === 'thoughts') combined = combined.filter(i => i.type === 'thought' && ['plan', 'observe', 'document'].includes(i.step?.toLowerCase() || ''))
    else if (filter === 'actions') combined = combined.filter(i => i.type === 'thought' && ['action', 'tool', 'test'].includes(i.step?.toLowerCase() || ''))
    else if (filter === 'agents') combined = combined.filter(i => i.type === 'thought' && i.step?.toLowerCase() === 'agent')
    return combined
  }, [thoughts, messages, filter])

  const stats = useMemo(() => {
    let actionCount = 0, agentChanges = 0, toolCalls = 0
    thoughts.forEach(t => {
      const s = t.step?.toLowerCase()
      if (s === 'action' || s === 'test') actionCount++
      if (s === 'agent') agentChanges++
      if (s === 'tool') toolCalls++
    })
    return { actionCount, agentChanges, toolCalls, totalThoughts: thoughts.length }
  }, [thoughts])

  const statCards = [
    { label: 'Thoughts', value: stats.totalThoughts, color: '#3b82f6', icon: <Sparkles size={16} /> },
    { label: 'Agents', value: stats.agentChanges, color: '#8b5cf6', icon: <Cpu size={16} /> },
    { label: 'Actions', value: stats.actionCount, color: '#f97316', icon: <Activity size={16} /> },
    { label: 'Tools', value: stats.toolCalls, color: '#14b8a6', icon: <Wrench size={16} /> },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-primary)', background: 'var(--bg-primary)' }}>
      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, padding: 12, borderBottom: '1px solid var(--border)', flexShrink: 0, background: 'var(--bg-secondary)' }}>
        {statCards.map(c => (
          <div key={c.label} style={{ padding: 10, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', background: 'var(--bg-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: 4 }}>{c.label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: c.color }}>{c.value}</div>
            </div>
            <div style={{ padding: 6, borderRadius: 'var(--radius-md)', background: `${c.color}15`, color: c.color }}>{c.icon}</div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ListFilter size={12} style={{ color: 'var(--text-tertiary)' }} />
          <div style={{ display: 'flex', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', padding: 2 }}>
            {['all', 'thoughts', 'actions', 'agents'].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{
                padding: '3px 10px', borderRadius: 'var(--radius-sm)', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 700, border: 'none', cursor: 'pointer',
                background: filter === f ? 'var(--accent)' : 'transparent', color: filter === f ? 'white' : 'var(--text-tertiary)',
              }}>{f}</button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => useUIStore.getState().setBottomPanelTab('agent-tool-logs')}
            style={{
              padding: '3px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid #10b981',
              background: 'rgba(16,185,129,0.15)',
              color: '#34d399',
              fontSize: 9,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <Wrench size={11} /> View Tool Logs & Export
          </button>
          <span style={{ fontSize: 9, textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1, color: 'var(--text-tertiary)' }}>Session Timeline</span>
        </div>
      </div>

      {/* Timeline */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16, position: 'relative' }}>
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: 22, width: 1, background: 'var(--border)' }} />

        {timeline.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', opacity: 0.5, textAlign: 'center' }}>
            <Activity size={28} style={{ marginBottom: 8, color: 'var(--text-tertiary)' }} />
            <p style={{ fontSize: 12, fontWeight: 600 }}>No Events Recorded</p>
            <p style={{ fontSize: 11, marginTop: 4 }}>Start a conversation to see agent activity.</p>
          </div>
        ) : (
          timeline.map((item, idx) => (
            <div key={item.id || idx} style={{ position: 'relative', paddingLeft: 40, marginBottom: 16 }}>
              {/* Dot */}
              <div style={{
                position: 'absolute', left: 16, top: 10, width: 10, height: 10, borderRadius: '50%', zIndex: 1,
                background: item.type === 'message' ? (item.role === 'user' ? '#6366f1' : '#10b981') : '#94a3b8',
                border: '2px solid var(--bg-primary)',
              }} />

              {item.type === 'message' ? (
                <div style={{ padding: 10, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MessageSquare size={12} style={{ color: item.role === 'user' ? '#6366f1' : '#10b981' }} />
                      <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                        {item.role === 'user' ? 'User' : 'Assistant'}
                      </span>
                    </div>
                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{formatTime(item.timestampVal)}</span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 11, lineHeight: 1.5, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' as any }}>
                    {item.content || <em>Processing...</em>}
                  </div>
                </div>
              ) : (
                <div style={{ padding: 10, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: getStepColor(item.step), display: 'flex', gap: 10 }}>
                  <div style={{ padding: 6, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-primary)', flexShrink: 0, height: 'fit-content' }}>
                    {getStepIcon(item.step)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>{item.step || 'Action'}</span>
                      <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{formatTime(item.timestampVal)}</span>
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.5, color: 'var(--text-primary)' }}>
                      {item.content}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}

        {isStreaming && (
          <div style={{ position: 'relative', paddingLeft: 40, marginTop: 8 }}>
            <div style={{ position: 'absolute', left: 16, top: 10, width: 10, height: 10, borderRadius: '50%', background: '#6366f1', animation: 'pulse 1.5s infinite', zIndex: 1 }} />
            <div style={{ padding: 10, borderRadius: 'var(--radius-md)', border: '1px solid rgba(99,102,241,0.3)', background: 'rgba(99,102,241,0.08)', display: 'flex', gap: 10, alignItems: 'center' }}>
              <Activity size={14} style={{ color: '#6366f1', animation: 'pulse 1.5s infinite' }} />
              <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: '#6366f1' }}>Agent is thinking...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
