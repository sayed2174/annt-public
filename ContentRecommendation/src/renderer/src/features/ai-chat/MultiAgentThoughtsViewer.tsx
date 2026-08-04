import React from 'react'
import { Loader2, Brain, Zap, CheckCircle2, Circle } from 'lucide-react'
import MarkdownRenderer from '../../components/common/MarkdownRenderer'
import { type AgentThought } from '../../stores/aiStore'

interface MultiAgentThoughtsViewerProps {
  thoughts: AgentThought[]
  isLoading: boolean
  intentDetected?: string | null
}

const AGENT_COLORS: Record<string, string> = {
  '\ud83e\udde0 Supervisor': 'var(--accent)',
  'code_generator': '#3B82F6',
  'code_updater': '#8B5CF6',
  'code_fixer': '#EF4444',
  'performance_metricer': '#F59E0B',
  'security_auditor': '#DC2626',
  'test_generator': '#EC4899',
  'documentation_writer': '#6366F1',
}

export function MultiAgentThoughtsViewer({ thoughts, isLoading, intentDetected }: MultiAgentThoughtsViewerProps) {
  if (thoughts.length === 0 && !isLoading) return null

  return (
    <div style={{ padding: '12px 16px', background: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-subtle)', maxHeight: 400, overflowY: 'auto' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {thoughts.length === 0 && isLoading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-tertiary)', fontSize: 11 }}>
            <Loader2 size={14} className="animate-spin" /> Starting AI Orchestration...
          </div>
        )}
        
        {thoughts.map((t, i) => {
          const isSupervisor = t.agent_name?.includes('Supervisor')
          const agentColor = AGENT_COLORS[t.agent_name || ''] || '#c4b5fd'
          
          return (
            <div key={i} style={{ display: 'flex', gap: 12, position: 'relative' }}>
              {/* Timeline Connector */}
              {i !== thoughts.length - 1 && (
                <div style={{ position: 'absolute', top: 20, bottom: -16, left: 7, width: 2, background: 'var(--border-subtle)', zIndex: 1 }} />
              )}
              
              {/* Timeline Node */}
              <div style={{ position: 'relative', zIndex: 2, marginTop: 2 }}>
                {isSupervisor ? (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--accent-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--accent)' }}>
                    <Brain size={10} style={{ color: 'var(--accent)' }} />
                  </div>
                ) : (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${agentColor}` }}>
                    <Circle size={8} style={{ fill: agentColor, color: agentColor }} />
                  </div>
                )}
              </div>
              
              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: isSupervisor ? 'var(--accent)' : agentColor }}>
                    {t.agent_name || 'Agent'}
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>• {t.step}</span>
                  {t.type === 'action' && <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>Working...</span>}
                </div>
                
                {/* Body */}
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {t.type === 'plan' && t.plan ? (
                    <div style={{ marginTop: 4, background: 'var(--bg-elevated)', padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                      <MarkdownRenderer content={t.plan} />
                      {t.workers && t.workers.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                          {t.workers.map(w => (
                            <span key={w} style={{ fontSize: 9, padding: '2px 6px', borderRadius: 12, background: AGENT_COLORS[w] ? `${AGENT_COLORS[w]}20` : 'var(--bg-secondary)', color: AGENT_COLORS[w] || 'var(--text-primary)', border: `1px solid ${AGENT_COLORS[w]}40` }}>
                              {w}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span>{t.reasoning}</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        
        {isLoading && thoughts.length > 0 && (
          <div style={{ display: 'flex', gap: 12, position: 'relative' }}>
            <div style={{ position: 'relative', zIndex: 2, marginTop: 2 }}>
              <div style={{ width: 16, height: 16, borderRadius: '50%', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)' }}>
                <Loader2 size={10} className="animate-spin" style={{ color: 'var(--text-tertiary)' }} />
              </div>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', paddingTop: 1 }}>Processing...</div>
          </div>
        )}
      </div>
    </div>
  )
}
