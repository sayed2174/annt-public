/**
 * 📝 Editor Panel — Enhanced with breadcrumbs, tab context menu, and cursor tracking
 */

import { useCallback, useMemo, useState, useRef, useEffect } from 'react'
import Editor from '@monaco-editor/react'
import { X, Code2, FileCode, Circle, ChevronRight, Eye, Edit3, XCircle } from 'lucide-react'
import { useEditorStore } from '../../stores/editorStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useEditorContextStore } from '../../stores/editorContextStore'
import { useProblemsStore, monacoSeverityToString } from '../../stores/problemsStore'
import MarkdownRenderer from '../../components/common/MarkdownRenderer'
import { WordEditor } from './WordEditor'
import PPTVisualEditor from '../ppt-maker/PPTVisualEditor'
import ResumeForger from '../resume-forger/ResumeForger'
import { SheetStudio } from '../sheet-maker/SheetStudio'
import { YTRecommenderPanel } from '../yt-recommender/YTRecommenderPanel'
import { ANNTVideoPlayerStudio } from '../yt-recommender/components/ANNTVideoPlayerStudio'
import { ServerlessDevAgentStudio } from '../ai-chat/ServerlessDevAgentStudio'
import { IslamicAIStudio } from '../islamic-ai/IslamicAIStudio'
import { WelcomeDashboard } from '../../components/common/WelcomeDashboard'


const FILE_ICON_COLORS: Record<string, string> = {
  typescript: '#3178c6', javascript: '#f7df1e', python: '#3776ab',
  html: '#e34c26', css: '#1572b6', json: '#a8b9cc', markdown: '#083fa1',
  rust: '#dea584', go: '#00add8', java: '#b07219', kotlin: '#A97BFF',
  ruby: '#cc342d', php: '#777bb4', swift: '#f05138', dart: '#0175c2',
  shell: '#89e051', yaml: '#cb171e', sql: '#e38c00', xml: '#0060ac',
}

export function EditorPanel() {
  const { openTabs, activeTabPath, setActiveTab, closeTab, closeAllTabs, updateContent, markSaved } = useEditorStore()
  const { isDark, fontSize, minimap, wordWrap, tabSize, editorTheme } = useSettingsStore()
  const activeTab = openTabs.find(t => t.path === activeTabPath)

  const monacoTheme = editorTheme || (isDark ? 'vs-dark' : 'vs')

  // Cursor position tracking
  const [cursorLine, setCursorLine] = useState(1)
  const [cursorCol, setCursorCol] = useState(1)

  // Markdown Preview State (default to true for .md files)
  const [previewModePaths, setPreviewModePaths] = useState<Record<string, boolean>>({})

  const isMarkdown = activeTab?.language === 'markdown' || activeTab?.path.endsWith('.md')
  const isPreviewMode = isMarkdown && previewModePaths[activeTabPath || ''] !== false

  // Update editor context when active tab changes
  useEffect(() => {
    if (activeTab) {
      useEditorContextStore.getState().setActiveFile(activeTab.path, activeTab.name, activeTab.language)
    } else {
      useEditorContextStore.getState().setActiveFile(null, null, null)
    }
  }, [activeTab?.path])

  // Tab context menu
  const [tabCtx, setTabCtx] = useState<{ x: number, y: number, path: string } | null>(null)
  const tabCtxRef = useRef<HTMLDivElement>(null)

  // Close tab context menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (tabCtxRef.current && !tabCtxRef.current.contains(e.target as Node)) setTabCtx(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSave = useCallback(async () => {
    const state = useEditorStore.getState()
    const currentPath = state.activeTabPath
    if (editorRef.current && currentPath) {
      // Ensure the store has the absolute latest content before saving
      state.updateContent(currentPath, editorRef.current.getValue())
    }
    await state.saveFile(currentPath || undefined)
  }, [])
  const editorRef = useRef<any>(null)

  // Listen for goToLine events from Problems panel
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail && editorRef.current) {
        editorRef.current.setPosition({ lineNumber: detail.line, column: detail.col || 1 })
        editorRef.current.revealLineInCenter(detail.line)
        editorRef.current.focus()
      }
    }
    window.addEventListener('editor:goToLine', handler)
    return () => window.removeEventListener('editor:goToLine', handler)
  }, [])

  const handleEditorMount = useCallback((editor: any, monaco: any) => {
    editorRef.current = editor
    editor.addAction({
      id: 'save-file',
      label: 'Save File',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => handleSave()
    })

    editor.addAction({
      id: 'save-all-files',
      label: 'Save All Files',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyS],
      run: () => useEditorStore.getState().saveAll()
    })

    // Track cursor position + context for AI
    editor.onDidChangeCursorPosition((e: any) => {
      setCursorLine(e.position.lineNumber)
      setCursorCol(e.position.column)
      useEditorContextStore.getState().setCursor(e.position.lineNumber, e.position.column)
      window.dispatchEvent(new CustomEvent('editor:cursorChange', {
        detail: { line: e.position.lineNumber, col: e.position.column }
      }))
    })

    // Track selection for context-aware AI
    editor.onDidChangeCursorSelection((e: any) => {
      const selection = editor.getSelection()
      if (selection && !selection.isEmpty()) {
        const selectedText = editor.getModel()?.getValueInRange(selection) || null
        useEditorContextStore.getState().setSelection(
          selectedText,
          selection.startLineNumber,
          selection.endLineNumber
        )
      } else {
        useEditorContextStore.getState().setSelection(null, null, null)
      }
    })

    // ─── VS Code-style diagnostics: feed Monaco markers into ProblemsStore ───
    monaco.editor.onDidChangeMarkers((uris: any[]) => {
      for (const uri of uris) {
        const model = monaco.editor.getModels().find((m: any) => m.uri.toString() === uri.toString())
        if (!model) continue

        const markers = monaco.editor.getModelMarkers({ resource: uri })
        const filePath = uri.fsPath || uri.path || uri.toString()
        const fileName = filePath.split(/[\\/]/).pop() || filePath

        const problems = markers.map((m: any, i: number) => ({
          id: `${filePath}:${m.startLineNumber}:${m.startColumn}:${i}`,
          severity: monacoSeverityToString(m.severity),
          message: m.message,
          source: m.source || m.owner || 'editor',
          filePath,
          fileName,
          startLine: m.startLineNumber,
          startCol: m.startColumn,
          endLine: m.endLineNumber,
          endCol: m.endColumn,
          code: m.code?.value || m.code || undefined,
        }))

        useProblemsStore.getState().setProblems(filePath, problems)
      }
    })
  }, [handleSave])

  const editorOptions = useMemo(() => ({
    fontSize,
    fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace",
    fontLigatures: true,
    minimap: { enabled: minimap, scale: 1 },
    smoothScrolling: true,
    cursorBlinking: 'smooth' as const,
    cursorSmoothCaretAnimation: 'on' as const,
    renderLineHighlight: 'all' as const,
    padding: { top: 12 },
    scrollBeyondLastLine: false,
    lineNumbers: 'on' as const,
    glyphMargin: true,
    folding: true,
    wordWrap: wordWrap ? 'on' as const : 'off' as const,
    automaticLayout: true,
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: true, indentation: true },
    tabSize,
    renderWhitespace: 'selection' as const,
    suggest: { showIcons: true },
  }), [fontSize, minimap, wordWrap, tabSize])

  const handleTabContextMenu = (e: React.MouseEvent, path: string) => {
    e.preventDefault()
    e.stopPropagation()
    setTabCtx({ x: e.clientX, y: e.clientY, path })
  }

  const closeOtherTabs = (keepPath: string) => {
    const toClose = openTabs.filter(t => t.path !== keepPath).map(t => t.path)
    toClose.forEach(p => closeTab(p))
    setTabCtx(null)
  }

  const closeTabsToRight = (fromPath: string) => {
    const idx = openTabs.findIndex(t => t.path === fromPath)
    const toClose = openTabs.slice(idx + 1).map(t => t.path)
    toClose.forEach(p => closeTab(p))
    setTabCtx(null)
  }

  // Breadcrumb path segments
  const breadcrumbSegments = activeTab?.path
    ? activeTab.path.replace(/\\/g, '/').split('/').filter(Boolean)
    : []

  return (
    <div className="editor-area">
      {/* Tabs */}
      {openTabs.length > 0 && (
        <div className="editor-tabs-wrapper">
          <div className="editor-tabs">
            {openTabs.map(tab => {
              const isActive = tab.path === activeTabPath
              const iconColor = FILE_ICON_COLORS[tab.language] || 'var(--text-tertiary)'
              return (
                <div
                  key={tab.path}
                  className={`editor-tab ${isActive ? 'editor-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.path)}
                  onContextMenu={e => handleTabContextMenu(e, tab.path)}
                >
                  <FileCode style={{ width: 14, height: 14, color: iconColor, flexShrink: 0 }} />
                  <span className="editor-tab__name truncate">{tab.name}</span>
                  {tab.isDirty && <Circle style={{ width: 8, height: 8, fill: 'var(--warning)', color: 'var(--warning)', flexShrink: 0 }} />}
                  <button className="editor-tab__close" onClick={e => { e.stopPropagation(); closeTab(tab.path) }}>
                    <X />
                  </button>
                </div>
              )
            })}
          </div>
          <button
            className="editor-close-all-btn"
            onClick={closeAllTabs}
            title="Close All Tabs"
          >
            <XCircle size={15} />
          </button>
        </div>
      )}

      {/* Tab Context Menu */}
      {tabCtx && (
        <div ref={tabCtxRef} style={{
          position: 'fixed', left: tabCtx.x, top: tabCtx.y, zIndex: 999,
          background: 'var(--bg-elevated)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
          padding: 4, minWidth: 180, animation: 'fadeScaleIn 0.1s ease'
        }}>
          <TabCtxItem label="Close" shortcut="Ctrl+W" onClick={() => { closeTab(tabCtx.path); setTabCtx(null) }} />
          <TabCtxItem label="Close Others" onClick={() => closeOtherTabs(tabCtx.path)} />
          <TabCtxItem label="Close Tabs to the Right" onClick={() => closeTabsToRight(tabCtx.path)} />
          <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
          <TabCtxItem label="Close All" onClick={() => { closeAllTabs(); setTabCtx(null) }} />
          <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
          <TabCtxItem label="Copy Path" onClick={() => { navigator.clipboard.writeText(tabCtx.path); setTabCtx(null) }} />
        </div>
      )}

      {/* Breadcrumbs */}
      {activeTab && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 2,
          padding: '4px 12px', fontSize: 11, color: 'var(--text-tertiary)',
          borderBottom: '1px solid var(--border-subtle)', flexShrink: 0,
          background: 'var(--bg-secondary)', overflow: 'hidden'
        }}>
          {breadcrumbSegments.map((segment, idx) => (
            <span key={idx} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {idx > 0 && <ChevronRight size={10} style={{ opacity: 0.5 }} />}
              <span style={{
                whiteSpace: 'nowrap',
                color: idx === breadcrumbSegments.length - 1 ? 'var(--text-primary)' : 'var(--text-tertiary)',
                fontWeight: idx === breadcrumbSegments.length - 1 ? 600 : 400,
              }}>
                {segment}
              </span>
            </span>
          ))}
          
          {/* Markdown Toggle Button */}
          {isMarkdown && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
              <button
                onClick={() => setPreviewModePaths(prev => ({ ...prev, [activeTabPath!]: !isPreviewMode }))}
                title={isPreviewMode ? "Switch to Edit Mode" : "Switch to Visual Preview"}
                style={{
                  display: 'flex', alignItems: 'center', gap: 4, padding: '2px 8px',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontSize: 10,
                  color: 'var(--text-primary)', transition: 'background 0.2s'
                }}
                onMouseOver={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                onMouseOut={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
              >
                {isPreviewMode ? <Edit3 size={12} /> : <Eye size={12} />}
                {isPreviewMode ? 'Edit' : 'Preview'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Editor or Preview */}
      {activeTab ? (
        isPreviewMode ? (
          <div 
            onDoubleClick={() => setPreviewModePaths(prev => ({ ...prev, [activeTabPath!]: false }))}
            style={{ 
              flex: 1, overflowY: 'auto', padding: '24px 32px',
              background: monacoTheme.includes('dark') ? '#1e1e1e' : '#fffffe'
            }}
            title="Double-click anywhere to edit"
          >
            <div style={{ maxWidth: 800, margin: '0 auto' }}>
              <MarkdownRenderer content={activeTab.content} />
            </div>
          </div>
        ) : activeTab.path.endsWith('.docx') || activeTab.path.endsWith('.doc') || activeTab.path.endsWith('.docjson') || activeTab.language === 'docx' || activeTab.path.startsWith('word-editor') ? (
          <WordEditor filePath={activeTab.path} initialContent={activeTab.content} />
        ) : activeTab.path.endsWith('.pptx') || activeTab.path.endsWith('.ppt') || activeTab.path.endsWith('.pptjson') || activeTab.path.startsWith('ppt-maker') || activeTab.path.includes('.awms/ppt') || activeTab.path.includes('.awms\\ppt') ? (
          <PPTVisualEditor isDark={isDark} />
        ) : activeTab.path.endsWith('.resumejson') || activeTab.path.startsWith('resume-forger') ? (
          <ResumeForger isDark={isDark} />
        ) : activeTab.path.endsWith('.xlsx') || activeTab.path.endsWith('.xls') || activeTab.path.endsWith('.csv') || activeTab.path.endsWith('.tsv') || activeTab.path.startsWith('sheet-maker') ? (
          <SheetStudio filePath={activeTab.path} initialContent={activeTab.content} />
        ) : activeTab.path.startsWith('yt-recommender') ? (
          <YTRecommenderPanel />
        ) : activeTab.path.startsWith('serverless-dev-agent') ? (
          <ServerlessDevAgentStudio />
        ) : activeTab.path.startsWith('islamic-ai') ? (
          <IslamicAIStudio />
        ) : activeTab.path.endsWith('.mp4') || activeTab.path.endsWith('.webm') || activeTab.path.endsWith('.mkv') || activeTab.path.endsWith('.mov') || activeTab.path.endsWith('.avi') || activeTab.path.endsWith('.ogv') ? (
          <ANNTVideoPlayerStudio filePath={activeTab.path} />
        ) : (

          <Editor
            key={activeTab.path}
            height="100%"
            language={activeTab.language}
            value={activeTab.content}
            theme={monacoTheme}
            onChange={v => updateContent(activeTab.path, v || '')}
            onMount={handleEditorMount}
            options={editorOptions}
            loading={
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)' }}>
                <span>Loading editor...</span>
              </div>
            }
          />
        )
      ) : (
        <WelcomeDashboard />
      )}
    </div>
  )
}

/* ── Tab Context Menu Item ── */
function TabCtxItem({ label, shortcut, onClick }: { label: string, shortcut?: string, onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 16, width: '100%', padding: '5px 12px',
      border: 'none', cursor: 'pointer', borderRadius: 'var(--radius-sm)',
      fontSize: 12, fontFamily: 'inherit', background: 'none',
      color: 'var(--text-primary)', textAlign: 'left',
    }}
      onMouseOver={e => e.currentTarget.style.background = 'var(--accent-muted)'}
      onMouseOut={e => e.currentTarget.style.background = 'none'}
    >
      <span>{label}</span>
      {shortcut && <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{shortcut}</span>}
    </button>
  )
}
