import { useEffect, useState } from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { motion } from 'framer-motion'
import { TitleBar } from './TitleBar'
import { ActivityBar } from './ActivityBar'
import { StatusBar } from './StatusBar'
import { CommandPalette } from './CommandPalette'
import { FileExplorer } from '../../features/explorer/FileExplorer'
import { EditorPanel } from '../../features/editor/EditorPanel'
import { AIChatPanel } from '../../features/ai-chat/AIChatPanel'
import { AgentPrepPanel } from '../../features/ai-chat/AgentPrepPanel'
import { BottomPanel } from './BottomPanel'
import { SettingsPanel } from '../../features/settings/SettingsPanel'
import { SearchPanel } from '../../features/search/SearchPanel'
import { GitPanel } from '../../features/git/GitPanel'

// import PPTMakerPanel unwired
// import ResumeForgerPanel unwired
import { SheetMakerPanel } from '../../features/sheet-maker/SheetMakerPanel'
import { SheetStudio } from '../../features/sheet-maker/SheetStudio'
// import YTRecommenderPanel unwired

import { ServerlessDevAgentPanel } from '../../features/ai-chat/ServerlessDevAgentPanel'
// import IslamicAIPanel unwired
import { LLMProxyDashboard } from '../../features/llm-proxy/LLMProxyDashboard'

import { useUIStore } from '../../stores/uiStore'

import { useOutputStore } from '../../stores/outputStore'
import { useEditorStore } from '../../stores/editorStore'


const safeStorage = {
  getItem: (name: string) => {
    try {
      return window.localStorage.getItem(name)
    } catch (e) {
      return null
    }
  },
  setItem: (name: string, value: string) => {
    try {
      window.localStorage.setItem(name, value)
    } catch (e) {}
  }
}

export function IDEShell() {
  const {
    sidebarVisible, bottomPanelVisible, rightPanelVisible, sidebarPanel,
    commandPaletteOpen, setCommandPaletteOpen, toggleSidebar, toggleBottomPanel, toggleRightPanel,
    aiPanelPosition
  } = useUIStore()


  const [rightPanelTab, setRightPanelTab] = useState<'chat' | 'agent-prep' | 'ppt-maker' | 'resume-forger' | 'sheet-maker'>('chat')



  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail) {
        setRightPanelTab(detail)
      }
    }
    window.addEventListener('ui:setRightPanelTab', handler)
    return () => window.removeEventListener('ui:setRightPanelTab', handler)
  }, [])

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') { e.preventDefault(); setCommandPaletteOpen(!commandPaletteOpen) }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'b') { e.preventDefault(); toggleSidebar() }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'j') { e.preventDefault(); toggleBottomPanel() }
      if ((e.ctrlKey || e.metaKey) && e.key === '`') { e.preventDefault(); toggleBottomPanel() }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'A') { e.preventDefault(); toggleRightPanel() }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 's') { e.preventDefault(); useEditorStore.getState().saveFile() }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') { e.preventDefault(); useEditorStore.getState().saveAll() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [commandPaletteOpen])

  // Download progress listener — logs to Output panel
  useEffect(() => {
    if (!window.electronAPI?.fs?.onDownloadProgress) return
    const cleanup = window.electronAPI.fs.onDownloadProgress((event) => {
      const pct = event.progress > 0 ? ` ${event.progress}%` : ''
      const size = event.total > 0 ? ` (${Math.round(event.downloaded / 1024)} / ${Math.round(event.total / 1024)} KB)` : ''
      useOutputStore.getState().appendLog(
        'Downloads',
        `${event.fileName || 'File'}${pct}${size}`,
        'debug'
      )
    })
    return cleanup
  }, [])

  const renderSidebarContent = () => {
    switch (sidebarPanel) {
      case 'explorer': return <FileExplorer />
      case 'settings': return <SettingsPanel />
      case 'search': return <SearchPanel />
      case 'git': return <GitPanel />
      case 'serverless-dev-agent': return <ServerlessDevAgentPanel />
      case 'agent-prep': return <AgentPrepPanel />
      
      
      case 'sheet-maker': return <SheetMakerPanel />
      
      case 'llm-proxy': return <LLMProxyDashboard />
      case 'chat': return <SidebarPlaceholder icon="💬" label="AI Chat" desc="Use the right panel →" />
      default: return <SidebarPlaceholder icon="📁" label={sidebarPanel} />
    }
  }

  const showBottomArea = bottomPanelVisible || (aiPanelPosition === 'bottom' && rightPanelVisible)

  return (
    <div className="ide-shell">
      <TitleBar />

      <div className="main-content">
        <ActivityBar />

        <PanelGroup direction="horizontal" autoSaveId="nexus-main-layout" storage={safeStorage}>
          {/* Sidebar */}
          {sidebarVisible && (
            <>
              <Panel id="sidebar" defaultSize={18} minSize={12} maxSize={35} order={1}>
                <div className="sidebar">
                  {renderSidebarContent()}
                </div>
              </Panel>
              <PanelResizeHandle className="resize-handle resize-handle--horizontal" />
            </>
          )}

          {/* Center: Editor + Bottom Panel */}
          <Panel id="center" defaultSize={aiPanelPosition === 'right' && rightPanelVisible ? 55 : 82} minSize={30} order={2}>
            <PanelGroup direction="vertical" autoSaveId="nexus-center-layout" storage={safeStorage}>
              <Panel id="editor" defaultSize={showBottomArea ? 65 : 100} minSize={20} order={1}>
                <EditorPanel />
              </Panel>

              {showBottomArea && (
                <>
                  <PanelResizeHandle className="resize-handle resize-handle--vertical" />
                  <Panel id="bottom" defaultSize={35} minSize={15} maxSize={60} order={2}>
                    {aiPanelPosition === 'bottom' && rightPanelVisible ? (
                      <AIChatPanel />
                    ) : bottomPanelVisible ? (
                      <BottomPanel />
                    ) : null}
                  </Panel>
                </>
              )}
            </PanelGroup>
          </Panel>

          {/* Right Panel: AI Chat */}
          {aiPanelPosition === 'right' && rightPanelVisible && (
            <>
              <PanelResizeHandle className="resize-handle resize-handle--horizontal" />
              <Panel id="right-panel" defaultSize={27} minSize={18} maxSize={45} order={3}>
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--panel-bg)' }}>
                  <AIChatPanel />
                </div>
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      <StatusBar />
      {commandPaletteOpen && <CommandPalette />}
    </div>
  )
}

function SidebarPlaceholder({ icon, label, desc }: { icon: string; label: string; desc?: string }) {
  return (
    <>
      <div className="sidebar__header">{label}</div>
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 10, color: 'var(--text-tertiary)', padding: 24,
      }}>
        <span style={{ fontSize: 36, opacity: 0.6 }}>{icon}</span>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>{label}</span>
        {desc && <span style={{ fontSize: 11, textAlign: 'center', opacity: 0.7, lineHeight: 1.4 }}>{desc}</span>}
        
        <span style={{
          fontSize: 10, marginTop: 6, padding: '3px 10px', borderRadius: 'var(--radius-sm)',
          background: 'var(--accent-muted)', color: 'var(--accent)', fontWeight: 500,
        }}>Coming Soon</span>
      </div>
    </>
  )
}
