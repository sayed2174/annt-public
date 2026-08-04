import { useState, useEffect, useRef } from 'react'
import {
  Sparkles, Search, CheckCircle, HelpCircle, FileText, AlertCircle,
  RefreshCw, Play, ArrowRight, BookOpen, ExternalLink, ShieldCheck, Upload,
  Plus, Trash2, ArrowUp, ArrowDown, Settings, Check, Type, Edit3, ChevronDown, ChevronRight, Zap
} from 'lucide-react'
import { Sliders } from 'lucide-react'
import { ModelManagerModal } from './ModelManagerModal'
import { ragAPI } from '../../services/apiClient'
import { wordAPI } from '../../services/wordService'
import { useEditorStore } from '../../stores/editorStore'
import { useAIStore } from '../../stores/aiStore'
import { useWordDocStore, DEFAULT_PRESETS } from '../../stores/wordDocStore'
import { parseSSEData } from '../../utils/streamingParser'
import { showToast } from '../../utils/toast'
import { AI_CONFIG } from '../../utils/config'

export function AgentPrepPanel() {
  const [showModelManager, setShowModelManager] = useState(false)

  const {
    documentConfig,
    documentPreset,
    presets,
    setPreset,
    loadPresets,
    updateConfig,
    blueprint,
    blueprintApproved,
    setBlueprint,
    addChapter,
    removeChapter,
    updateChapter,
    addSectionToChapter,
    removeSectionFromChapter,
    approveBlueprint,
    resetBlueprint,
    isComposing,
    compositionPhase,
    compositionProgress,
    compositionMessage,
    generatedSections,
    finalHtml,
    wordCount,
    estimatedPages,
    compositionSources,
    setComposing,
    setCompositionPhase,
    setCompositionProgress,
    setCompositionMessage,
    addGeneratedSection,
    updateSectionStatus,
    setFinalHtml,
    setSources,
    resetComposition
  } = useWordDocStore()

  const [topic, setTopic] = useState('')
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [newSectionTexts, setNewSectionTexts] = useState<Record<number, string>>({})
  const [configCollapsed, setConfigCollapsed] = useState(false)
  const [showTypePreview, setShowTypePreview] = useState(false)

  const [agentMode, setAgentMode] = useState<'serverless' | 'backend'>(() => {
    const mode = localStorage.getItem('WORD_AGENT_MODE') || localStorage.getItem('PPT_AGENT_MODE')
    return (mode as 'serverless' | 'backend') || 'serverless'
  })

  const toggleAgentMode = () => {
    const nextMode = agentMode === 'serverless' ? 'backend' : 'serverless'
    localStorage.setItem('WORD_AGENT_MODE', nextMode)
    localStorage.setItem('PPT_AGENT_MODE', nextMode)
    setAgentMode(nextMode)
    showToast(`Switched Word Maker to ${nextMode === 'serverless' ? 'Serverless (Local Engine)' : 'FastAPI Backend'} mode`, 'info')
  }

  // Streaming & local UI state
  const availableModels = useAIStore(s => s.availableModels)
  const [model, setModel] = useState(() => {
    const defaultModel = useAIStore.getState().model
    if (availableModels.some(m => m.id === defaultModel)) {
      return defaultModel
    }
    return availableModels[0]?.id || AI_CONFIG.DEFAULT_MODEL
  })

  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Fetch presets on mount & guarantee immediate blueprint loading for Serverless/Offline
  useEffect(() => {
    if (useWordDocStore.getState().blueprint.length === 0) {
      useWordDocStore.getState().setPreset('academic')
    }
    const fetchPresets = async () => {
      try {
        const res = await wordAPI.getPresets()
        if (res && res.presets && Object.keys(res.presets).length > 0) {
          loadPresets(res.presets)
        } else {
          loadPresets(DEFAULT_PRESETS)
        }
      } catch {
        loadPresets(DEFAULT_PRESETS)
      }
    }
    fetchPresets()
  }, [])

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files.length === 0) return

    setIsUploading(true)
    showToast(`Uploading ${files.length} document(s) to RAG...`, 'info')
    
    try {
      const sessionId = useAIStore.getState().activeSessionId || 'default-session'
      const res = await ragAPI.uploadDoc(sessionId, Array.from(files), model)
      if (res.added) {
        showToast(`Indexed ${res.added.length} file(s) into RAG successfully!`, 'success')
      }
    } catch (err: any) {
      showToast(`Upload failed: ${err.message || err}`, 'error')
    } finally {
      setIsUploading(false)
    }
  }

  // Cancel composition
  const cancelGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setComposing(false)
    setCompositionPhase('cancelled')
    setCompositionMessage('Composition cancelled by user.')
  }

  // Phase 1: Call endpoint to generate just the outline blueprint
  const handleGenerateBlueprint = async () => {
    if (!topic.trim()) {
      showToast('Please enter a document topic.', 'warning')
      return
    }

    const activeTabPath = useEditorStore.getState().activeTabPath
    if (!activeTabPath || (!activeTabPath.endsWith('.docx') && !activeTabPath.endsWith('.docjson'))) {
      showToast('Please open or create a Word document (.docx/.docjson) first to load the agent draft.', 'warning')
      return
    }

    setComposing(true)
    setCompositionPhase('blueprint')
    setCompositionMessage('Generating initial document outline blueprint...')
    setSources([])

    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    abortControllerRef.current = new AbortController()

    try {
      const selectedModelObj = availableModels.find(m => m.id === model)
      const payload = {
        session_id: useAIStore.getState().activeSessionId || 'default-session',
        topic,
        model,
        provider: selectedModelObj?.provider,
        page_target: documentConfig.pageTarget,
        font_family: 'Times New Roman',
        heading_sizes: { h1: 24, h2: 18, h3: 14, h4: 12, body: 12, caption: 10 },
        line_spacing: documentConfig.lineSpacing,
        paragraph_spacing: documentConfig.paragraphSpacing,
        include_toc: documentConfig.includeToc,
        include_page_numbers: documentConfig.includePageNumbers,
        bibliography_style: documentConfig.bibliographyStyle || undefined,
        content_depth: documentConfig.contentDepth,
        pageSize: documentConfig.pageSize,
        orientation: documentConfig.orientation,
        margins: documentConfig.margins,
        chapters: undefined // Request initial outline generation from backend
      }

      const response = await wordAPI.agentPrepareStream(payload, abortControllerRef.current.signal)
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      if (!reader) throw new Error('No streaming reader available.')

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        let eventEndIndex: number
        
        while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
          const eventBlock = buffer.slice(0, eventEndIndex)
          buffer = buffer.slice(eventEndIndex + 2)

          const lines = eventBlock.split('\n')
          for (const line of lines) {
            const event = parseSSEData(line)
            if (!event) continue

            if (event.type === 'blueprint' && event.chapters) {
              setBlueprint(event.chapters)
              showToast('Outline blueprint generated! Review and customize below.', 'success')
              // Abort the stream here so it doesn't proceed to draft yet
              if (abortControllerRef.current) {
                abortControllerRef.current.abort()
              }
              setComposing(false)
              return
            }
          }
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        // Normal abort to just get the blueprint
      } else {
        setCompositionMessage(`Blueprint design failed: ${e.message || e}`)
        showToast(`Blueprint design failed: ${e.message || e}`, 'error')
      }
      setComposing(false)
    }
  }

  // Phase 2: Start full document composition using the approved/customized blueprint
  const handleComposeDocument = async () => {
    if (blueprint.length === 0) {
      showToast('No outline blueprint exists to compose.', 'warning')
      return
    }

    setComposing(true)
    setCompositionPhase('research')
    setCompositionMessage('Agent initializing research & composition...')
    setSources([])
    resetComposition() // clear previous composition runs
    setComposing(true)

    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    abortControllerRef.current = new AbortController()

    try {
      const selectedModelObj = availableModels.find(m => m.id === model)
      const payload = {
        session_id: useAIStore.getState().activeSessionId || 'default-session',
        topic,
        model,
        provider: selectedModelObj?.provider,
        page_target: documentConfig.pageTarget,
        font_family: 'Times New Roman',
        heading_sizes: { h1: 24, h2: 18, h3: 14, h4: 12, body: 12, caption: 10 },
        line_spacing: documentConfig.lineSpacing,
        paragraph_spacing: documentConfig.paragraphSpacing,
        include_toc: documentConfig.includeToc,
        include_page_numbers: documentConfig.includePageNumbers,
        bibliography_style: documentConfig.bibliographyStyle || undefined,
        content_depth: documentConfig.contentDepth,
        pageSize: documentConfig.pageSize,
        orientation: documentConfig.orientation,
        margins: documentConfig.margins,
        chapters: blueprint.map(c => ({
          title: c.title,
          sections: c.sections,
          target_pages: c.target_pages
        }))
      }

      const response = await wordAPI.agentPrepareStream(payload, abortControllerRef.current.signal)
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      if (!reader) throw new Error('No streaming reader available.')

      // Keep track of sections mapped to their visual HTML — built incrementally
      let accumulatedHtmlParts: string[] = []
      let currentChapterHtml = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        let eventEndIndex: number
        
        while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
          const eventBlock = buffer.slice(0, eventEndIndex)
          buffer = buffer.slice(eventEndIndex + 2)

          const lines = eventBlock.split('\n')
          for (const line of lines) {
            const event = parseSSEData(line)
            if (!event) continue

            switch (event.type) {
              case 'phase':
                setCompositionPhase(event.phase)
                setCompositionMessage(event.message || '')
                break
              case 'facts':
              case 'research_done':
                if (event.sources) setSources(event.sources)
                break
              case 'chapter_start':
                // Start a new chapter accumulation
                if (currentChapterHtml) {
                  currentChapterHtml += '<div class="page-break"></div>'
                  accumulatedHtmlParts.push(currentChapterHtml)
                }
                currentChapterHtml = ''
                break
              case 'section_start':
                setCompositionMessage(`Drafting Chapter ${(event.chapter_index || 0) + 1}: ${event.section_title || 'Section'}...`)
                break
              case 'section_complete':
              case 'section_done':
                // Add to generated content and accumulate HTML
                addGeneratedSection({
                  chapterIndex: event.chapter_index || 0,
                  sectionIndex: event.section_index || 0,
                  sectionTitle: event.section_title || 'Section',
                  html: event.html,
                  status: 'complete'
                })
                setCompositionProgress(event.progress || 50)
                if (event.html) {
                  currentChapterHtml += event.html
                }
                break
              case 'chapter_complete':
                if (currentChapterHtml) {
                  currentChapterHtml += '<div class="page-break"></div>'
                  accumulatedHtmlParts.push(currentChapterHtml)
                  currentChapterHtml = ''
                }
                break
              case 'title_page':
                if (event.html) {
                  accumulatedHtmlParts.unshift(event.html)
                }
                break
              case 'done':
                setCompositionPhase('done')
                setCompositionProgress(100)
                setCompositionMessage('Document fully composed!')
                
                let finalContent = event.content_html || ''
                if (!finalContent || finalContent.trim().length < 50) {
                  if (currentChapterHtml) {
                    accumulatedHtmlParts.push(currentChapterHtml)
                    currentChapterHtml = ''
                  }
                  finalContent = accumulatedHtmlParts.join('\n')
                }
                
                if (finalContent && finalContent.trim().length > 0) {
                  setFinalHtml(finalContent, event.word_count || 0, event.estimated_pages || 1)
                  
                  // Inject content directly into visual editor
                  const path = useEditorStore.getState().activeTabPath
                  if (path) {
                    useEditorStore.getState().updateContent(path, finalContent)
                    const editorEl = document.querySelector('.word-page')
                    if (editorEl) {
                      editorEl.innerHTML = finalContent
                    }
                    window.dispatchEvent(new CustomEvent('editor:contentInjected'))

                    // 💾 Auto-save generated response to workspace disk as .docx
                    if (path.endsWith('.docx')) {
                      try {
                        await wordAPI.saveLocal({
                          title: topic || 'Document',
                          content_html: finalContent,
                          pageSize: documentConfig.pageSize || 'A4',
                          orientation: documentConfig.orientation || 'portrait',
                          margins: documentConfig.margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
                          fontName: 'Times New Roman',
                          fontSize: '12pt'
                        }, path)
                        useEditorStore.getState().markSaved(path)
                        showToast(`Document injected & saved to workspace disk (.docx)!`, 'success')
                      } catch {
                        showToast(`Document injected! ${event.word_count || 'N/A'} words, ~${event.estimated_pages || 'N/A'} pages`, 'success')
                      }
                    } else {
                      showToast(`Document injected! ${event.word_count || 'N/A'} words, ~${event.estimated_pages || 'N/A'} pages`, 'success')
                    }
                  }
                } else {
                  showToast('Composition completed but no content was generated.', 'warning')
                }
                setComposing(false)
                break
              case 'error':
                setCompositionMessage(`Error: ${event.content}`)
                setComposing(false)
                break
            }
          }
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        setCompositionMessage('Drafting cancelled.')
      } else {
        setCompositionMessage(`Error drafting: ${e.message || e}`)
      }
      setComposing(false)
    }
  }

  // Blueprint Editor helpers
  const handleAddChapter = () => {
    if (newChapterTitle.trim()) {
      addChapter({
        title: newChapterTitle.trim(),
        sections: [],
        target_pages: 2
      })
      setNewChapterTitle('')
    }
  }

  const handleMoveChapter = (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= blueprint.length) return
    const newBlueprint = [...blueprint]
    const temp = newBlueprint[idx]
    newBlueprint[idx] = newBlueprint[targetIdx]
    newBlueprint[targetIdx] = temp
    setBlueprint(newBlueprint)
  }

  const handleAddSection = (chapterIdx: number) => {
    const text = newSectionTexts[chapterIdx]
    if (text && text.trim()) {
      addSectionToChapter(chapterIdx, text.trim())
      setNewSectionTexts(prev => ({ ...prev, [chapterIdx]: '' }))
    }
  }

  // Calculate sum of blueprint chapter page targets
  const totalBlueprintPages = blueprint.reduce((acc, c) => acc + c.target_pages, 0)

  return (
    <div className="agent-prep" style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--panel-bg)', borderLeft: '1px solid var(--border)', minHeight: 0 }}>
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}

      {/* Header */}

      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={16} className="text-accent animate-pulse" />
          <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: 0.5 }}>DOCUMENT COMPOSITION AGENT</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={toggleAgentMode}
            title={agentMode === 'serverless' ? 'Mode: Serverless (100% Client-Side Local AI Engine). Click to switch to FastAPI Backend.' : 'Mode: FastAPI Backend API Server. Click to switch to Serverless.'}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 12,
              fontSize: 10, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border)',
              background: agentMode === 'serverless' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(99, 102, 241, 0.15)',
              color: agentMode === 'serverless' ? '#22c55e' : '#818cf8',
              transition: 'all 0.2s'
            }}
          >
            <Zap size={11} />
            {agentMode === 'serverless' ? 'Serverless' : 'FastAPI Backend'}
          </button>

          <button 
            onClick={() => setShowTypePreview(!showTypePreview)}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }}
            title="Show Typography Hierarchy"
          >
            <Type size={14} />
            <span>Styles</span>
          </button>
        </div>
      </div>

      <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        
        {/* Typography Preview Panel */}
        {showTypePreview && (
          <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)' }}>TYPOGRAPHY SYSTEM (Times New Roman Enforced)</span>
            <div style={{ padding: 8, background: '#fff', border: '1px solid #ddd', borderRadius: 4, color: '#111', fontFamily: '"Times New Roman", Georgia, serif', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <span style={{ fontSize: 9, color: '#888', display: 'block', fontFamily: 'sans-serif' }}>Title (H1) — 24pt Bold</span>
                <span style={{ fontSize: '24pt', fontWeight: 700, lineHeight: 1.2 }}>Document Title</span>
              </div>
              <div style={{ borderTop: '1px solid #eee', paddingTop: 6 }}>
                <span style={{ fontSize: 9, color: '#888', display: 'block', fontFamily: 'sans-serif' }}>Heading 2 — 18pt Bold</span>
                <span style={{ fontSize: '18pt', fontWeight: 700 }}>1. Chapter Heading</span>
              </div>
              <div style={{ borderTop: '1px solid #eee', paddingTop: 6 }}>
                <span style={{ fontSize: 9, color: '#888', display: 'block', fontFamily: 'sans-serif' }}>Heading 3 — 14pt Bold</span>
                <span style={{ fontSize: '14pt', fontWeight: 700 }}>1.1 Section Heading</span>
              </div>
              <div style={{ borderTop: '1px solid #eee', paddingTop: 6 }}>
                <span style={{ fontSize: 9, color: '#888', display: 'block', fontFamily: 'sans-serif' }}>Heading 4 — 12pt Bold Italic</span>
                <span style={{ fontSize: '12pt', fontWeight: 700, fontStyle: 'italic' }}>1.1.1 Subsection Heading</span>
              </div>
              <div style={{ borderTop: '1px solid #eee', paddingTop: 6 }}>
                <span style={{ fontSize: 9, color: '#888', display: 'block', fontFamily: 'sans-serif' }}>Body Text — 12pt Regular (1.5x Spacing)</span>
                <p style={{ fontSize: '12pt', lineHeight: 1.5, margin: 0 }}>This is standard body text in Times New Roman. The line spacing is 1.5 with 12pt paragraph space after.</p>
              </div>
            </div>
          </div>
        )}

        {/* References Grounding upload zone */}
        <div 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            border: isDragging ? '2px dashed var(--accent)' : '1px dashed var(--border)',
            background: isDragging ? 'var(--accent-muted)' : 'var(--bg-input)',
            borderRadius: 'var(--radius-md)', padding: '12px 8px', textAlign: 'center',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            cursor: 'pointer', transition: 'all var(--transition-fast)', flexShrink: 0
          }}
        >
          {isUploading ? (
            <RefreshCw size={18} className="animate-spin text-accent" />
          ) : (
            <Upload size={18} style={{ color: isDragging ? 'var(--accent)' : 'var(--text-tertiary)' }} />
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 10, fontWeight: 600 }}>Grounding Context Docs</span>
            <span style={{ fontSize: 8, color: 'var(--text-tertiary)' }}>Drag PDF/DOCX here to index for RAG</span>
          </div>
        </div>

        {/* 1. TOPIC & MODEL SETTINGS */}
        {!isComposing && !finalHtml && (
          <>
            <div style={{ flexShrink: 0 }}>
              <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>DOCUMENT TOPIC</label>
              <input 
                type="text" 
                placeholder="e.g. Electric Vehicle Industry Outlook 2026..."
                value={topic}
                onChange={e => setTopic(e.target.value)}
                style={{
                  width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)', padding: '8px 12px', fontSize: 12,
                  color: 'var(--text-primary)', outline: 'none'
                }}
              />
            </div>

            {/* Presets and Config section */}
            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden', flexShrink: 0 }}>
              <div 
                onClick={() => setConfigCollapsed(!configCollapsed)}
                style={{ background: 'var(--bg-secondary)', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Settings size={13} style={{ color: 'var(--text-secondary)' }} />
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)' }}>LAYOUT & PRESET CONFIG</span>
                </div>
                {configCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              </div>

              {!configCollapsed && (
                <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border-subtle)' }}>
                  {/* Preset Selector */}
                  <div>
                    <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>DOCUMENT PRESET</label>
                    <select
                      value={documentPreset}
                      onChange={e => setPreset(e.target.value)}
                      style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)' }}
                    >
                      <option value="custom">Custom Format</option>
                      {Object.keys(presets).map(p => (
                        <option key={p} value={p}>{presets[p].name}</option>
                      ))}
                    </select>
                    {documentPreset !== 'custom' && presets[documentPreset] && (
                      <span style={{ fontSize: 9, color: 'var(--text-tertiary)', marginTop: 2, display: 'block' }}>
                        {presets[documentPreset].description}
                      </span>
                    )}
                  </div>

                  {/* Target Page slider & number input */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 9, fontWeight: 600, marginBottom: 3 }}>
                      <span>PAGE TARGET</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input 
                          type="number"
                          min="1"
                          max="500"
                          value={documentConfig.pageTarget}
                          onChange={e => updateConfig({ pageTarget: Math.max(1, parseInt(e.target.value) || 1) })}
                          style={{
                            width: 45,
                            padding: '2px 4px',
                            fontSize: 10,
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border)',
                            backgroundColor: 'var(--bg-input)',
                            color: 'var(--text-primary)',
                            textAlign: 'center'
                          }}
                        />
                        <span className="text-accent" style={{ fontSize: 9 }}>Pages</span>
                      </div>
                    </div>
                    <input 
                      type="range" 
                      min="1" 
                      max="100" 
                      step="1"
                      value={documentConfig.pageTarget}
                      onChange={e => updateConfig({ pageTarget: parseInt(e.target.value) || 1 })}
                      style={{ width: '100%' }}
                    />
                  </div>

                  {/* Content depth */}
                  <div>
                    <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>GENERATION DEPTH</label>
                    <select
                      value={documentConfig.contentDepth}
                      onChange={e => updateConfig({ contentDepth: e.target.value as any })}
                      style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)' }}
                    >
                      <option value="brief">Brief Overview (Speed Optimized)</option>
                      <option value="standard">Standard Depth</option>
                      <option value="comprehensive">Comprehensive Study (Detailed)</option>
                      <option value="exhaustive">Exhaustive Composition (Max Pages)</option>
                    </select>
                  </div>

                  {/* Bibliography style */}
                  <div>
                    <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 3 }}>BIBLIOGRAPHY CITATIONS</label>
                    <select
                      value={documentConfig.bibliographyStyle}
                      onChange={e => updateConfig({ bibliographyStyle: e.target.value })}
                      style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)' }}
                    >
                      <option value="">None</option>
                      <option value="APA">APA Citation Format</option>
                      <option value="MLA">MLA Citation Format</option>
                      <option value="Chicago">Chicago citation format</option>
                    </select>
                  </div>

                  {/* Toggles */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={documentConfig.includeToc} 
                        onChange={e => updateConfig({ includeToc: e.target.checked })} 
                      />
                      <span>Auto-Generate Table of Contents</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={documentConfig.includePageNumbers} 
                        onChange={e => updateConfig({ includePageNumbers: e.target.checked })} 
                      />
                      <span>Include Page Numbers in Footers</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Model Selection */}
            <div style={{ flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <label style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)' }}>AI MODEL</label>
                <button
                  onClick={() => setShowModelManager(true)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <Sliders size={11} /> Manage Models
                </button>
              </div>
              <select 
                value={model}
                onChange={e => setModel(e.target.value)}
                style={{
                  width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)', padding: '8px 12px', fontSize: 12,
                  color: 'var(--text-primary)', outline: 'none'
                }}
              >
                {availableModels.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.provider})
                  </option>
                ))}
              </select>
            </div>


            {blueprint.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 10px', fontSize: 10, color: 'var(--text-secondary)' }}>
                  ✨ <b>Auto-Chapter Mode:</b> Agent will automatically synthesize chapters & sections based on topic & settings.
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button 
                    onClick={handleGenerateBlueprint}
                    style={{
                      flex: 1, background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)',
                      fontWeight: 600, borderRadius: 'var(--radius-md)', padding: '8px 10px', fontSize: 11,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer'
                    }}
                  >
                    <Settings size={13} /> Design Custom Blueprint
                  </button>

                  <button 
                    onClick={handleComposeDocument}
                    style={{
                      flex: 1.5, background: 'var(--accent)', color: 'white', fontWeight: 600,
                      borderRadius: 'var(--radius-md)', padding: '8px 10px', fontSize: 11,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, border: 'none', cursor: 'pointer'
                    }}
                  >
                    <Play size={13} /> Compose (Auto-Chapters)
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* 2. BLUEPRINT EDITOR (If blueprint exists but document not composed) */}
        {!isComposing && blueprint.length > 0 && !finalHtml && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>DOCUMENT BLUEPRINT EDITOR</span>
              <button 
                onClick={() => setBlueprint([])} 
                style={{ fontSize: 9, color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
              >
                Clear All (Auto-Chapters)
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 350, overflowY: 'auto', paddingRight: 4 }}>
              {blueprint.map((chapter, chIdx) => (
                <div 
                  key={chIdx} 
                  style={{
                    border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-secondary)', padding: 10, display: 'flex', flexDirection: 'column', gap: 6
                  }}
                >
                  {/* Chapter Header */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)' }}>CH {chIdx + 1}</span>
                    <input 
                      type="text" 
                      value={chapter.title}
                      onChange={e => updateChapter(chIdx, { title: e.target.value })}
                      style={{ flex: 1, background: 'transparent', border: 'none', borderBottom: '1px solid transparent', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}
                      onFocus={e => e.target.style.borderBottom = '1px solid var(--accent)'}
                      onBlur={e => e.target.style.borderBottom = '1px solid transparent'}
                    />
                    
                    {/* Chapter Page Target */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <input 
                        type="number" 
                        value={chapter.target_pages}
                        onChange={e => updateChapter(chIdx, { target_pages: parseInt(e.target.value) || 1 })}
                        style={{ width: 30, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 2, fontSize: 10, textAlign: 'center', color: 'var(--text-primary)' }}
                      />
                      <span style={{ fontSize: 8, color: 'var(--text-tertiary)' }}>pgs</span>
                    </div>

                    <button onClick={() => handleMoveChapter(chIdx, 'up')} disabled={chIdx === 0} style={{ color: 'var(--text-tertiary)', background: 'none', border: 'none' }}><ArrowUp size={12} /></button>
                    <button onClick={() => handleMoveChapter(chIdx, 'down')} disabled={chIdx === blueprint.length - 1} style={{ color: 'var(--text-tertiary)', background: 'none', border: 'none' }}><ArrowDown size={12} /></button>
                    <button onClick={() => removeChapter(chIdx)} style={{ color: 'var(--error)', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={12} /></button>
                  </div>

                  {/* Nested Sections list */}
                  <div style={{ paddingLeft: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {chapter.sections.map((sec, secIdx) => (
                      <div key={secIdx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-input)', padding: '3px 6px', borderRadius: 2, fontSize: 10 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>{chIdx + 1}.{secIdx + 1} {sec}</span>
                        <button onClick={() => removeSectionFromChapter(chIdx, secIdx)} style={{ color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={10} /></button>
                      </div>
                    ))}

                    {/* Add Section Input */}
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                      <input 
                        type="text" 
                        placeholder="Add section..."
                        value={newSectionTexts[chIdx] || ''}
                        onChange={e => setNewSectionTexts(prev => ({ ...prev, [chIdx]: e.target.value }))}
                        onKeyDown={e => e.key === 'Enter' && handleAddSection(chIdx)}
                        style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 3, padding: '2px 6px', fontSize: 9, color: 'var(--text-primary)', outline: 'none' }}
                      />
                      <button 
                        onClick={() => handleAddSection(chIdx)}
                        style={{ padding: '2px 8px', fontSize: 9, background: 'var(--bg-hover)', border: '1px solid var(--border-subtle)', borderRadius: 3, cursor: 'pointer' }}
                      >+ Add</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Chapter Form */}
            <div style={{ display: 'flex', gap: 6 }}>
              <input 
                type="text" 
                placeholder="New Chapter Title..."
                value={newChapterTitle}
                onChange={e => setNewChapterTitle(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddChapter()}
                style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 8px', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }}
              />
              <button 
                onClick={handleAddChapter}
                style={{ background: 'var(--bg-hover)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 10px', fontSize: 11, cursor: 'pointer' }}
              >+ Chapter</button>
            </div>

            {/* Target vs Blueprint pages alert */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '6px 10px', borderRadius: 4 }}>
              <span>Total Blueprint Target: <b>{totalBlueprintPages} Pages</b></span>
              <span>Doc Config Target: <b>{documentConfig.pageTarget} Pages</b></span>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button 
                onClick={resetBlueprint}
                style={{ flex: 1, padding: 8, fontSize: 11, background: 'var(--bg-hover)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}
              >
                Reset Setup
              </button>
              
              <button 
                onClick={handleComposeDocument}
                style={{ flex: 2, padding: 8, fontSize: 11, background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 600, cursor: 'pointer' }}
              >
                <Play size={12} /> Compose Document
              </button>
            </div>
          </div>
        )}

        {/* 3. LIVE COMPOSITION PROGRESS */}
        {isComposing && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', padding: 14, borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <RefreshCw size={14} className="animate-spin text-accent" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>AI AGENT COMPOSING DOCUMENT</span>
            </div>

            {/* Current Phase */}
            <div style={{ fontSize: 11, display: 'flex', justifyContent: 'space-between' }}>
              <span>Current Phase: <b style={{ textTransform: 'capitalize' }}>{compositionPhase}</b></span>
              <span className="text-accent">{compositionProgress}%</span>
            </div>

            {/* Progress bar */}
            <div style={{ height: 6, width: '100%', background: 'var(--border-subtle)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${compositionProgress}%`, background: 'var(--accent)', transition: 'width 0.3s ease' }} />
            </div>

            <p style={{ fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.4, margin: 0 }}>
              {compositionMessage}
            </p>

            {/* Sources visualizer */}
            {compositionSources.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-tertiary)' }}>GROUNDED RESEARCH SOURCES ({compositionSources.length})</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 80, overflowY: 'auto' }}>
                  {compositionSources.map((src, i) => (
                    <a 
                      key={i} 
                      href={src.url || '#'} 
                      target="_blank" 
                      rel="noreferrer"
                      style={{ background: 'var(--accent-muted)', color: 'var(--accent)', fontSize: 8, textDecoration: 'none', padding: '2px 6px', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 3 }}
                    >
                      <BookOpen size={8} />
                      <span>{src.title ? src.title.slice(0, 15) : 'Source'} [{src.id}]</span>
                      <ExternalLink size={6} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <button 
              onClick={cancelGeneration}
              style={{ background: 'var(--error)', color: 'white', border: 'none', borderRadius: 'var(--radius-sm)', padding: '6px 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer', marginTop: 4 }}
            >
              Cancel Composition
            </button>
          </div>
        )}

        {/* 4. POST-COMPOSITION REPORT */}
        {!isComposing && finalHtml && (
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--success)', padding: 14, borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--success)' }}>
              <CheckCircle size={16} />
              <span style={{ fontSize: 11, fontWeight: 700 }}>COMPOSITION COMPLETE</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Word Count:</span>
                <b style={{ color: 'var(--text-primary)' }}>{wordCount} Words</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Estimated Pages:</span>
                <b style={{ color: 'var(--text-primary)' }}>{estimatedPages} Pages (Times New Roman)</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Chapters Generated:</span>
                <b style={{ color: 'var(--text-primary)' }}>{blueprint.length} Chapters</b>
              </div>
            </div>

            <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />

            <div style={{ display: 'flex', gap: 8 }}>
              <button 
                onClick={resetComposition}
                style={{ flex: 1, padding: '6px 10px', fontSize: 11, background: 'var(--bg-hover)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
              >
                Clear
              </button>
              
              <button 
                onClick={() => {
                  resetBlueprint()
                  resetComposition()
                  setTopic('')
                }}
                style={{ flex: 2, padding: '6px 10px', fontSize: 11, background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 'var(--radius-sm)', fontWeight: 600, cursor: 'pointer' }}
              >
                Compose Another
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
