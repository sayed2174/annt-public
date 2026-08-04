import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  FolderOpen, FileArchive, Sliders, Code2, Terminal, Cpu, 
  Sparkles, Plus, Search, Zap, ChevronRight, Settings 
} from 'lucide-react'
import { useFileStore } from '../../stores/fileStore'
import { useUIStore } from '../../stores/uiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'
import logoImg from '../../assets/logo.png'

export function WelcomeDashboard() {
  const { workspacePath, openWorkspace, createWorkspace, recentWorkspaces = [] } = useFileStore()
  const { toggleSidebar, toggleBottomPanel, toggleRightPanel, setSidebarPanel, setBottomPanelTab } = useUIStore()
  const { toggleTheme, themePreset, setThemePreset } = useSettingsStore()
  
  const [greeting, setGreeting] = useState('Welcome back')
  
  useEffect(() => {
    const hr = new Date().getHours()
    if (hr < 12) setGreeting('Good morning')
    else if (hr < 17) setGreeting('Good afternoon')
    else setGreeting('Good evening')
  }, [])

  const handleOpenFolder = async () => {
    if (!window.electronAPI?.dialog) return
    const path = await window.electronAPI.dialog.openFolder()
    if (path) {
      await openWorkspace(path)
      showToast('Workspace loaded', 'success')
    }
  }

  const handleImportZip = async () => {
    if (!window.electronAPI?.fs?.importZipWorkspace) return
    const path = await window.electronAPI.fs.importZipWorkspace()
    if (path) {
      await openWorkspace(path)
      showToast('ZIP Workspace imported', 'success')
    }
  }

  const handleCreateWorkspace = async () => {
    const name = window.prompt('Enter workspace project name:')
    if (!name || !name.trim()) return
    const path = await createWorkspace(name.trim())
    if (path) {
      showToast(`Workspace "${name}" created`, 'success')
    } else {
      showToast('Failed to create workspace', 'error')
    }
  }

  const handleOpenTerminal = () => {
    setBottomPanelTab('terminal')
    toggleBottomPanel()
    showToast('Terminal activated', 'info')
  }

  const handleOpenAI = () => {
    // Open the right panel and switch tab to chat if right panel is closed
    const ui = useUIStore.getState()
    if (!ui.rightPanelVisible) toggleRightPanel()
    // Dispatches ui:setRightPanelTab custom event (handled in IDEShell)
    window.dispatchEvent(new CustomEvent('ui:setRightPanelTab', { detail: 'chat' }))
    showToast('AI Partner ready', 'info')
  }

  const handleOpenSettings = () => {
    setSidebarPanel('settings')
  }

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.08, delayChildren: 0.05 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { type: 'spring' as const, stiffness: 100, damping: 15 }
    }
  };

  // Helper to extract folder name from full path
  const getFolderName = (pathStr: string) => {
    return pathStr.split(/[/\\]/).pop() || pathStr
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      width: '100%',
      overflowY: 'auto',
      background: 'var(--editor-bg)',
      padding: '40px 48px',
      alignItems: 'center',
      justifyContent: 'flex-start',
    }}>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        style={{
          width: '100%',
          maxWidth: '860px',
          display: 'flex',
          flexDirection: 'column',
          gap: '36px',
          margin: 'auto 0',
        }}
      >
        {/* Header Section */}
        <motion.div 
          variants={itemVariants}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '20px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '24px',
          }}
        >
          <div className="welcome-logo-container">
            <div className="welcome-logo-glow"></div>
            <motion.div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: 'var(--radius-lg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)',
                overflow: 'hidden',
                border: '1px solid rgba(255, 255, 255, 0.15)'
              }}
            >
              <img src={logoImg} alt="Content Recommendation AI Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </motion.div>
          </div>
          <div>
            <h1 style={{
              fontSize: '28px',
              fontWeight: 700,
              background: 'var(--gradient-brand)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              margin: 0,
              letterSpacing: '-0.5px'
            }}>
              {greeting}, Developer
            </h1>
            <p style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              marginTop: '4px',
              marginRight: 0,
              marginBottom: 0,
              marginLeft: 0,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Sparkles size={13} style={{ color: 'var(--accent)' }} />
              Content Recommendation AI
            </p>
          </div>
        </motion.div>

        {/* Quick Actions Grid */}
        <motion.div variants={itemVariants} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '13px', textTransform: 'uppercase', color: 'var(--text-tertiary)', letterSpacing: '1px', fontWeight: 700, margin: 0 }}>
            Quick Actions
          </h2>
          <div className="dashboard-grid">
            <div className="glass-card dashboard-card" onClick={handleOpenFolder}>
              <div className="dashboard-card__icon">
                <FolderOpen size={18} />
              </div>
              <div className="dashboard-card__title">Open Folder</div>
              <div className="dashboard-card__desc">Load an existing project workspace from your local storage.</div>
            </div>

            <div className="glass-card dashboard-card" onClick={handleCreateWorkspace}>
              <div className="dashboard-card__icon">
                <Plus size={18} />
              </div>
              <div className="dashboard-card__title">New Workspace</div>
              <div className="dashboard-card__desc">Initialize a clean, template-ready workspace folder inside Content Recommendation AI.</div>
            </div>

            <div className="glass-card dashboard-card" onClick={handleImportZip}>
              <div className="dashboard-card__icon">
                <FileArchive size={18} />
              </div>
              <div className="dashboard-card__title">Import ZIP</div>
              <div className="dashboard-card__desc">Extract and open a compressed project workspace in one click.</div>
            </div>

            <div className="glass-card dashboard-card" onClick={handleOpenAI}>
              <div className="dashboard-card__icon">
                <Zap size={18} />
              </div>
              <div className="dashboard-card__title">Ask AI Partner</div>
              <div className="dashboard-card__desc">Invoke autonomous agents to generate, update, or debug codebases.</div>
            </div>

            <div className="glass-card dashboard-card" onClick={() => useEditorStore.getState().addTab({ path: 'yt-recommender', name: 'AI YouTube Recommender', extension: 'yt', content: '', language: 'plaintext' })}>
              <div className="dashboard-card__icon">
                <Sparkles size={18} color="var(--accent)" />
              </div>
              <div className="dashboard-card__title">AI YouTube Recommender</div>
              <div className="dashboard-card__desc">Multi-agent video search, course analyzer & media downloader studio.</div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Double Column: Recents & Shortcuts */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1.2fr 1fr',
          gap: '24px',
          width: '100%',
        }}>
          {/* Recent Workspaces */}
          <motion.div variants={itemVariants} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h2 style={{ fontSize: '13px', textTransform: 'uppercase', color: 'var(--text-tertiary)', letterSpacing: '1px', fontWeight: 700, margin: 0 }}>
              Recent Workspaces
            </h2>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              width: '100%',
            }}>
              {recentWorkspaces.length > 0 ? (
                recentWorkspaces.slice(0, 4).map((workspace: string) => (
                  <div
                    key={workspace}
                    onClick={() => openWorkspace(workspace)}
                    className="glass-card transition-all-custom"
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      border: '1px solid var(--border-subtle)',
                      background: 'rgba(255,255,255,0.01)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden', flex: 1, paddingRight: '12px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }} className="truncate">
                        {getFolderName(workspace)}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-tertiary)' }} className="truncate">
                        {workspace}
                      </span>
                    </div>
                    <ChevronRight size={14} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                  </div>
                ))
              ) : (
                <div style={{
                  padding: '24px',
                  borderRadius: '8px',
                  border: '1px dashed var(--border-subtle)',
                  textAlign: 'center',
                  fontSize: '11px',
                  color: 'var(--text-tertiary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  alignItems: 'center'
                }}>
                  <FolderOpen size={20} style={{ opacity: 0.5 }} />
                  <span>No folder opened recently</span>
                </div>
              )}
            </div>
          </motion.div>

          {/* Quick Shortcuts */}
          <motion.div variants={itemVariants} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h2 style={{ fontSize: '13px', textTransform: 'uppercase', color: 'var(--text-tertiary)', letterSpacing: '1px', fontWeight: 700, margin: 0 }}>
              Shortcuts
            </h2>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}>
              <ShortcutRow label="Quick Open File">
                <span className="kbd-key">Ctrl</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">P</span>
              </ShortcutRow>

              <ShortcutRow label="Command Palette">
                <span className="kbd-key">Ctrl</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">Shift</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">P</span>
              </ShortcutRow>

              <ShortcutRow label="Toggle AI Chat Panel">
                <span className="kbd-key">Ctrl</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">Shift</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">A</span>
              </ShortcutRow>

              <ShortcutRow label="Toggle Bottom Terminal">
                <span className="kbd-key">Ctrl</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">`</span>
              </ShortcutRow>

              <ShortcutRow label="Toggle Sidebar Visibility">
                <span className="kbd-key">Ctrl</span>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>+</span>
                <span className="kbd-key">B</span>
              </ShortcutRow>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}

function ShortcutRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '7px 10px',
      background: 'rgba(255,255,255,0.01)',
      border: '1px solid var(--border-subtle)',
      borderRadius: '8px',
    }}>
      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>{children}</div>
    </div>
  )
}
