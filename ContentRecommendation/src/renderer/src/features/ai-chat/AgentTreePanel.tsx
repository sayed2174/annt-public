/**
 * 🌳 AgentTreePanel — Live Agent Execution Tree
 * Shows the supervisor at the root, spawned subagents as children,
 * with status indicators, tool call counts, and file modifications.
 */

import React from 'react'
import { useAIStore } from '../../stores/aiStore'
import type { AgentTreeNode } from '../../types/agentTypes'

// ── Status colours ──────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { dot: string; label: string }> = {
  pending:  { dot: 'var(--text-tertiary)', label: 'Pending' },
  running:  { dot: 'var(--accent)', label: 'Running' },
  complete: { dot: '#10b981', label: 'Complete' },
  failed:   { dot: '#ef4444', label: 'Failed' },
  retrying: { dot: '#f59e0b', label: 'Retrying' },
  skipped:  { dot: '#6b7280', label: 'Skipped' },
}

const WORKER_ICONS: Record<string, string> = {
  code_generator:     '🏗️',
  code_updater:       '🔄',
  code_fixer:         '🐛',
  performance_metricer: '⚡',
  auto_improvementer: '✨',
  security_auditor:   '🔒',
  documentation_writer: '📝',
  test_generator:     '🧪',
  refactoring_engine: '🔧',
  porting_engine:     '🚀',
  file_organizer:     '📁',
  general_chat:       '💬',
  supervisor:         '🧠',
}

// ── Single tree node ─────────────────────────────────────────────────────────
const AgentNodeCard: React.FC<{
  node: AgentTreeNode
  depth: number
  allNodes: Record<string, AgentTreeNode>
}> = ({ node, depth, allNodes }) => {
  const cfg = STATUS_CONFIG[node.status] || STATUS_CONFIG.pending
  const icon = WORKER_ICONS[node.workerId] || '🤖'
  const isRunning = node.status === 'running'

  return (
    <div style={{ marginLeft: depth * 16, marginBottom: 6 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          padding: '8px 12px',
          borderRadius: 'var(--radius-sm, 6px)',
          background: isRunning ? 'var(--bg-hover)' : 'var(--bg-primary)',
          border: `1px solid ${isRunning ? 'var(--accent)' : 'var(--border)'}`,
          fontSize: 12,
        }}
      >
        {/* Status dot */}
        <div style={{ flexShrink: 0, marginTop: 4 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: cfg.dot,
              animation: isRunning ? 'pulse 1.2s ease-in-out infinite' : 'none',
            }}
          />
        </div>

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span>{icon}</span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {node.workerType.replace(/_/g, ' ')}
            </span>
            <span
              style={{
                fontSize: 10,
                padding: '1px 6px',
                borderRadius: 9,
                background: isRunning ? 'var(--accent)' : 'var(--bg-hover)',
                color: isRunning ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              {cfg.label}
            </span>
            {node.toolCallCount > 0 && (
              <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                {node.toolCallCount} tool{node.toolCallCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {node.instruction && (
            <div style={{ color: 'var(--text-secondary)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11 }}>
              {node.instruction.slice(0, 100)}{node.instruction.length > 100 ? '…' : ''}
            </div>
          )}

          {node.filesModified.length > 0 && (
            <div style={{ marginTop: 4, color: 'var(--accent)', fontSize: 10 }}>
              📄 {node.filesModified.slice(0, 3).join(', ')}{node.filesModified.length > 3 ? ` +${node.filesModified.length - 3}` : ''}
            </div>
          )}

          {node.status === 'failed' && (
            <div style={{ marginTop: 4, color: '#ef4444', fontSize: 10 }}>
              ⚠️ Task failed
            </div>
          )}
        </div>
      </div>

      {/* Children */}
      {node.children.map(childId => {
        const child = allNodes[childId]
        return child ? (
          <AgentNodeCard
            key={childId}
            node={child}
            depth={depth + 1}
            allNodes={allNodes}
          />
        ) : null
      })}
    </div>
  )
}

// ── Panel ────────────────────────────────────────────────────────────────────
export const AgentTreePanel: React.FC = () => {
  const agentTree = useAIStore(s => s.agentTree)
  const isStreaming = useAIStore(s => s.isStreaming)

  const nodes: AgentTreeNode[] = Object.values(agentTree)

  // Compute roots (nodes with no parent or with parentId='supervisor')
  const roots = nodes.filter(
    n => !n.parentId || n.parentId === 'supervisor'
  )

  const runningCount = nodes.filter(n => n.status === 'running').length

  if (roots.length === 0) {
    return (
      <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 24, marginBottom: 8 }}>🌳</div>
        <div style={{ fontSize: 12 }}>
          {isStreaming ? '🧠 Supervisor is decomposing tasks and spawning parallel agents…' : 'No execution tree active. Run a multi-agent prompt to view the execution tree.'}
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: '12px', height: '100%', overflowY: 'auto', background: 'var(--bg-secondary)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Agent Execution Tree
        </span>
        {runningCount > 0 && (
          <span style={{ fontSize: 10, color: '#ffffff', padding: '2px 8px', borderRadius: 9, background: 'var(--accent)' }}>
            {runningCount} running
          </span>
        )}
      </div>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>

      {roots.map(node => (
        <AgentNodeCard
          key={node.agentId}
          node={node}
          depth={0}
          allNodes={agentTree}
        />
      ))}
    </div>
  )
}

export default AgentTreePanel
