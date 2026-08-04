/**
 * 📜 ActivityTimeline — Chronological Agent Event Feed
 * Shows a persistent, filterable log of all agent activity
 * (task created, agent spawned, tool called, file modified, etc.)
 */

import React, { useState, useRef, useEffect } from 'react'
import { useAIStore } from '../../stores/aiStore'
import type { ActivityEvent } from '../../types/agentTypes'

// ── Event type config ────────────────────────────────────────────────────────
const EVENT_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  agent_spawned:        { icon: '🚀', color: '#3b82f6', label: 'Spawned' },
  agent_complete:       { icon: '✅', color: '#10b981', label: 'Complete' },
  task_status_update:   { icon: '📋', color: '#8b5cf6', label: 'Task' },
  task_ledger_snapshot: { icon: '🧠', color: '#a855f7', label: 'Plan' },
  blackboard_update:    { icon: '🗒️', color: '#64748b', label: 'Blackboard' },
  context_compressed:   { icon: '🗜️', color: '#f59e0b', label: 'Compressed' },
  file_modified:        { icon: '✏️', color: '#0ea5e9', label: 'File' },
  file_created:         { icon: '📄', color: '#10b981', label: 'Created' },
  error_detected:       { icon: '⚠️', color: '#ef4444', label: 'Error' },
  supervisor_plan:      { icon: '📐', color: '#7c5cd8', label: 'Plan' },
  supervisor_thinking:  { icon: '💭', color: '#94a3b8', label: 'Thinking' },
  thought:              { icon: '💡', color: '#94a3b8', label: 'Thought' },
  tool_call:            { icon: '🔧', color: '#64748b', label: 'Tool' },
}

const ALL_FILTER = '__all__'

// ── Event row ────────────────────────────────────────────────────────────────
const EventRow: React.FC<{ event: ActivityEvent }> = ({ event }) => {
  const cfg = EVENT_CONFIG[event.type] || { icon: '•', color: 'var(--text-tertiary)', label: event.type }
  const time = new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        padding: '6px 12px',
        borderBottom: '1px solid var(--border)',
        fontSize: 11,
      }}
    >
      <span style={{ flexShrink: 0, lineHeight: '16px' }}>{cfg.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ color: 'var(--text-primary)', lineHeight: '16px' }}>
          {event.description}
        </span>
        {event.agentId && (
          <span style={{ marginLeft: 4, color: 'var(--text-tertiary)', fontFamily: 'monospace', fontSize: 9 }}>
            [{event.agentId.slice(-8)}]
          </span>
        )}
      </div>
      <span style={{ flexShrink: 0, color: 'var(--text-tertiary)', fontSize: 10, whiteSpace: 'nowrap' }}>
        {time}
      </span>
    </div>
  )
}

// ── Panel ────────────────────────────────────────────────────────────────────
export const ActivityTimeline: React.FC = () => {
  const activityFeed = useAIStore(s => s.activityFeed)
  const clearAgentObservability = useAIStore(s => s.clearAgentObservability)
  const [filter, setFilter] = useState<string>(ALL_FILTER)
  const [autoScroll, setAutoScroll] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Compute unique event types present in feed
  const presentTypes: string[] = [...new Set(activityFeed.map(e => e.type))]

  const filtered = filter === ALL_FILTER
    ? activityFeed
    : activityFeed.filter(e => e.type === filter)

  // Auto-scroll on new events
  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [filtered.length, autoScroll])

  if (activityFeed.length === 0) {
    return (
      <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 24, marginBottom: 8 }}>📜</div>
        <div style={{ fontSize: 12 }}>No agent activity recorded yet. Run a prompt to view the live timeline.</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--bg-secondary)' }}>
      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 12px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-primary)',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginRight: 4 }}>
          Activity Feed
        </span>

        {/* Filter pills */}
        {[ALL_FILTER, ...presentTypes].map(type => {
          const cfg = type === ALL_FILTER
            ? { label: 'All', icon: '📋', color: 'var(--text-secondary)' }
            : (EVENT_CONFIG[type] || { label: type, icon: '•', color: 'var(--text-tertiary)' })
          const isSelected = filter === type
          return (
            <button
              key={type}
              onClick={() => setFilter(type)}
              style={{
                fontSize: 10,
                padding: '2px 8px',
                borderRadius: 'var(--radius-full, 9999px)',
                border: 'none',
                cursor: 'pointer',
                background: isSelected ? 'var(--accent)' : 'var(--bg-hover)',
                color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                fontWeight: isSelected ? 600 : 400,
                transition: 'all 0.15s ease',
              }}
            >
              {cfg.icon} {cfg.label}
            </button>
          )
        })}

        <div style={{ flex: 1 }} />

        {/* Auto-scroll toggle */}
        <button
          onClick={() => setAutoScroll(v => !v)}
          title={autoScroll ? 'Disable auto-scroll' : 'Enable auto-scroll'}
          style={{ fontSize: 10, background: 'none', border: 'none', cursor: 'pointer', color: autoScroll ? 'var(--accent)' : 'var(--text-tertiary)' }}
        >
          {autoScroll ? '⬇ Auto' : '— Manual'}
        </button>

        <button
          onClick={clearAgentObservability}
          title="Clear timeline"
          style={{ fontSize: 10, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger, #ef4444)' }}
        >
          Clear
        </button>
      </div>

      {/* Event list */}
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {filtered.map(event => (
          <EventRow key={event.id} event={event} />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Footer count */}
      <div style={{ padding: '4px 12px', fontSize: 10, color: 'var(--text-tertiary)', borderTop: '1px solid var(--border)', background: 'var(--bg-primary)' }}>
        {filtered.length} event{filtered.length !== 1 ? 's' : ''}
        {filter !== ALL_FILTER ? ` (${filter.replace(/_/g, ' ')})` : ''}
      </div>
    </div>
  )
}

export default ActivityTimeline
