import { X, Terminal as TermIcon, Activity, List, Cpu, BrainCircuit, AlertCircle, Wrench, GitCommit, Clock } from 'lucide-react'
import { useUIStore } from '../../stores/uiStore'
import { AgentDashboard } from '../../features/panels/AgentDashboard'
import { AgentMemoryPanel } from '../../features/panels/AgentMemoryPanel'
import { AgentToolCallLogsPanel } from '../../features/panels/AgentToolCallLogsPanel'
import { AgentTreePanel } from '../../features/ai-chat/AgentTreePanel'
import { ActivityTimeline } from '../../features/ai-chat/ActivityTimeline'

export function BottomPanel() {
  const { bottomPanelTab, setBottomPanelTab, toggleBottomPanel } = useUIStore()

  const tabs = [
    { id: 'terminal', label: 'Terminal', icon: <TermIcon size={14} /> },
    { id: 'output', label: 'Output', icon: <List size={14} /> },
    { id: 'problems', label: 'Problems', icon: <AlertCircle size={14} /> },
    { id: 'agent-dashboard', label: 'Agent Dashboard', icon: <Activity size={14} /> },
    { id: 'agent-tree', label: 'Agent Tree', icon: <GitCommit size={14} /> },
    { id: 'activity-timeline', label: 'Timeline', icon: <Clock size={14} /> },
    { id: 'agent-memory', label: 'Agent Memory', icon: <BrainCircuit size={14} /> },
    { id: 'agent-tool-logs', label: 'Agent Tool Logs', icon: <Wrench size={14} /> }
  ] as const

  const renderContent = () => {
    switch (bottomPanelTab) {
      case 'terminal':
        return (
          <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            <TermIcon size={32} style={{ opacity: 0.5, marginBottom: 10 }} />
            <div>Terminal has been removed as per user preference.</div>
          </div>
        )
      case 'agent-dashboard':
        return <AgentDashboard />
      case 'agent-tree':
        return <AgentTreePanel />
      case 'activity-timeline':
        return <ActivityTimeline />
      case 'agent-memory':
        return <AgentMemoryPanel />
      case 'agent-tool-logs':
        return <AgentToolCallLogsPanel />
      case 'output':
        return (
          <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            <List size={32} style={{ opacity: 0.5, marginBottom: 10 }} />
            <div>Output Panel Coming Soon</div>
          </div>
        )
      case 'problems':
        return (
          <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            <AlertCircle size={32} style={{ opacity: 0.5, marginBottom: 10 }} />
            <div>No problems detected in the workspace.</div>
          </div>
        )
      default:
        return <div style={{ padding: '1rem', color: 'var(--text-muted)' }}>Select a tab</div>
    }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)' }}>
      {/* Tabs Header */}
      <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid var(--border)', background: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', flex: 1, overflowX: 'auto' }}>
          {tabs.map(tab => (
            <div
              key={tab.id}
              onClick={() => setBottomPanelTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                cursor: 'pointer',
                fontSize: 11,
                fontWeight: bottomPanelTab === tab.id ? 600 : 500,
                textTransform: 'uppercase',
                letterSpacing: 0.5,
                color: bottomPanelTab === tab.id ? 'var(--text-primary)' : 'var(--text-tertiary)',
                borderBottom: bottomPanelTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
                background: bottomPanelTab === tab.id ? 'var(--bg-secondary)' : 'transparent',
                transition: 'all 0.1s ease'
              }}
            >
              <span style={{ color: bottomPanelTab === tab.id ? 'var(--accent)' : 'inherit' }}>
                {tab.icon}
              </span>
              {tab.label}
            </div>
          ))}
        </div>
        <div style={{ padding: '0 12px' }}>
          <button 
            onClick={toggleBottomPanel}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center' }}
            title="Close Panel"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        {renderContent()}
      </div>
    </div>
  )
}
