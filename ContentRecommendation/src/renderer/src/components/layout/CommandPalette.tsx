/**
 * ⌘ Command Palette — Global command launcher (Ctrl+Shift+P)
 * Ported from CommandPalette.jsx → vanilla CSS
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  Search, FileText, Settings, Moon, Sun, Sidebar, PanelBottom, LogOut,
  Keyboard, Sparkles, Zap, FolderOpen, Download, Upload, RefreshCw, ArrowLeftRight,
  Info, Palette, MessageSquare, Terminal, Command
} from 'lucide-react'
import { useUIStore } from '../../stores/uiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useFileStore } from '../../stores/fileStore'
import { useAIStore } from '../../stores/aiStore'
import { useEditorContextStore } from '../../stores/editorContextStore'
import { useOutputStore } from '../../stores/outputStore'
import { useEditorStore } from '../../stores/editorStore'

interface CommandItem {
  id: string
  name: string
  description: string
  icon: any
  shortcut?: string
  category: string
  action: () => void
}

export function CommandPalette() {
  const { setCommandPaletteOpen, toggleSidebar, toggleBottomPanel, toggleRightPanel, setSidebarPanel } = useUIStore()
  const { isDark, toggleTheme } = useSettingsStore()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const close = () => setCommandPaletteOpen(false)

  // AI Refactoring Actions
  const aiRefactorRename = () => {
    close()
    const ctx = useEditorContextStore.getState()
    const symbolName = ctx.selectedText?.trim() || ''
    const fileName = ctx.activeFileName || 'the project'
    const newName = prompt(`Enter new name for "${symbolName || 'symbol'}":`)
    if (!newName) return
    const { sendMessage, activeSessionId, createSession } = useAIStore.getState()
    toggleRightPanel()
    const prompt2 = `🔄 **Agentic Workspace Refactoring**\n\nRename the symbol \`${symbolName}\` to \`${newName}\` across the entire workspace.\n\n- Update all references, imports, exports, and documentation.\n- File context: ${fileName}\n- Be thorough and list every file you change.`
    if (!activeSessionId) {
      createSession('Refactoring').then(() => setTimeout(() => sendMessage(prompt2), 300))
    } else {
      sendMessage(prompt2)
    }
  }

  const aiAnalyzeFile = () => {
    close()
    const ctx = useEditorContextStore.getState()
    const { sendMessage, activeSessionId, createSession } = useAIStore.getState()
    toggleRightPanel()
    const contextStr = ctx.getContextString()
    const prompt = `🔍 **Analyze this file and suggest improvements:**\n\n${contextStr}\n\nProvide:\n1. Code quality analysis\n2. Potential bugs\n3. Performance improvements\n4. Best practice suggestions`
    if (!activeSessionId) {
      createSession('Analysis').then(() => setTimeout(() => sendMessage(prompt), 300))
    } else {
      sendMessage(prompt)
    }
  }

  const aiGenerateTests = () => {
    close()
    const ctx = useEditorContextStore.getState()
    const { sendMessage, activeSessionId, createSession } = useAIStore.getState()
    toggleRightPanel()
    const contextStr = ctx.getContextString()
    const prompt = `🧪 **Generate comprehensive tests for this code:**\n\n${contextStr}\n\nGenerate unit tests covering:\n- Edge cases\n- Happy paths\n- Error handling\n- Boundary conditions`
    if (!activeSessionId) {
      createSession('Testing').then(() => setTimeout(() => sendMessage(prompt), 300))
    } else {
      sendMessage(prompt)
    }
  }

  const aiExplainCode = () => {
    close()
    const ctx = useEditorContextStore.getState()
    const { sendMessage, activeSessionId, createSession } = useAIStore.getState()
    toggleRightPanel()
    const contextStr = ctx.getContextString()
    const prompt = `📖 **Explain this code in detail:**\n\n${contextStr}\n\nExplain:\n- What this code does\n- How it works step by step\n- Any patterns or algorithms used`
    if (!activeSessionId) {
      createSession('Explanation').then(() => setTimeout(() => sendMessage(prompt), 300))
    } else {
      sendMessage(prompt)
    }
  }

  const commands: CommandItem[] = useMemo(() => [
    { id: 'toggle-theme', name: 'Toggle Theme', description: 'Switch between light and dark mode', icon: isDark ? Sun : Moon, shortcut: 'Ctrl+Shift+L', category: 'View', action: () => { toggleTheme(); close() } },
    { id: 'toggle-sidebar', name: 'Toggle Sidebar', description: 'Show or hide the sidebar', icon: Sidebar, shortcut: 'Ctrl+B', category: 'View', action: () => { toggleSidebar(); close() } },
    { id: 'toggle-panel', name: 'Toggle Bottom Panel', description: 'Show or hide terminal', icon: PanelBottom, shortcut: 'Ctrl+J', category: 'View', action: () => { toggleBottomPanel(); close() } },
    { id: 'toggle-ai', name: 'Toggle AI Chat', description: 'Show or hide AI assistant', icon: MessageSquare, shortcut: 'Ctrl+Shift+A', category: 'View', action: () => { toggleRightPanel(); close() } },
    { id: 'customize-theme', name: 'Customize Theme', description: 'Open the theme customizer', icon: Palette, category: 'View', action: close },
    { id: 'search-files', name: 'Search in Files', description: 'Find text across workspace', icon: Search, shortcut: 'Ctrl+Shift+F', category: 'View', action: () => { setSidebarPanel('search'); close() } },
    { id: 'new-file', name: 'New File', description: 'Create a new file', icon: FileText, shortcut: 'Ctrl+N', category: 'File', action: close },
    { id: 'save-file', name: 'Save File', description: 'Save current active file', icon: Download, shortcut: 'Ctrl+S', category: 'File', action: () => { useEditorStore.getState().saveFile(); close() } },
    { id: 'save-all', name: 'Save All', description: 'Save all changed files globally', icon: Download, shortcut: 'Ctrl+Shift+S', category: 'File', action: () => { useEditorStore.getState().saveAll(); close() } },
    { id: 'new-session', name: 'New Session', description: 'Create a new dev session', icon: FolderOpen, category: 'File', action: close },
    { id: 'upload', name: 'Upload Files', description: 'Upload files to session', icon: Download, category: 'File', action: close },
    { id: 'import-workspace', name: 'Import ZIP Workspace...', description: 'Extract and open a project from a ZIP file', icon: Upload, category: 'File', action: async () => {
        close()
        if (!window.electronAPI?.fs?.importZipWorkspace) return
        const path = await window.electronAPI.fs.importZipWorkspace()
        if (path) {
          useFileStore.getState().openWorkspace(path)
          useOutputStore.getState().appendLog('System', `Imported ZIP workspace to: ${path}`, 'info')
        }
    } },
    { id: 'export-workspace', name: 'Export Workspace as ZIP...', description: 'Download current project as a ZIP file', icon: Download, category: 'File', action: async () => {
        close()
        const workspacePath = useFileStore.getState().workspacePath
        if (!window.electronAPI?.fs?.exportZipWorkspace || !workspacePath) {
           alert('No workspace open to export!')
           return
        }
        useOutputStore.getState().appendLog('System', `Starting ZIP export for workspace: ${workspacePath}`, 'info')
        const result = await window.electronAPI.fs.exportZipWorkspace(workspacePath)
        if (result?.success) {
          useOutputStore.getState().appendLog('System', `Successfully exported workspace to: ${result.path}`, 'info')
          alert(`Workspace exported to:\n${result.path}`)
        } else if (result?.error) {
          useOutputStore.getState().appendLog('System', `Failed to export workspace: ${result.error}`, 'error')
          alert(`Failed to export: ${result.error}`)
        }
    } },
    { id: 'yt-recommender', name: 'Open AI YouTube Recommender', description: 'AI video search, course analyzer & downloader', icon: Sparkles, category: 'Tools', action: () => { useEditorStore.getState().addTab({ path: 'yt-recommender', name: 'AI YouTube Recommender', extension: 'yt', content: '', language: 'plaintext' }); close() } },
    { id: 'converter', name: 'File Converter', description: 'Convert between file formats', icon: RefreshCw, category: 'Tools', action: close },
    { id: 'porting', name: 'Project Porting', description: 'Port project to different stack', icon: ArrowLeftRight, category: 'Tools', action: close },
    // AI Commands
    { id: 'ai-chat', name: 'Open AI Chat', description: 'Open the AI assistant', icon: Sparkles, shortcut: 'Ctrl+Shift+A', category: 'AI', action: () => { toggleRightPanel(); close() } },
    { id: 'ai-refactor', name: 'AI: Rename Symbol Across Project', description: 'Refactor a symbol name across the entire workspace', icon: Zap, category: 'AI', action: aiRefactorRename },
    { id: 'ai-analyze', name: 'AI: Analyze Current File', description: 'Get AI analysis of code quality and bugs', icon: Sparkles, category: 'AI', action: aiAnalyzeFile },
    { id: 'ai-tests', name: 'AI: Generate Tests', description: 'Auto-generate unit tests for selected code', icon: Zap, category: 'AI', action: aiGenerateTests },
    { id: 'ai-explain', name: 'AI: Explain Code', description: 'Get a detailed explanation of selected code', icon: Sparkles, category: 'AI', action: aiExplainCode },
    { id: 'completion', name: 'Trigger AI Completion', description: 'Get AI code completion', icon: Zap, shortcut: 'Ctrl+Space', category: 'AI', action: close },
    { id: 'settings', name: 'Open Settings', description: 'Configure IDE preferences', icon: Settings, shortcut: 'Ctrl+,', category: 'Settings', action: close },
    { id: 'shortcuts', name: 'Keyboard Shortcuts', description: 'View all shortcuts', icon: Keyboard, category: 'Settings', action: close },
    { id: 'about', name: 'About Content Recommendation AI', description: 'Content Recommendation AI info', icon: Info, category: 'Help', action: close },
    { id: 'logout', name: 'Sign Out', description: 'Sign out of your account', icon: LogOut, category: 'Session', action: close },
  ], [isDark, toggleTheme, toggleSidebar, toggleBottomPanel, toggleRightPanel])

  const filtered = useMemo(() => {
    if (!query.trim()) return commands
    const q = query.toLowerCase()
    return commands.filter(c => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
  }, [query, commands])

  const grouped = useMemo(() => {
    const g: Record<string, CommandItem[]> = {}
    for (const c of filtered) {
      if (!g[c.category]) g[c.category] = []
      g[c.category].push(c)
    }
    return g
  }, [filtered])

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { setSelectedIndex(0) }, [query])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, filtered.length - 1)) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)) }
      else if (e.key === 'Enter') { e.preventDefault(); filtered[selectedIndex]?.action() }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [filtered, selectedIndex])

  const CATEGORY_COLORS: Record<string, string> = {
    View: '#34d399', File: '#60a5fa', Tools: '#fbbf24', AI: '#a78bfa', Settings: '#22d3ee', Help: '#f472b6', Session: '#f87171',
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '10vh' }}>
      {/* Backdrop */}
      <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />

      {/* Dialog */}
      <div style={{
        position: 'relative', width: '100%', maxWidth: 640,
        borderRadius: 'var(--radius-lg)', overflow: 'hidden',
        background: 'var(--bg-secondary)', border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-xl)',
        animation: 'fadeScaleIn 0.15s ease',
      }}>
        {/* Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Type a command or search..."
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              fontSize: 14, color: 'var(--text-primary)', fontFamily: 'inherit',
            }}
          />
          <div style={{ padding: '2px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', color: 'var(--text-tertiary)', fontSize: 11, fontWeight: 600 }}>
            ESC
          </div>
        </div>

        {/* List */}
        <div ref={listRef} style={{ maxHeight: '55vh', overflowY: 'auto' }}>
          {Object.entries(grouped).map(([cat, cmds]) => (
            <div key={cat}>
              <div style={{ padding: '8px 16px 4px', fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {cat}
              </div>
              {cmds.map(cmd => {
                const globalIdx = filtered.indexOf(cmd)
                const isActive = globalIdx === selectedIndex
                const Icon = cmd.icon
                return (
                  <button
                    key={cmd.id}
                    onClick={cmd.action}
                    onMouseEnter={() => setSelectedIndex(globalIdx)}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                      padding: '10px 16px', border: 'none', cursor: 'pointer',
                      background: isActive ? 'var(--accent-muted)' : 'transparent',
                      textAlign: 'left', fontFamily: 'inherit', transition: 'background 0.1s',
                    }}
                    onMouseOver={e => { if (!isActive) e.currentTarget.style.background = 'var(--hover)' }}
                    onMouseOut={e => { if (!isActive) e.currentTarget.style.background = isActive ? 'var(--accent-muted)' : 'transparent' }}
                  >
                    <div style={{ padding: 6, borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)' }}>
                      <Icon size={16} style={{ color: CATEGORY_COLORS[cat] || 'var(--text-secondary)' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{cmd.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cmd.description}</div>
                    </div>
                    {cmd.shortcut && (
                      <div style={{ padding: '2px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-tertiary)', color: 'var(--text-tertiary)', fontSize: 11, fontWeight: 500, whiteSpace: 'nowrap' }}>
                        {cmd.shortcut}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 32, textAlign: 'center' }}>
              <Command size={32} style={{ margin: '0 auto 12px', color: 'var(--text-tertiary)', opacity: 0.4 }} />
              <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>No commands found for "{query}"</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-tertiary)' }}>
          <div style={{ display: 'flex', gap: 16 }}>
            <span>↑↓ navigate</span><span>↵ select</span><span>esc close</span>
          </div>
          <span>{filtered.length} commands</span>
        </div>
      </div>
    </div>
  )
}
