import { useState, useEffect, useRef } from 'react'
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Palette, Highlighter, Save, Grid, Sparkles, Columns,
  Type, ChevronDown, Check, Edit3, Trash2, Plus, Image as ImageIcon, Heading,
  FileText, Layout, Eye, BookOpen, Compass, ChevronLeft, ChevronRight, Settings,
  FileUp, PlusCircle, Undo, Redo, Search, Printer, MessageSquare, Send, RefreshCw, Loader2, X, Zap, Sliders
} from 'lucide-react'

import { wordAPI, RefineDocumentRequest } from '../../services/wordService'
import { cleanWordHtml } from '../../services/serverlessDocxEngine'
import { apiClient } from '../../services/apiClient'
import { AdvancedCustomizerModal } from './AdvancedCustomizerModal'


import { useFileStore } from '../../stores/fileStore'
import { useEditorStore } from '../../stores/editorStore'
import { useWordDocStore } from '../../stores/wordDocStore'
import { useUIStore } from '../../stores/uiStore'
import { useAIStore } from '../../stores/aiStore'
import { showToast } from '../../utils/toast'

interface WordEditorProps {
  filePath: string
  initialContent: string
}

export function WordEditor({ filePath, initialContent }: WordEditorProps) {
  const { refreshTree } = useFileStore()
  const { updateContent, markSaved } = useEditorStore()

  // Zustand Store for Document configuration
  const {
    documentConfig,
    documentPreset,
    presets,
    setPreset,
    updateConfig,
    userQuery,
    setUserQuery,
    isRefining,
    setIsRefining,
    queryHistory,
    addQueryToHistory,
    fontFamily
  } = useWordDocStore()

  const [showAiDrawer, setShowAiDrawer] = useState(false)
  const [refineStatus, setRefineStatus] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  // Ensure Document Blueprint Editor is immediately populated on file open
  useEffect(() => {
    const { blueprint, setPreset } = useWordDocStore.getState()
    if (!blueprint || blueprint.length === 0) {
      setPreset('academic')
    }
  }, [filePath])

  const handleRefineDocument = async (customQuery?: string) => {
    const queryToUse = customQuery || userQuery
    if (!queryToUse.trim()) {
      showToast('Please enter a follow-up query', 'warning')
      return
    }

    setRefineStatus('Initializing AI document refinement agent...')
    if (abortRef.current) abortRef.current.abort()
    abortRef.current = new AbortController()

    setIsRefining(true)

    try {
      const currentHtml = editorRef.current?.innerHTML || contentHtmlRef.current || ''
      const selection = window.getSelection()?.toString().trim() || ''

      const currentModel = useAIStore.getState().model
      const availableModels = useAIStore.getState().availableModels
      const selectedModelObj = availableModels.find((m: any) => m.id === currentModel)

      const data: RefineDocumentRequest = {
        session_id: 'default-session',
        document_title: title,
        content_html: currentHtml,
        query: queryToUse.trim(),
        selected_html: selection || undefined,
        model: currentModel,
        provider: selectedModelObj?.provider,
        include_diagrams: true
      }

      const response = await wordAPI.refineDocumentStream(data, abortRef.current.signal)
      if (!response.ok) throw new Error(`Server returned HTTP ${response.status}`)

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      if (!reader) throw new Error('No streaming reader available')

      const { parseSSEData } = await import('../../utils/streamingParser')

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
              case 'thought':
                setRefineStatus(event.content || '')
                break
              case 'done':
                setRefineStatus('Document refined successfully!')
                setIsRefining(false)
                addQueryToHistory(queryToUse)
                setUserQuery('')

                if (event.content_html) {
                  contentHtmlRef.current = event.content_html
                  if (editorRef.current) {
                    editorRef.current.innerHTML = event.content_html
                  }
                  if (event.title) {
                    setTitle(event.title)
                  }
                  updateCounts()
                  parseOutline()
                  updateContent(filePath, event.content_html, false)
                  markSaved(filePath)


                  // 💾 Auto-save generated AI update directly to workspace .docx disk file
                  if (filePath && filePath.endsWith('.docx')) {
                    try {
                      await wordAPI.saveLocal({
                        title: title || 'Document',
                        content_html: event.content_html,
                        pageSize: documentConfig.pageSize || 'A4',
                        orientation: documentConfig.orientation || 'portrait',
                        margins: documentConfig.margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
                        fontName: fontFamily || 'Times New Roman',
                        fontSize: '12pt'
                      }, filePath)
                      markSaved(filePath)
                      showToast('Document refined & saved to workspace disk (.docx)!', 'success')
                    } catch {
                      showToast('Document updated by AI!', 'success')
                    }
                  } else {
                    showToast('Document updated by AI!', 'success')
                  }
                }
                break
            }
          }
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        setRefineStatus('Refinement cancelled.')
      } else {
        setRefineStatus(`Error: ${e.message || e}`)
        showToast(e.message || 'Failed to refine document', 'error')
      }
    } finally {
      setIsRefining(false)
    }
  }

  // Tab state: 'home' | 'insert' | 'layout' | 'document'
  const [activeTab, setActiveTab] = useState<'home' | 'insert' | 'layout' | 'document'>('home')

  // Edit Mode vs Paginated Real Page Preview Mode (Default to real page preview format)
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('preview')


  // Zoom level (50% to 150%)
  const [zoom, setZoom] = useState<number>(100)

  // Document Watermark (None | DRAFT | CONFIDENTIAL etc.)
  const [watermark, setWatermark] = useState<string>('')

  // Word Count Goal (0 = disabled)
  const [wordGoal, setWordGoal] = useState<number>(0)

  // Find & Replace panel visibility and state
  const [showFindReplace, setShowFindReplace] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [matchCase, setMatchCase] = useState(false)

  // Color picker dropdown visibility
  const [showColorDropdown, setShowColorDropdown] = useState<'text' | 'highlight' | null>(null)

  // Advanced Customizer Modal State
  const [showAdvancedCustomizer, setShowAdvancedCustomizer] = useState(false)

  // Persisted HTML content ref — survives edit/preview mode switches
  const contentHtmlRef = useRef<string>(initialContent || '')

  // Layout states synced to store where applicable
  const [pageSize, setLocalPageSize] = useState<'A4' | 'letter' | 'legal'>('A4')
  const [orientation, setLocalOrientation] = useState<'portrait' | 'landscape'>('portrait')
  const [marginPreset, setMarginPreset] = useState<'normal' | 'narrow' | 'moderate' | 'wide'>('normal')
  const [margins, setLocalMargins] = useState({ top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 })
  const [title, setTitle] = useState(filePath.split(/[/\\]/).pop()?.replace(/\.(docx|docjson)$/, '') || 'Document')

  // Header & Footer
  const [headerText, setHeaderText] = useState('Content Recommendation AI Document Header')
  const [footerText, setFooterText] = useState('Content Recommendation AI Studio')
  const [isEditingHeader, setIsEditingHeader] = useState(false)
  const [isEditingFooter, setIsEditingFooter] = useState(false)

  // Outline Navigation Panel State
  const [outlineVisible, setOutlineVisible] = useState(true)
  const [headings, setHeadings] = useState<Array<{ text: string; level: number; id: string }>>([])

  // Context Menu State (AI selection help)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; text: string } | null>(null)
  
  // Ghost Text Autocomplete State
  const [ghostText, setGhostText] = useState('')
  const autocompleteTimeoutRef = useRef<any>(null)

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

  // AI Diagram Modal
  const [showDiagramModal, setShowDiagramModal] = useState(false)
  const [diagramPrompt, setDiagramPrompt] = useState('')
  const [isGeneratingDiagram, setIsGeneratingDiagram] = useState(false)

  // Editor Ref
  const editorRef = useRef<HTMLDivElement>(null)

  // Status metrics
  const [wordCount, setWordCount] = useState(0)
  const [charCount, setCharCount] = useState(0)
  const [estimatedPages, setEstimatedPages] = useState(1)
  const [isSaving, setIsSaving] = useState(false)
  const [isImporting, setIsImporting] = useState(false)

  // Load and Parse Document if binary .docx
  useEffect(() => {
    const loadDocument = async () => {
      const lower = filePath.toLowerCase()
      if (lower.endsWith('.docx') || lower.endsWith('.doc') || lower.endsWith('.docjson')) {
        setIsImporting(true)
        try {
          // Check cached store content or initialContent first
          const existingStoreHtml = useEditorStore.getState().openTabs.find(t => t.path === filePath)?.content || initialContent

          const res = await wordAPI.importDocx(undefined, filePath)
          const cleanHtml = res.content_html || existingStoreHtml || '<p>Start typing your document here...</p>'

          contentHtmlRef.current = cleanHtml
          if (editorRef.current) {
            editorRef.current.innerHTML = cleanHtml
          }

          if (res.page_settings) {
            if (res.page_settings.pageSize) {
              setLocalPageSize(res.page_settings.pageSize)
              updateConfig({ pageSize: res.page_settings.pageSize })
            }
            if (res.page_settings.orientation) {
              setLocalOrientation(res.page_settings.orientation)
              updateConfig({ orientation: res.page_settings.orientation })
            }
            if (res.page_settings.margins) {
              setLocalMargins(res.page_settings.margins)
              updateConfig({ margins: res.page_settings.margins })
              const m = res.page_settings.margins
              if (m.top === 1.0 && m.left === 1.0) setMarginPreset('normal')
              else if (m.top === 0.5 && m.left === 0.5) setMarginPreset('narrow')
              else if (m.top === 0.75 && m.left === 0.75) setMarginPreset('moderate')
              else if (m.top === 1.5 && m.left === 1.5) setMarginPreset('wide')
            }
          }

          if (cleanHtml) {
            updateContent(filePath, cleanHtml, false)
          }
          markSaved(filePath)

        } catch (e: any) {
          showToast(`Failed to parse .docx: ${e.message || e}`, 'error')
        } finally {
          setIsImporting(false)
        }
      } else {
        const init = contentHtmlRef.current || initialContent || '<p>Start typing your document here...</p>'
        contentHtmlRef.current = init
        if (editorRef.current) {
          editorRef.current.innerHTML = init
        }
      }
      updateCounts()
      parseOutline()
    }
    
    loadDocument()
  }, [filePath])


  // Listener for composition injections
  useEffect(() => {
    const handleInjected = () => {
      // After composition injection, capture the HTML into our persistent ref
      if (editorRef.current) {
        contentHtmlRef.current = editorRef.current.innerHTML
      } else {
        // editor is in preview mode, read from store
        const storeHtml = useWordDocStore.getState().finalHtml
        if (storeHtml) contentHtmlRef.current = storeHtml
      }
      updateCounts()
      parseOutline()
    }
    window.addEventListener('editor:contentInjected', handleInjected)
    return () => window.removeEventListener('editor:contentInjected', handleInjected)
  }, [])

  // Click outside to close context menu
  useEffect(() => {
    const handleOutsideClick = () => {
      setCtxMenu(null)
    }
    document.addEventListener('click', handleOutsideClick)
    return () => document.removeEventListener('click', handleOutsideClick)
  }, [])

  // Sync margins preset with store changes
  useEffect(() => {
    if (presets[documentPreset]) {
      const p = presets[documentPreset]
      setLocalMargins(p.margins)
      setLocalPageSize(p.margins.left === 1.25 ? 'letter' : 'A4')
      setLocalOrientation('portrait')
    }
  }, [documentPreset, presets])

  // Count words & characters — works from editorRef or contentHtmlRef
  const updateCounts = () => {
    let text = ''
    if (editorRef.current) {
      text = editorRef.current.innerText || ''
    } else if (contentHtmlRef.current) {
      // Parse from stored HTML when editor is unmounted (preview mode)
      const tmp = document.createElement('div')
      tmp.innerHTML = contentHtmlRef.current
      text = tmp.innerText || ''
    }
    setCharCount(text.length)
    const words = text.trim().split(/\s+/).filter(w => w.length > 0)
    setWordCount(words.length)

    // Estimate page sheets
    const html = editorRef.current?.innerHTML || contentHtmlRef.current || ''
    const pageBreakCount = (html.match(/class="page-break"/g) || []).length
    const pages = Math.max(1, Math.ceil(words.length / 300) + pageBreakCount)
    setEstimatedPages(pages)
  }

  // Parse document outline — works from editorRef or contentHtmlRef
  const parseOutline = () => {
    let container: HTMLElement | null = editorRef.current
    if (!container && contentHtmlRef.current) {
      container = document.createElement('div')
      container.innerHTML = contentHtmlRef.current
    }
    if (!container) return
    const headingEls = container.querySelectorAll('h1, h2, h3, h4')
    const list: Array<{ text: string; level: number; id: string }> = []
    headingEls.forEach((el: any, index) => {
      if (!el.id) {
        el.id = `heading-outline-${index}`
      }
      const tag = el.tagName.toLowerCase()
      let lvl = 1
      if (tag === 'h2') lvl = 2
      else if (tag === 'h3') lvl = 3
      else if (tag === 'h4') lvl = 4

      list.push({
        text: el.innerText || el.textContent || 'Untitled Heading',
        level: lvl,
        id: el.id
      })
    })
    setHeadings(list)
  }

  // Jump to heading from sidebar
  const jumpToHeading = (id: string) => {
    const el = editorRef.current?.querySelector(`#${id}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  // Handle margins preset change
  const handleMarginPresetChange = (preset: 'normal' | 'narrow' | 'moderate' | 'wide') => {
    setMarginPreset(preset)
    let newM = { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 }
    if (preset === 'narrow') newM = { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 }
    else if (preset === 'moderate') newM = { top: 0.75, bottom: 0.75, left: 0.75, right: 0.75 }
    else if (preset === 'wide') newM = { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 }
    setLocalMargins(newM)
    updateConfig({ margins: newM })
  }

  // Execute native rich text edit formatting commands
  const execFormat = (command: string, value: string = '') => {
    document.execCommand(command, false, value)
    if (editorRef.current) {
      updateContent(filePath, editorRef.current.innerHTML)
    }
    updateCounts()
    parseOutline()
  }

  // Style block formatter (H1-H4, Paragraph)
  const applyStyle = (tag: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'caption') => {
    if (tag === 'caption') {
      const selection = window.getSelection()
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0)
        const span = document.createElement('span')
        span.className = 'word-caption'
        span.style.fontFamily = 'Times New Roman'
        span.style.fontSize = '10pt'
        span.style.color = '#555555'
        try {
          range.surroundContents(span)
        } catch {
          execFormat('fontSize', '2')
        }
      }
    } else {
      execFormat('formatBlock', `<${tag}>`)
    }
  }

  // Insert Page Break helper
  const insertPageBreak = () => {
    execFormat(
      'insertHTML',
      '<div class="page-break" style="page-break-after: always; border-top: 2px dashed var(--accent); margin: 24px 0; padding: 8px 0; text-align: center; font-family: sans-serif; font-size: 10px; color: var(--accent); user-select: none;" contenteditable="false">--- PAGE BREAK ---</div><p></p>'
    )
  }

  // Table Insertion helper
  const insertTable = (rows: number = 3, cols: number = 3) => {
    let html = '<table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-family: \'Times New Roman\', serif;" border="1">'
    for (let r = 0; r < rows; r++) {
      html += '<tr>'
      for (let c = 0; c < cols; c++) {
        html += '<td style="border: 1px solid #ddd; padding: 8px; min-width: 40px; font-family: \'Times New Roman\', serif; font-size: 12pt;">Cell</td>'
      }
      html += '</tr>'
    }
    html += '</table><p></p>'
    execFormat('insertHTML', html)
  }

  // Table of Contents generator
  const generateTOC = () => {
    if (!editorRef.current) return
    const headingEls = editorRef.current.querySelectorAll('h1, h2, h3')
    if (headingEls.length === 0) {
      showToast('No headings (h1, h2, h3) found in document to build Table of Contents.', 'warning')
      return
    }

    let tocHtml = '<div class="word-toc" style="background:#f9fafb; border:1px solid #e5e7eb; padding:16px; border-radius:6px; margin-bottom:20px; font-family: \'Times New Roman\', serif;" contenteditable="false">'
    tocHtml += '<h3 style="margin-top:0; margin-bottom:10px; font-weight:bold; color:#111; font-family: \'Times New Roman\', serif; font-size: 14pt;">Table of Contents</h3>'
    tocHtml += '<ul style="list-style:none; padding-left:0; margin:0;">'
    
    headingEls.forEach((heading: any, index) => {
      const id = `toc-heading-${index}`
      heading.id = id
      
      const level = heading.tagName.toLowerCase()
      const indent = level === 'h1' ? 0 : level === 'h2' ? 16 : 32
      tocHtml += `<li style="padding-left: ${indent}px; margin-bottom: 4px; font-family: 'Times New Roman', serif;">
        <a href="#${id}" style="color: #4f46e5; text-decoration: none; font-size: 12pt; pointer-events: none;">${heading.innerText}</a>
      </li>`
    })
    
    tocHtml += '</ul></div><p></p>'
    execFormat('insertHTML', tocHtml)
    showToast('Table of Contents generated.', 'success')
  }

  // Inline AI Action trigger (rephrase, summarize, table etc.)
  const handleInlineAI = async (action: string) => {
    if (!ctxMenu) return
    setCtxMenu(null)
    const text = ctxMenu.text
    
    showToast(`AI executing ${action}...`, 'info')
    try {
      const res = await wordAPI.inlineAI(text, action)
      if (res.content) {
        execFormat('insertHTML', res.content)
        showToast('Text updated by AI', 'success')
      }
    } catch (e: any) {
      showToast(`AI execution failed: ${e.message || e}`, 'error')
    }
  }

  // Find & Replace Helpers
  const handleFindNext = (backwards = false) => {
    if (!findText) return
    // Focus the editor first if not focused
    if (editorRef.current && document.activeElement !== editorRef.current) {
      editorRef.current.focus()
    }
    // window.find(aString, aCaseSensitive, aBackwards, aWrapAround, aWholeWord, aSearchInFrames, aShowDialog)
    const found = (window as any).find(findText, matchCase, backwards, true, false, false, false)
    if (!found) {
      showToast('No matches found', 'info')
    }
  }

  const handleReplace = () => {
    if (!findText) return
    const selection = window.getSelection()
    const selectedText = selection?.toString() || ''
    
    // Check if the selection matches findText (case-sensitive or insensitive)
    const matches = matchCase 
      ? selectedText === findText 
      : selectedText.toLowerCase() === findText.toLowerCase()
      
    if (matches) {
      execFormat('insertHTML', replaceText)
      handleFindNext() // Find next one
    } else {
      handleFindNext() // Highlight first match
    }
  }

  const handleReplaceAll = () => {
    if (!findText) return
    
    // Focus editor
    if (editorRef.current) {
      editorRef.current.focus()
    }
    
    // Move cursor to start of document to start replacing from top
    const selection = window.getSelection()
    if (selection && editorRef.current) {
      const range = document.createRange()
      range.selectNodeContents(editorRef.current)
      range.collapse(true) // collapse to start
      selection.removeAllRanges()
      selection.addRange(range)
    }

    let count = 0
    let found = (window as any).find(findText, matchCase, false, true, false, false, false)
    
    while (found && count < 1000) { // Safety cap
      const currentSelection = window.getSelection()
      if (currentSelection && currentSelection.toString()) {
        execFormat('insertHTML', replaceText)
        count++
      }
      found = (window as any).find(findText, matchCase, false, true, false, false, false)
    }
    
    if (count > 0) {
      showToast(`Replaced ${count} occurrence(s).`, 'success')
      // Sync contents and outline
      if (editorRef.current) {
        contentHtmlRef.current = editorRef.current.innerHTML
      }
      updateCounts()
      parseOutline()
    } else {
      showToast('No matches found to replace.', 'info')
    }
  }

  // Autocomplete suggestions
  const triggerAutocomplete = async () => {
    if (!editorRef.current) return
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return
    
    const range = selection.getRangeAt(0)
    const container = range.startContainer
    const textContext = container.textContent || ''
    const cursorOffset = range.startOffset
    const context = textContext.slice(Math.max(0, cursorOffset - 150), cursorOffset)
    
    if (context.trim().length < 8) return
    
    try {
      const res = await wordAPI.autocomplete(context)
      if (res.suggestion && res.suggestion.trim()) {
        setGhostText(res.suggestion)
      }
    } catch {}
  }

  // Diagram Generation Modal
  const handleInsertDiagram = async () => {
    if (!diagramPrompt.trim()) return
    setIsGeneratingDiagram(true)
    try {
      const res = await wordAPI.generateDiagram(diagramPrompt)
      if (res.svg) {
        const wrapper = `<div class="word-diagram-wrap" contenteditable="false" style="display:flex; justify-content:center; padding:12px; margin:12px 0; border:1px dashed #ddd; border-radius:4px; max-width:100%; overflow:hidden;">${res.svg}</div><p></p>`
        execFormat('insertHTML', wrapper)
        setShowDiagramModal(false)
        setDiagramPrompt('')
        showToast('SVG Chart generated and inserted.', 'success')
      }
    } catch (e: any) {
      showToast(`Diagram generation failed: ${e.message || e}`, 'error')
    } finally {
      setIsGeneratingDiagram(false)
    }
  }

  // Save document
  const handleSaveDoc = async () => {
    const contentHtml = editorRef.current?.innerHTML || contentHtmlRef.current
    if (!contentHtml) {
      showToast('No content to save', 'warning')
      return
    }
    setIsSaving(true)
    
    try {
      await wordAPI.saveLocal({
        title: title || 'Document',
        content_html: contentHtml,
        pageSize: documentConfig.pageSize || pageSize || 'A4',
        orientation: documentConfig.orientation || orientation || 'portrait',
        margins: documentConfig.margins || margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
        fontName: fontFamily || 'Times New Roman',
        fontSize: '12pt'
      }, filePath)

      showToast('Document saved successfully to workspace disk!', 'success')
      contentHtmlRef.current = contentHtml
      updateContent(filePath, contentHtml, false)
      markSaved(filePath)
      refreshTree()

    } catch (err: any) {
      showToast(`Error saving: ${err.message || err}`, 'error')
    } finally {
      setIsSaving(false)
    }
  }

  // Handle clean PDF Print Export (without UI artifacts or localhost headers)
  const handlePrintPdf = () => {
    const contentHtml = editorRef.current?.innerHTML || contentHtmlRef.current || ''
    if (!contentHtml) {
      showToast('No content to print', 'warning')
      return
    }

    const printFrame = document.createElement('iframe')
    printFrame.style.position = 'fixed'
    printFrame.style.right = '0'
    printFrame.style.bottom = '0'
    printFrame.style.width = '0'
    printFrame.style.height = '0'
    printFrame.style.border = '0'
    document.body.appendChild(printFrame)

    const frameDoc = printFrame.contentWindow?.document
    if (!frameDoc) return

    const topM = documentConfig.margins?.top ?? margins.top ?? 1.0
    const rightM = documentConfig.margins?.right ?? margins.right ?? 1.0
    const bottomM = documentConfig.margins?.bottom ?? margins.bottom ?? 1.0
    const leftM = documentConfig.margins?.left ?? margins.left ?? 1.0
    const gutterM = documentConfig.gutterMargin ?? 0
    const totalLeftM = leftM + gutterM

    const font = fontFamily || 'Times New Roman'
    const lSpacing = documentConfig.lineSpacing || 1.5
    const pSpacing = documentConfig.paragraphSpacing || 12
    const indent = documentConfig.firstLineIndent ? `${documentConfig.firstLineIndent}in` : '0in'
    const c = documentConfig.customColors || {
      bodyText: '#0f172a', h1Color: '#0f172a', h2Color: '#1e293b', h3Color: '#334155', accentColor: '#3b82f6', tableHeaderBg: '#f1f5f9'
    }

    const cleanedPrintHtml = cleanWordHtml(contentHtml)

    frameDoc.open()
    frameDoc.write(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title || 'Document'}</title>
  <style>
    @page {
      size: ${documentConfig.pageSize === 'letter' ? 'letter' : 'A4'} ${documentConfig.orientation || 'portrait'};
      margin-top: ${topM}in;
      margin-bottom: ${bottomM}in;
      margin-left: ${totalLeftM}in;
      margin-right: ${rightM}in;
      @top-left { content: ""; }
      @top-right { content: ""; }
      @bottom-left { content: ""; }
      @bottom-right { content: ""; }
    }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "${font}", "Times New Roman", serif;
      font-size: 12pt;
      line-height: ${lSpacing};
      color: ${c.bodyText} !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-content {
      width: 100%;
      box-sizing: border-box;
    }
    .print-content,
    .print-content * {
      color: ${c.bodyText} !important;
    }
    h1 {
      font-size: 24pt !important;
      font-weight: 700 !important;
      line-height: 1.2 !important;
      margin-top: 18pt !important;
      margin-bottom: ${pSpacing}pt !important;
      color: ${c.h1Color} !important;
      page-break-after: avoid;
      ${documentConfig.pageBreakBeforeH1 ? 'page-break-before: always !important; break-before: page !important;' : ''}
    }

    h1, .doc-title, .doc-subtitle, p.subtitle, p.meta, p.byline, h1 + p, h1 + p + p, h1 + em, h1 + i {
      text-align: center !important;
    }
    h2 {
      font-size: 18pt !important;
      font-weight: 700 !important;
      line-height: 1.25 !important;
      margin-top: 14pt !important;
      margin-bottom: ${Math.round(pSpacing * 0.8)}pt !important;
      color: ${c.h2Color} !important;
      page-break-after: avoid;
    }
    h3 {
      font-size: 14pt !important;
      font-weight: 600 !important;
      line-height: 1.3 !important;
      margin-top: 12pt !important;
      margin-bottom: ${Math.round(pSpacing * 0.6)}pt !important;
      color: ${c.h3Color} !important;
      page-break-after: avoid;
    }
    h4 {
      font-size: 12pt !important;
      font-weight: 600 !important;
      line-height: 1.35 !important;
      margin-top: 10pt !important;
      margin-bottom: ${Math.round(pSpacing * 0.5)}pt !important;
      color: ${c.bodyText} !important;
      page-break-after: avoid;
    }
    p {
      font-size: 12pt !important;
      line-height: ${lSpacing} !important;
      margin-top: 0 !important;
      margin-bottom: ${pSpacing}pt !important;
      color: ${c.bodyText} !important;
      text-indent: ${indent};
    }
    table {
      width: 100% !important;
      border-collapse: collapse !important;
      margin: 12pt 0 !important;
      page-break-inside: avoid;
    }
    th {
      background-color: ${c.tableHeaderBg} !important;
      font-weight: bold !important;
      border: 1px solid #cbd5e1 !important;
      padding: 6pt 12pt !important;
      text-align: left !important;
      color: ${c.bodyText} !important;
    }
    td {
      border: 1px solid #e2e8f0 !important;
      padding: 6pt 12pt !important;
      color: ${c.bodyText} !important;
    }
    ul { list-style-type: disc !important; padding-left: 24pt !important; margin-bottom: ${pSpacing}pt !important; }
    ol { list-style-type: decimal !important; padding-left: 24pt !important; margin-bottom: ${pSpacing}pt !important; }
    blockquote {
      border-left: 4pt solid ${c.accentColor} !important;
      background-color: #f8fafc !important;
      padding: 8pt 12pt !important;
      margin: 12pt 0 !important;
      font-style: italic !important;
    }
  </style>
</head>
<body>
  <div class="print-content">
    ${cleanedPrintHtml}
  </div>
</body>
</html>
    `)
    frameDoc.close()



    setTimeout(() => {
      printFrame.contentWindow?.focus()
      printFrame.contentWindow?.print()
      setTimeout(() => {
        try { document.body.removeChild(printFrame) } catch {}
      }, 1000)
    }, 250)
  }

  // Keyboard shortcut handler
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey && e.key === 's') {
      e.preventDefault()
      e.stopPropagation()
      handleSaveDoc()
    }
    if (e.ctrlKey && e.key === 'b') {
      e.preventDefault()
      execFormat('bold')
    }
    if (e.ctrlKey && e.key === 'i') {
      e.preventDefault()
      execFormat('italic')
    }
    if (e.ctrlKey && e.key === 'u') {
      e.preventDefault()
      execFormat('underline')
    }
    if (e.ctrlKey && e.key === 'z') {
      e.preventDefault()
      execFormat('undo')
    }
    if (e.ctrlKey && e.key === 'y') {
      e.preventDefault()
      execFormat('redo')
    }
    if (e.ctrlKey && e.key === 'f') {
      e.preventDefault()
      setShowFindReplace(true)
    }
    if (e.ctrlKey && e.key === 'h') {
      e.preventDefault()
      setShowFindReplace(true)
    }

    // Commit Ghost Text on TAB
    if (e.key === 'Tab' && ghostText) {
      e.preventDefault()
      execFormat('insertHTML', ghostText)
      setGhostText('')
    }
  }

  // Content change handler
  const handleEditorInput = () => {
    updateCounts()
    updateContent(filePath, editorRef.current?.innerHTML || '')
    parseOutline()
    
    setGhostText('')
    if (autocompleteTimeoutRef.current) clearTimeout(autocompleteTimeoutRef.current)
    autocompleteTimeoutRef.current = setTimeout(() => {
      triggerAutocomplete()
    }, 1000)
  }

  // Right-click selections
  const handleContextMenu = (e: React.MouseEvent) => {
    const selected = window.getSelection()?.toString().trim()
    if (selected && selected.length > 2) {
      e.preventDefault()
      setCtxMenu({
        x: e.clientX,
        y: e.clientY,
        text: selected
      })
    }
  }

  // Get dynamic styles for continuous editor canvas & page sheets
  const getPageStyle = () => {
    const isLandscape = orientation === 'landscape'
    const width = pageSize === 'letter' ? (isLandscape ? '11in' : '8.5in') : (isLandscape ? '11.69in' : '8.27in')
    const minHeight = pageSize === 'letter' ? (isLandscape ? '8.5in' : '11.0in') : (isLandscape ? '11.69in' : '8.27in')
    
    const c = documentConfig.customColors || {
      bodyText: '#0f172a', h1Color: '#0f172a', h2Color: '#1e293b', h3Color: '#334155', accentColor: '#3b82f6', tableHeaderBg: '#f1f5f9'
    }
    const gutter = documentConfig.gutterMargin ? `${documentConfig.gutterMargin}in` : '0in'

    return {
      width,
      minHeight,
      paddingTop: `${margins.top}in`,
      paddingBottom: `${margins.bottom}in`,
      paddingLeft: `calc(${margins.left}in + ${gutter})`,
      paddingRight: `${margins.right}in`,
      fontFamily: `"${fontFamily || 'Times New Roman'}", Times, serif`,
      fontSize: '12pt',
      lineHeight: documentConfig.lineSpacing || 1.5,
      color: c.bodyText
    }
  }


  // Toggle left outline nav panel
  const toggleOutlinePanel = () => {
    setOutlineVisible(!outlineVisible)
  }

  // Programmatically focus AI Compose panel
  const handleOpenAICompose = () => {
    window.dispatchEvent(new CustomEvent('ui:setRightPanelTab', { detail: 'agent-prep' }))
    const uiStore = useUIStore.getState()
    if (!uiStore.rightPanelVisible) {
      uiStore.toggleRightPanel()
    }
  }

  // Paginated Page Render helper (for Preview Mode)
  // Splits by page-break markers first, then sub-paginates each section by height.
  const getPageSheets = () => {
    const rawHtml = contentHtmlRef.current || initialContent || ''
    if (!rawHtml || rawHtml.trim().length < 10) {
      return (
        <div style={{ margin: '60px auto', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
          No content to preview. Switch to Draft Editor mode and compose a document first.
        </div>
      )
    }

    // Split by page-break markers
    const sections = rawHtml.split(/<div[^>]*class="page-break"[^>]*>.*?<\/div>/gi)
      .filter(s => s.trim().length > 0)

    // Usable page height calculation in px at 96dpi
    const pageHeightPx = (() => {
      const isLandscape = orientation === 'landscape'
      const baseHeightInches = pageSize === 'letter'
        ? (isLandscape ? 8.5 : 11.0)
        : (isLandscape ? 8.27 : 11.69)
      const usableHeight = baseHeightInches - margins.top - margins.bottom - 0.9 // header/footer spacing
      return Math.floor(usableHeight * 96)
    })()

    // Sub-paginate section HTML by measuring rendered element heights accurately with CSS rules applied
    const subPaginate = (html: string): string[] => {
      const isLandscape = orientation === 'landscape'
      const pageWidthStr = pageSize === 'letter'
        ? (isLandscape ? '11in' : '8.5in')
        : (isLandscape ? '11.69in' : '8.27in')
      const pSpacing = documentConfig.paragraphSpacing || 12
      const lSpacing = documentConfig.lineSpacing || 1.5
      const font = fontFamily || 'Times New Roman'
      const indent = documentConfig.firstLineIndent ? `${documentConfig.firstLineIndent}in` : '0in'

      const measurer = document.createElement('div')
      measurer.style.cssText = `
        position: absolute; left: -9999px; top: 0;
        width: ${pageWidthStr};
        padding-left: ${margins.left}in; padding-right: ${margins.right}in;
        font-family: "${font}", Times, serif;
        font-size: 12pt;
        line-height: ${lSpacing};
        box-sizing: border-box;
        visibility: hidden;
      `
      measurer.className = 'word-page-content'

      // Inject typography CSS directly into measurer so child heights match live document sheet EXACTLY!
      const measurerStyle = document.createElement('style')
      measurerStyle.innerHTML = `
        .word-page-content p { font-size: 12pt !important; line-height: ${lSpacing} !important; margin-bottom: ${pSpacing}pt !important; text-indent: ${indent} !important; margin-top: 0 !important; }
        .word-page-content h1 { font-size: 24pt !important; font-weight: 700 !important; margin-top: 18pt !important; margin-bottom: ${pSpacing}pt !important; }
        .word-page-content h2 { font-size: 18pt !important; font-weight: 700 !important; margin-top: 14pt !important; margin-bottom: ${Math.round(pSpacing * 0.8)}pt !important; }
        .word-page-content h3 { font-size: 14pt !important; font-weight: 600 !important; margin-top: 12pt !important; margin-bottom: ${Math.round(pSpacing * 0.6)}pt !important; }
        .word-page-content table { width: 100% !important; border-collapse: collapse !important; margin: 12pt 0 !important; }
        .word-page-content th, .word-page-content td { padding: 6px 12px !important; }
        .word-page-content ul, .word-page-content ol { padding-left: 28px !important; margin-bottom: 12pt !important; }
      `
      measurer.appendChild(measurerStyle)

      const contentHolder = document.createElement('div')
      contentHolder.innerHTML = html
      measurer.appendChild(contentHolder)
      document.body.appendChild(measurer)

      const totalHeight = measurer.scrollHeight
      if (totalHeight <= pageHeightPx) {
        document.body.removeChild(measurer)
        return [html]
      }

      // Flatten nested HTML containers into individual renderable block elements
      const getFlatBlockElements = (root: HTMLElement): HTMLElement[] => {
        const blocks: HTMLElement[] = []
        const walk = (node: HTMLElement) => {
          const tag = node.tagName?.toUpperCase()
          if (['P', 'H1', 'H2', 'H3', 'H4', 'TABLE', 'UL', 'OL', 'BLOCKQUOTE', 'HR'].includes(tag)) {
            blocks.push(node)
          } else if (node.children && node.children.length > 0) {
            Array.from(node.children).forEach(child => walk(child as HTMLElement))
          } else if (node.textContent?.trim()) {
            const p = document.createElement('p')
            p.innerHTML = node.innerHTML || node.textContent
            blocks.push(p)
          }
        }
        walk(root)
        return blocks
      }

      const children = getFlatBlockElements(contentHolder)
      if (children.length === 0) {
        document.body.removeChild(measurer)
        return [html]
      }

      // Group block elements into pages cleanly
      const pages: string[] = []
      let currentPage = document.createElement('div')
      let currentHeight = 0

      const exceptions = documentConfig.pageBreakBeforeH1Exceptions || { exceptFirstPage: true, exceptFreshPage: true, keepWithNext: true }

      for (let i = 0; i < children.length; i++) {
        const child = children[i]
        const isH1 = child.tagName?.toUpperCase() === 'H1'
        const isFirstPageStart = pages.length === 0 && currentPage.children.length === 0
        const isFreshPageStart = currentPage.children.length === 0

        let forceH1PageBreak = false
        if (isH1 && !!documentConfig.pageBreakBeforeH1) {
          forceH1PageBreak = true
          if (exceptions.exceptFirstPage !== false && isFirstPageStart) forceH1PageBreak = false
          if (exceptions.exceptFreshPage !== false && isFreshPageStart) forceH1PageBreak = false
        }

        const childHeight = (child as HTMLElement).offsetHeight || 24
        
        if ((forceH1PageBreak || currentHeight + childHeight > pageHeightPx) && currentPage.children.length > 0) {
          pages.push(currentPage.innerHTML)
          currentPage = document.createElement('div')
          currentHeight = 0
        }
        currentPage.appendChild(child.cloneNode(true))
        currentHeight += childHeight
      }


      if (currentPage.innerHTML.trim()) {
        pages.push(currentPage.innerHTML)
      }

      document.body.removeChild(measurer)
      return pages.length > 0 ? pages : [html]
    }

    // Build pages
    const allPages: string[] = []
    for (const section of sections) {
      const subPages = subPaginate(section)
      allPages.push(...subPages)
    }

    const style = getPageStyle()
    const font = fontFamily || 'Times New Roman'
    const pSpacing = documentConfig.paragraphSpacing || 12
    const lSpacing = documentConfig.lineSpacing || 1.5
    const indent = documentConfig.firstLineIndent ? `${documentConfig.firstLineIndent}in` : '0in'
    const c = documentConfig.customColors || {
      bodyText: '#0f172a', h1Color: '#0f172a', h2Color: '#1e293b', h3Color: '#334155', accentColor: '#3b82f6', tableHeaderBg: '#f1f5f9'
    }

    return (
      <>
        {/* Dynamic Responsive Typography Styles Injection */}
        <style>{`
          .word-page-content,
          .word-page-content *,
          .word-page-content div,
          .word-page-content span,
          .word-page-content li,
          .word-page-content td,
          .word-page-content th,
          .word-page-content a {
            color: ${c.bodyText} !important;
          }
          .word-page-content h1 {
            font-size: 24pt !important;
            font-weight: 700 !important;
            line-height: 1.2 !important;
            margin-top: 18pt !important;
            margin-bottom: ${pSpacing}pt !important;
            color: ${c.h1Color} !important;
            ${documentConfig.pageBreakBeforeH1 ? 'page-break-before: always !important; break-before: page !important;' : ''}
          }

          /* Page 1 Document Header, Main Title & Sub-Heading Centering */
          .word-page-sheet:first-of-type .word-page-content h1,
          .word-page-sheet:first-of-type .word-page-content .doc-title,
          .word-page-sheet:first-of-type .word-page-content .doc-subtitle,
          .word-page-sheet:first-of-type .word-page-content p.subtitle,
          .word-page-sheet:first-of-type .word-page-content p.meta,
          .word-page-sheet:first-of-type .word-page-content p.byline,
          .word-page-sheet:first-of-type .word-page-content h1 + p,
          .word-page-sheet:first-of-type .word-page-content h1 + p + p,
          .word-page-sheet:first-of-type .word-page-content h1 + em,
          .word-page-sheet:first-of-type .word-page-content h1 + i {
            text-align: center !important;
          }

          .word-page-content h2 {
            font-size: 18pt !important;
            font-weight: 700 !important;
            line-height: 1.25 !important;
            margin-top: 14pt !important;
            margin-bottom: ${Math.round(pSpacing * 0.8)}pt !important;
            color: ${c.h2Color} !important;
          }
          .word-page-content h3 {
            font-size: 14pt !important;
            font-weight: 600 !important;
            line-height: 1.3 !important;
            margin-top: 12pt !important;
            margin-bottom: ${Math.round(pSpacing * 0.6)}pt !important;
            color: ${c.h3Color} !important;
          }
          .word-page-content h4 {
            font-size: 12pt !important;
            font-weight: 600 !important;
            line-height: 1.35 !important;
            margin-top: 10pt !important;
            margin-bottom: ${Math.round(pSpacing * 0.5)}pt !important;
            color: ${c.bodyText} !important;
          }
          .word-page-content p {
            font-size: 12pt !important;
            line-height: ${lSpacing} !important;
            margin-bottom: ${pSpacing}pt !important;
            color: ${c.bodyText} !important;
            text-indent: ${indent};
          }

          .word-page-content table th {
            background-color: ${c.tableHeaderBg} !important;
          }
          .word-page-content blockquote {
            border-left: 4px solid ${c.accentColor} !important;
          }

          .word-page-content b, .word-page-content strong {
            font-weight: 700 !important;
          }
          .word-page-content i, .word-page-content em {
            font-style: italic !important;
          }
          .word-page-content u {
            text-decoration: underline !important;
          }
          .word-page-content mark {
            background-color: #fef08a !important;
            color: #1e293b !important;
            padding: 1px 4px !important;
            border-radius: 2px !important;
          }
          .word-page-content table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin: 12pt 0 16pt 0 !important;
            font-size: 11pt !important;
          }
          .word-page-content th {
            background-color: #f1f5f9 !important;
            color: #0f172a !important;
            font-weight: 700 !important;
            border: 1px solid #cbd5e1 !important;
            padding: 8px 12px !important;
            text-align: left !important;
          }
          .word-page-content td {
            border: 1px solid #e2e8f0 !important;
            padding: 6px 12px !important;
            color: #1e293b !important;
          }
          .word-page-content ul {
            list-style-type: disc !important;
            padding-left: 28px !important;
            margin-bottom: 12pt !important;
          }
          .word-page-content ol {
            list-style-type: decimal !important;
            padding-left: 28px !important;
            margin-bottom: 12pt !important;
          }
          .word-page-content li {
            margin-bottom: 4pt !important;
            line-height: ${lSpacing} !important;
          }
          .word-page-content blockquote {
            border-left: 4px solid #3b82f6 !important;
            background-color: #f8fafc !important;
            padding: 10px 16px !important;
            margin: 12pt 0 !important;
            font-style: italic !important;
            color: #334155 !important;
          }
        `}</style>

        {allPages.map((pageHtml, idx) => (
          <div 
            key={idx}
            className="word-page-sheet"
            style={{
              width: style.width,
              minHeight: style.minHeight,
              overflow: 'visible',
              paddingTop: `${margins.top}in`,
              paddingBottom: `${margins.bottom}in`,
              paddingLeft: style.paddingLeft,
              paddingRight: style.paddingRight,
              fontFamily: `"${font}", Times, serif`,
              background: '#ffffff',
              boxShadow: '0 8px 30px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.06)',
              borderRadius: 2,
              margin: '28px auto',
              position: 'relative',
              boxSizing: 'border-box'
            }}
          >
            {/* Watermark Overlay */}
            {watermark && (
              <div 
                className="word-watermark"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%) rotate(-30deg)',
                  fontSize: '56pt',
                  fontWeight: 800,
                  color: 'rgba(220, 38, 38, 0.06)',
                  pointerEvents: 'none',
                  userSelect: 'none',
                  zIndex: 0,
                  whiteSpace: 'nowrap',
                  fontFamily: `"${font}", Times, serif`,
                  letterSpacing: '4px'
                }}
              >
                {watermark}
              </div>
            )}

            {/* Header Layer (Positioned inside top margin zone) */}
            <div style={{
              position: 'absolute',
              top: `${Math.max(0.15, margins.top * 0.25)}in`,
              left: style.paddingLeft,
              right: style.paddingRight,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '9pt',
              color: '#64748b',
              borderBottom: '1px solid #e2e8f0',
              paddingBottom: 4,
              fontFamily: 'sans-serif',
              pointerEvents: 'none',
              zIndex: 10
            }}>
              <span style={{ fontWeight: 600 }}>{headerText || title}</span>
              <span>Page {idx + 1} of {allPages.length}</span>
            </div>

            {/* Main Document Page Content Body */}
            <div 
              className="word-page-content"
              dangerouslySetInnerHTML={{ __html: pageHtml }}
              style={{
                fontSize: '12pt',
                fontFamily: `"${font}", Times, serif`,
                color: '#0f172a',
                textAlign: 'justify',
                position: 'relative',
                zIndex: 1
              }}
            />

            {/* Footer Layer (Positioned inside bottom margin zone) */}
            <div style={{
              position: 'absolute',
              bottom: `${Math.max(0.15, margins.bottom * 0.25)}in`,
              left: style.paddingLeft,
              right: style.paddingRight,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '9pt',
              color: '#64748b',
              borderTop: '1px solid #e2e8f0',
              paddingTop: 4,
              fontFamily: 'sans-serif',
              pointerEvents: 'none',
              zIndex: 10
            }}>
              <span>{footerText || 'Content Recommendation AI Document Studio'}</span>
              <span style={{ fontWeight: 600 }}>Page {idx + 1} of {allPages.length}</span>
            </div>
          </div>
        ))}
      </>
    )
  }



  return (
    <div className="word-editor" onKeyDown={handleKeyDown}>
      {/* 1. RIBBON TOOLBAR HEADER */}
      <div className="word-ribbon">
        <div className="word-ribbon__tabs">
          <button 
            className={`word-ribbon__tab ${activeTab === 'home' ? 'word-ribbon__tab--active' : ''}`}
            onClick={() => setActiveTab('home')}
          >Home</button>
          <button 
            className={`word-ribbon__tab ${activeTab === 'insert' ? 'word-ribbon__tab--active' : ''}`}
            onClick={() => setActiveTab('insert')}
          >Insert</button>
          <button 
            className={`word-ribbon__tab ${activeTab === 'layout' ? 'word-ribbon__tab--active' : ''}`}
            onClick={() => setActiveTab('layout')}
          >Layout</button>
          <button 
            className={`word-ribbon__tab ${activeTab === 'document' ? 'word-ribbon__tab--active' : ''}`}
            onClick={() => setActiveTab('document')}
          >Document Agent</button>
          
          <button className="word-ribbon__save-btn" onClick={handleSaveDoc} disabled={isSaving}>
            <Save size={14} className={isSaving ? 'animate-spin' : ''} />
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button 
            onClick={handlePrintPdf}
            style={{
              marginLeft: 8,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              padding: '5px 12px',
              borderRadius: 'var(--radius-md)',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer'
            }}
            title="Print or Export to PDF"
          >
            <Printer size={14} />
            <span>Print</span>
          </button>

          <button
            onClick={toggleAgentMode}
            title={agentMode === 'serverless' ? 'Mode: Serverless (100% Client-Side Local AI Engine). Click to switch to FastAPI Backend.' : 'Mode: FastAPI Backend API Server. Click to switch to Serverless.'}
            style={{
              marginLeft: 8,
              display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 12,
              fontSize: 10, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border)',
              background: agentMode === 'serverless' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(99, 102, 241, 0.15)',
              color: agentMode === 'serverless' ? '#22c55e' : '#818cf8',
              transition: 'all 0.2s'
            }}
          >
            <Zap size={11} />
            <span>{agentMode === 'serverless' ? 'Serverless' : 'FastAPI Backend'}</span>
          </button>
          
          <button 
            onClick={() => setShowAiDrawer(!showAiDrawer)}
            style={{
              marginLeft: 8,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: showAiDrawer ? 'var(--accent)' : 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              color: showAiDrawer ? 'white' : 'var(--text-primary)',
              padding: '5px 12px',
              borderRadius: 'var(--radius-md)',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer'
            }}
            title="AI Follow-up Query Assistant"
          >
            <Sparkles size={14} className={isRefining ? 'animate-pulse' : ''} />
            <span>AI Query Assistant</span>
          </button>

          {/* Serverless LangGraph TS Engine Mode Toggle */}
          <button 
            onClick={() => {
              const cur = localStorage.getItem('WORD_AGENT_MODE') || 'serverless'
              const next = cur === 'serverless' ? 'server' : 'serverless'
              localStorage.setItem('WORD_AGENT_MODE', next)
              showToast(`Engine mode switched to: ${next.toUpperCase()} (LangGraph TS)`, 'info')
              window.dispatchEvent(new Event('storage'))
            }}
            style={{
              marginLeft: 6,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              color: '#10b981',
              padding: '4px 10px',
              borderRadius: 'var(--radius-md)',
              fontSize: 10,
              fontWeight: 700,
              cursor: 'pointer'
            }}
            title="Toggle Serverless LangGraph TS vs FastAPI Server Engine"
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} className="animate-pulse" />
            <span>LANGGRAPH TS SERVERLESS</span>
          </button>
        </div>

        {/* Tab Submenus */}
        <div className="word-ribbon__tools">
          {activeTab === 'home' && (
            <div className="word-ribbon__group-row" style={{ alignItems: 'center' }}>
              
              {/* Outline & Search Toggle */}
              <div className="word-ribbon__tool-group">
                <button 
                  className={`word-ribbon__btn ${outlineVisible ? 'word-ribbon__btn--active' : ''}`} 
                  onClick={toggleOutlinePanel} 
                  title="Document Navigation Outline"
                >
                  <Compass size={15} />
                </button>
                <button 
                  className={`word-ribbon__btn ${showFindReplace ? 'word-ribbon__btn--active' : ''}`} 
                  onClick={() => setShowFindReplace(!showFindReplace)} 
                  title="Find & Replace (Ctrl+F)"
                >
                  <Search size={15} />
                </button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Undo / Redo */}
              <div className="word-ribbon__tool-group">
                <button 
                  className="word-ribbon__btn" 
                  onClick={() => execFormat('undo')} 
                  title="Undo (Ctrl+Z)"
                >
                  <Undo size={15} />
                </button>
                <button 
                  className="word-ribbon__btn" 
                  onClick={() => execFormat('redo')} 
                  title="Redo (Ctrl+Y)"
                >
                  <Redo size={15} />
                </button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Strict Style Picker Gallery */}
              <div className="word-ribbon__tool-group" style={{ display: 'flex', gap: 4 }}>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('h1')} title="H1: Title (24pt Bold)">
                  <span style={{ fontWeight: 'bold', fontSize: 12 }}>Title (H1)</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('h2')} title="H2: Chapter (18pt Bold)">
                  <span style={{ fontWeight: 'bold', fontSize: 11 }}>Heading 2</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('h3')} title="H3: Section (14pt Bold)">
                  <span style={{ fontWeight: 'bold', fontSize: 10 }}>Heading 3</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('h4')} title="H4: Subsection (12pt Bold Italic)">
                  <span style={{ fontWeight: 'bold', fontStyle: 'italic', fontSize: 10 }}>Heading 4</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('p')} title="P: Body text (12pt Regular)">
                  <span style={{ fontSize: 10 }}>Body Text</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => applyStyle('caption')} title="Caption: Annotation (10pt Regular)">
                  <span style={{ fontSize: 9, color: '#666' }}>Caption</span>
                </button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Bold Italic Underline & Colors */}
              <div className="word-ribbon__tool-group" style={{ gap: 4 }}>
                <button className="word-ribbon__btn" onClick={() => execFormat('bold')} title="Bold"><Bold size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('italic')} title="Italic"><Italic size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('underline')} title="Underline"><Underline size={15} /></button>
                
                {/* Text Color */}
                <div style={{ position: 'relative' }}>
                  <button 
                    className={`word-ribbon__btn ${showColorDropdown === 'text' ? 'word-ribbon__btn--active' : ''}`} 
                    onClick={() => setShowColorDropdown(showColorDropdown === 'text' ? null : 'text')} 
                    title="Text Color"
                  >
                    <Palette size={15} />
                  </button>
                  {showColorDropdown === 'text' && (
                    <div 
                      style={{
                        position: 'absolute', top: 32, left: 0, zIndex: 1000,
                        background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                        padding: 8, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4
                      }}
                    >
                      {[
                        '#000000', '#4b5563', '#9ca3af', '#ef4444',
                        '#f97316', '#f59e0b', '#10b981', '#3b82f6',
                        '#6366f1', '#8b5cf6', '#ec4899', '#ffffff'
                      ].map(color => (
                        <button
                          key={color}
                          onClick={() => {
                            execFormat('foreColor', color)
                            setShowColorDropdown(null)
                          }}
                          style={{
                            width: 18, height: 18, background: color, border: '1px solid var(--border)',
                            borderRadius: 3, cursor: 'pointer'
                          }}
                          title={color}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Highlight Color */}
                <div style={{ position: 'relative' }}>
                  <button 
                    className={`word-ribbon__btn ${showColorDropdown === 'highlight' ? 'word-ribbon__btn--active' : ''}`} 
                    onClick={() => setShowColorDropdown(showColorDropdown === 'highlight' ? null : 'highlight')} 
                    title="Text Highlight Color"
                  >
                    <Highlighter size={15} />
                  </button>
                  {showColorDropdown === 'highlight' && (
                    <div 
                      style={{
                        position: 'absolute', top: 32, left: 0, zIndex: 1000,
                        background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
                        padding: 8, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4
                      }}
                    >
                      {[
                        '#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8',
                        '#fed7aa', '#ddd6fe', '#c7d2fe', 'rgba(0,0,0,0)'
                      ].map(color => (
                        <button
                          key={color}
                          onClick={() => {
                            if (color === 'rgba(0,0,0,0)') {
                              execFormat('removeFormat')
                            } else {
                              execFormat('hiliteColor', color)
                            }
                            setShowColorDropdown(null)
                          }}
                          style={{
                            width: 18, height: 18, background: color, border: '1px solid var(--border)',
                            borderRadius: 3, cursor: 'pointer', position: 'relative',
                            overflow: 'hidden'
                          }}
                          title={color === 'rgba(0,0,0,0)' ? 'No Highlight' : color}
                        >
                          {color === 'rgba(0,0,0,0)' && (
                            <div style={{ position: 'absolute', width: '150%', height: 1, background: 'red', transform: 'rotate(45deg)', top: 8, left: -4 }} />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="word-ribbon__divider" />

              {/* Alignment */}
              <div className="word-ribbon__tool-group">
                <button className="word-ribbon__btn" onClick={() => execFormat('justifyLeft')} title="Align Left"><AlignLeft size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('justifyCenter')} title="Align Center"><AlignCenter size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('justifyRight')} title="Align Right"><AlignRight size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('justifyFull')} title="Justify"><AlignJustify size={15} /></button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Lists */}
              <div className="word-ribbon__tool-group">
                <button className="word-ribbon__btn" onClick={() => execFormat('insertUnorderedList')} title="Bullets List"><List size={15} /></button>
                <button className="word-ribbon__btn" onClick={() => execFormat('insertOrderedList')} title="Numbered List"><ListOrdered size={15} /></button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Line Spacing */}
              <div className="word-ribbon__tool-group" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Spacing:</span>
                <select 
                  className="word-ribbon__select"
                  value={documentConfig.lineSpacing}
                  onChange={e => updateConfig({ lineSpacing: parseFloat(e.target.value) })}
                  style={{ width: 50, fontSize: 10 }}
                >
                  <option value="1.0">1.0</option>
                  <option value="1.15">1.15</option>
                  <option value="1.5">1.5</option>
                  <option value="2.0">2.0</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'insert' && (
            <div className="word-ribbon__group-row">
              <div className="word-ribbon__tool-group">
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={insertPageBreak}>
                  <PlusCircle size={15} className="text-accent" /> <span>Insert Page Break</span>
                </button>
              </div>
              <div className="word-ribbon__divider" />
              <div className="word-ribbon__tool-group">
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => insertTable(3,3)}>
                  <Grid size={15} /> <span>Table (3x3)</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => insertTable(5,5)}>
                  <Grid size={15} /> <span>Table (5x5)</span>
                </button>
              </div>
              <div className="word-ribbon__divider" />
              <div className="word-ribbon__tool-group">
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => execFormat('insertHorizontalRule')}>
                  <Columns size={15} /> <span>Divider Line</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={generateTOC}>
                  <Heading size={15} /> <span>Table of Contents</span>
                </button>
                <button className="word-ribbon__btn word-ribbon__btn--label" onClick={() => setShowDiagramModal(true)} style={{ color: 'var(--accent)', background: 'var(--accent-muted)' }}>
                  <Sparkles size={15} /> <span>AI Diagram</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'layout' && (
            <div className="word-ribbon__group-row">
              {/* Dual Mode Editor/Preview Toggle */}
              <div className="word-ribbon__tool-group">
                <span className="word-ribbon__tool-label">View Mode:</span>
                <button 
                  className={`word-ribbon__btn ${editorMode === 'edit' ? 'word-ribbon__btn--active' : ''}`}
                  onClick={() => {
                    setEditorMode('edit')
                    // Restore content from persistent ref after switching back to edit
                    requestAnimationFrame(() => {
                      if (editorRef.current && contentHtmlRef.current) {
                        editorRef.current.innerHTML = contentHtmlRef.current
                        updateCounts()
                        parseOutline()
                      }
                    })
                  }}
                >Draft Editor</button>
                <button 
                  className={`word-ribbon__btn ${editorMode === 'preview' ? 'word-ribbon__btn--active' : ''}`}
                  onClick={() => {
                    // Capture current content before switching to preview
                    if (editorRef.current) {
                      contentHtmlRef.current = editorRef.current.innerHTML
                    }
                    setEditorMode('preview')
                  }}
                >Page Preview</button>
              </div>

              <div className="word-ribbon__divider" />

              <div className="word-ribbon__tool-group">
                <span className="word-ribbon__tool-label">Orientation:</span>
                <button 
                  className={`word-ribbon__btn ${orientation === 'portrait' ? 'word-ribbon__btn--active' : ''}`}
                  onClick={() => { setLocalOrientation('portrait'); updateConfig({ orientation: 'portrait' }) }}
                >Portrait</button>
                <button 
                  className={`word-ribbon__btn ${orientation === 'landscape' ? 'word-ribbon__btn--active' : ''}`}
                  onClick={() => { setLocalOrientation('landscape'); updateConfig({ orientation: 'landscape' }) }}
                >Landscape</button>
              </div>
              
              <div className="word-ribbon__divider" />

              <div className="word-ribbon__tool-group">
                <span className="word-ribbon__tool-label">Paper Size:</span>
                <select 
                  className="word-ribbon__select" 
                  value={pageSize} 
                  onChange={e => { setLocalPageSize(e.target.value as any); updateConfig({ pageSize: e.target.value as any }) }}
                  style={{ width: 85 }}
                >
                  <option value="A4">A4</option>
                  <option value="letter">Letter</option>
                  <option value="legal">Legal</option>
                </select>
              </div>

              <div className="word-ribbon__divider" />

              <div className="word-ribbon__tool-group">
                <span className="word-ribbon__tool-label">Margins:</span>
                <select 
                  className="word-ribbon__select" 
                  value={marginPreset} 
                  onChange={e => handleMarginPresetChange(e.target.value as any)}
                  style={{ width: 110 }}
                >
                  <option value="normal">Normal (1")</option>
                  <option value="narrow">Narrow (0.5")</option>
                  <option value="moderate">Moderate (0.75")</option>
                  <option value="wide">Wide (1.5")</option>
                </select>
              </div>

              <div className="word-ribbon__divider" />

              <div className="word-ribbon__tool-group">
                <button
                  className="word-ribbon__btn word-ribbon__btn--label"
                  onClick={() => setShowAdvancedCustomizer(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--accent-muted, rgba(137,180,250,0.15))', color: 'var(--accent, #89b4fa)', border: '1px solid var(--accent, #89b4fa)' }}
                >
                  <Sliders size={14} />
                  <span>Advanced Customizer</span>
                </button>
              </div>

              <div className="word-ribbon__divider" />

              {/* Watermark Selector */}
              <div className="word-ribbon__tool-group" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span className="word-ribbon__tool-label">Watermark:</span>
                <select 
                  className="word-ribbon__select" 
                  value={watermark} 
                  onChange={e => setWatermark(e.target.value)}
                  style={{ width: 100 }}
                >
                  <option value="">None</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                  <option value="SAMPLE">SAMPLE</option>
                  <option value="URGENT">URGENT</option>
                  <option value="ORIGINAL">ORIGINAL</option>
                </select>
              </div>

              <div className="word-ribbon__divider" />

              {/* Print Layout */}
              <div className="word-ribbon__tool-group">
                <button 
                  className="word-ribbon__btn word-ribbon__btn--label" 
                  onClick={handlePrintPdf}
                  title="Print / PDF Export"
                >
                  <Printer size={15} /> <span>Print</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'document' && (
            <div className="word-ribbon__group-row" style={{ alignItems: 'center' }}>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                Sync structure & compose massive documents with the AI Document Agent:
              </div>
              <button 
                onClick={handleOpenAICompose}
                style={{
                  background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 4,
                  padding: '6px 12px', fontSize: 11, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer'
                }}
              >
                <Sparkles size={13} />
                <span>Open Composition Panel</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. LEFT OUTLINE SIDEBAR & CANVAS VIEW CONTAINER */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', width: '100%' }}>
        
        {/* Left Document Outline sidebar */}
        {outlineVisible && (
          <div 
            className="word-outline-sidebar"
            style={{
              width: 240, borderRight: '1px solid var(--border)', background: 'var(--bg-secondary)',
              display: 'flex', flexDirection: 'column', flexShrink: 0
            }}
          >
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: 0.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={13} />
              <span>DOCUMENT NAVIGATION OUTLINE</span>
            </div>
            
            <div style={{ flex: 1, overflowY: 'auto', padding: '10px 4px' }}>
              {headings.length === 0 ? (
                <div style={{ padding: 14, textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)' }}>
                  No headings found. Add headings (H1-H4) to construct navigation.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {headings.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => jumpToHeading(h.id)}
                      style={{
                        textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer',
                        padding: '4px 10px', fontSize: h.level === 1 ? 12 : 11,
                        paddingLeft: `${h.level * 10}px`,
                        fontWeight: h.level <= 2 ? 'bold' : 'normal',
                        color: 'var(--text-secondary)',
                        fontStyle: h.level === 4 ? 'italic' : 'normal',
                        display: 'block', width: '100%',
                        borderRadius: 3
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                      onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <span className="truncate block">{h.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Canvas Area */}
        <div className="word-canvas" style={{ flex: 1, overflowY: 'auto', background: 'var(--bg-tertiary)', display: 'flex', flexDirection: 'column' }}>
          {isImporting ? (
            <div className="word-loading" style={{ margin: 'auto' }}>
              <Sparkles size={28} className="animate-spin text-accent" />
              <span>Parsing Word Document structure...</span>
            </div>
          ) : (
            <div style={{ flex: 1, position: 'relative', width: '100%', overflow: 'auto' }}>
              
              {/* Find & Replace Floating Panel */}
              {showFindReplace && (
                <div 
                  className="word-find-replace"
                  style={{
                    position: 'absolute',
                    top: 16,
                    right: 24,
                    zIndex: 1000,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    boxShadow: 'var(--shadow-lg)',
                    padding: 12,
                    width: 260,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    fontFamily: 'var(--font-sans)',
                    animation: 'fadeIn 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 11, color: 'var(--text-primary)' }}>Find & Replace</span>
                    <button 
                      onClick={() => setShowFindReplace(false)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', fontSize: 12 }}
                    >
                      ✕
                    </button>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 9, color: 'var(--text-secondary)' }}>Find Text</label>
                    <input 
                      type="text" 
                      value={findText} 
                      onChange={e => setFindText(e.target.value)}
                      placeholder="Search query..."
                      style={{ background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 8px', fontSize: 11, color: 'var(--text-primary)' }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleFindNext()
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <label style={{ fontSize: 9, color: 'var(--text-secondary)' }}>Replace With</label>
                    <input 
                      type="text" 
                      value={replaceText} 
                      onChange={e => setReplaceText(e.target.value)}
                      placeholder="Replacement..."
                      style={{ background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 8px', fontSize: 11, color: 'var(--text-primary)' }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleReplace()
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '2px 0' }}>
                    <input 
                      type="checkbox" 
                      id="matchCase"
                      checked={matchCase}
                      onChange={e => setMatchCase(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    <label htmlFor="matchCase" style={{ fontSize: 10, color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
                      Match Case
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <button 
                      onClick={() => handleFindNext(false)}
                      disabled={!findText}
                      style={{ flex: 1, padding: '4px 0', fontSize: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', color: 'var(--text-primary)' }}
                    >
                      Find Next
                    </button>
                    <button 
                      onClick={handleReplace}
                      disabled={!findText}
                      style={{ flex: 1, padding: '4px 0', fontSize: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', color: 'var(--text-primary)' }}
                    >
                      Replace
                    </button>
                    <button 
                      onClick={handleReplaceAll}
                      disabled={!findText}
                      style={{ flex: 1.2, padding: '4px 0', fontSize: 10, background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}
                    >
                      Replace All
                    </button>
                  </div>
                </div>
              )}

              {editorMode === 'edit' ? (
                // ── DRAFT EDITOR CANVAS (Single continuous editable page sheet) ──
                <div style={{ margin: '24px auto', position: 'relative', zoom: zoom / 100 }}>
                  {/* Visual Watermark in edit mode */}
                  {watermark && (
                    <div 
                      className="word-watermark-edit"
                      style={{
                        position: 'absolute',
                        top: '40%',
                        left: '50%',
                        transform: 'translate(-50%, -50%) rotate(-30deg)',
                        fontSize: '80pt',
                        fontWeight: 800,
                        color: 'rgba(220, 38, 38, 0.03)',
                        pointerEvents: 'none',
                        userSelect: 'none',
                        zIndex: 0,
                        whiteSpace: 'nowrap',
                        fontFamily: '"Times New Roman", Times, serif',
                        letterSpacing: '6px'
                      }}
                    >
                      {watermark}
                    </div>
                  )}

                  {/* Visual Header */}
                  <div 
                    className="word-page-header"
                    style={{
                      width: getPageStyle().width, margin: '0 auto', padding: '10px 0',
                      borderBottom: '1px dashed #eee', fontSize: 10, color: 'var(--text-tertiary)',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                    }}
                    onDoubleClick={() => setIsEditingHeader(true)}
                  >
                    {isEditingHeader ? (
                      <input 
                        autoFocus
                        value={headerText}
                        onChange={e => setHeaderText(e.target.value)}
                        onBlur={() => setIsEditingHeader(false)}
                        onKeyDown={e => e.key === 'Enter' && setIsEditingHeader(false)}
                        style={{ background: 'var(--bg-input)', border: '1px solid var(--accent)', color: 'var(--text-primary)', fontSize: 10, padding: '2px 4px', width: '100%' }}
                      />
                    ) : (
                      <>
                        <span>{headerText}</span>
                        <span style={{ fontSize: 9, opacity: 0.5 }}>Double-click to edit Header</span>
                      </>
                    )}
                  </div>

                  {/* Core ContentEditable area inside Paginated Draft Sheet */}
                  <div style={{ position: 'relative' }}>
                    <style>{`
                      .word-page {
                        background: #ffffff !important;
                        box-shadow: 0 8px 30px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.06) !important;
                        border-radius: 2px !important;
                        box-sizing: border-box !important;
                        position: relative !important;
                        margin: 0 auto 28px auto !important;
                        transition: all 0.2s ease !important;
                      }
                      .word-page p {
                        margin-bottom: ${documentConfig.paragraphSpacing || 12}pt !important;
                        line-height: ${documentConfig.lineSpacing || 1.5} !important;
                      }
                    `}</style>
                    <div 
                      ref={editorRef}
                      className="word-page" 
                      style={{...getPageStyle(), overflowY: 'visible', position: 'relative', zIndex: 1}} 
                      contentEditable 
                      onInput={() => {
                        handleEditorInput()
                        // Keep persistent ref in sync
                        if (editorRef.current) {
                          contentHtmlRef.current = editorRef.current.innerHTML
                        }
                      }}
                      onContextMenu={handleContextMenu}
                      suppressContentEditableWarning
                    />
                    
                    {/* Autocomplete Ghost Text representation overlay */}
                    {ghostText && (
                      <div 
                        style={{
                          position: 'absolute', pointerEvents: 'none', color: '#9ca3af',
                          opacity: 0.8, fontSize: '12pt', fontFamily: '"Times New Roman", Times, serif',
                          display: 'none'
                        }}
                      >
                        {ghostText} <span style={{ fontSize: 9, background: 'var(--bg-tertiary)', padding: '1px 3px', borderRadius: 2 }}>Tab</span>
                      </div>
                    )}
                  </div>


                  {/* Visual Footer */}
                  <div 
                    className="word-page-footer"
                    style={{
                      width: getPageStyle().width, margin: '10px auto 0', padding: '10px 0',
                      borderTop: '1px dashed #eee', fontSize: 10, color: 'var(--text-tertiary)',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                    }}
                    onDoubleClick={() => setIsEditingFooter(true)}
                  >
                    {isEditingFooter ? (
                      <input 
                        autoFocus
                        value={footerText}
                        onChange={e => setFooterText(e.target.value)}
                        onBlur={() => setIsEditingFooter(false)}
                        onKeyDown={e => e.key === 'Enter' && setIsEditingFooter(false)}
                        style={{ background: 'var(--bg-input)', border: '1px solid var(--accent)', color: 'var(--text-primary)', fontSize: 10, padding: '2px 4px', width: '100%' }}
                      />
                    ) : (
                      <>
                        <span>{footerText}</span>
                        <span style={{ fontSize: 9, opacity: 0.5 }}>Double-click to edit Footer</span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                // ── PAGINATED READ-ONLY PAGE SHEETS PREVIEW ──
                <div style={{ paddingBottom: 40, zoom: zoom / 100 }}>
                  {getPageSheets()}
                </div>
              )}

              {/* Ghost text typing box */}
              {ghostText && editorMode === 'edit' && (
                <div className="word-ghost-indicator">
                  <Sparkles size={11} style={{ color: 'var(--accent)' }} />
                  <span>AI Suggestion: <b>{ghostText}</b></span>
                  <span className="word-ghost-badge">Press TAB to complete</span>
                </div>
              )}
            </div>
          )}

          {/* AI Query Assistant Drawer */}
          {showAiDrawer && (
            <div style={{
              width: 320,
              background: 'var(--panel-bg)',
              borderLeft: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              overflowY: 'auto',
              padding: 16,
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} className="text-accent" />
                  <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>AI DOCUMENT QUERY</span>
                </div>
                <button 
                  onClick={() => setShowAiDrawer(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}
                >
                  <X size={14} />
                </button>
              </div>

              <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 12 }}>
                Ask the AI agent to update, rephrase, expand, add tables, or insert Mermaid diagrams into your document.
              </p>

              {/* Quick Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {[
                  '✨ Add comparison table',
                  '📊 Insert Mermaid diagram',
                  '📝 Rephrase for formal tone',
                  '➕ Expand conclusion',
                  '📚 Generate citations & bibliography'
                ].map((pill, i) => (
                  <button
                    key={i}
                    onClick={() => handleRefineDocument(pill)}
                    disabled={isRefining}
                    style={{
                      fontSize: 10,
                      padding: '4px 8px',
                      borderRadius: '12px',
                      background: 'var(--bg-hover)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {pill}
                  </button>
                ))}
              </div>

              {/* Input Box */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                <textarea
                  placeholder="Type your instruction (e.g. 'Add a table of key risks')..."
                  value={userQuery}
                  onChange={e => setUserQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleRefineDocument();
                    }
                  }}
                  disabled={isRefining}
                  rows={3}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '8px 10px',
                    fontSize: 11,
                    color: 'var(--text-primary)',
                    outline: 'none',
                    resize: 'none'
                  }}
                />
                <button
                  onClick={() => handleRefineDocument()}
                  disabled={isRefining || !userQuery.trim()}
                  style={{
                    background: 'var(--accent)',
                    color: 'white',
                    fontWeight: 600,
                    borderRadius: 'var(--radius-md)',
                    padding: '8px',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    border: 'none',
                    cursor: 'pointer',
                    opacity: (isRefining || !userQuery.trim()) ? 0.5 : 1
                  }}
                >
                  {isRefining ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>{isRefining ? 'Refining Document...' : 'Send Query'}</span>
                </button>
              </div>

              {/* Refinement Stream Thoughts */}
              {refineStatus && (
                <div style={{ padding: 10, borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border)', marginBottom: 14 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>AGENT STREAM STATUS</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-primary)' }}>
                    <span className="animate-pulse" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />
                    <span>{refineStatus}</span>
                  </div>
                </div>
              )}

              {/* History */}
              {queryHistory.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', display: 'block', marginBottom: 6 }}>RECENT DOCUMENT QUERIES</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 120, overflowY: 'auto' }}>
                    {queryHistory.map((q, idx) => (
                      <div key={idx} style={{ fontSize: 10, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 180 }}>• {q.query}</span>
                        <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{q.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. CUSTOM SELECTION AI CONTEXT MENU */}
      {ctxMenu && (
        <div 
          className="word-ctx-menu"
          style={{
            position: 'fixed', left: ctxMenu.x, top: ctxMenu.y, zIndex: 9999,
            background: 'var(--bg-elevated)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
            padding: 4, minWidth: 150
          }}
          onClick={e => e.stopPropagation()}
        >
          <div style={{ padding: '4px 8px', fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 600, borderBottom: '1px solid var(--border-subtle)', marginBottom: 4 }}>
            Content Recommendation AI AI REPHRASER
          </div>
          <button className="word-ctx-item" onClick={() => handleInlineAI('rephrase')}>
            <Sparkles size={11} /> <span>Rephrase Professional</span>
          </button>
          <button className="word-ctx-item" onClick={() => handleInlineAI('expand')}>
            <Plus size={11} /> <span>Expand Paragraph</span>
          </button>
          <button className="word-ctx-item" onClick={() => handleInlineAI('shorten')}>
            <Trash2 size={11} /> <span>Condense / Shorten</span>
          </button>
          <button className="word-ctx-item" onClick={() => handleInlineAI('summarize')}>
            <FileText size={11} /> <span>Summarize</span>
          </button>
          <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
          <button className="word-ctx-item" onClick={() => handleInlineAI('translate')}>
            <span>Translate to Spanish</span>
          </button>
          <button className="word-ctx-item" onClick={() => handleInlineAI('table')}>
            <Grid size={11} /> <span>Convert to Table</span>
          </button>
        </div>
      )}

      {/* 4. AI DIAGRAM MODAL DIALOG */}
      {showDiagramModal && (
        <div className="word-modal-overlay">
          <div className="word-modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Sparkles size={16} className="text-accent" />
              <span style={{ fontWeight: 600, fontSize: 13 }}>GENERATE AI CHART / DIAGRAM</span>
            </div>
            
            <textarea 
              placeholder="e.g. Flowchart with boxes of User -> Auth -> Dashboard..."
              value={diagramPrompt}
              onChange={e => setDiagramPrompt(e.target.value)}
              disabled={isGeneratingDiagram}
              style={{
                width: '100%', height: 80, background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', padding: 10, fontSize: 12, color: 'var(--text-primary)',
                outline: 'none', resize: 'none', marginBottom: 12
              }}
            />
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button 
                onClick={() => setShowDiagramModal(false)}
                disabled={isGeneratingDiagram}
                style={{ padding: '6px 12px', fontSize: 11, background: 'var(--bg-hover)', borderRadius: 'var(--radius-md)' }}
              >Cancel</button>
              
              <button 
                onClick={handleInsertDiagram}
                disabled={isGeneratingDiagram || !diagramPrompt.trim()}
                style={{
                  padding: '6px 12px', fontSize: 11, background: 'var(--accent)', color: 'white',
                  borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 6, border: 'none'
                }}
              >
                {isGeneratingDiagram ? <RefreshCw className="animate-spin" size={12} /> : null}
                {isGeneratingDiagram ? 'Generating...' : 'Insert Diagram'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. DOCUMENT STATUS BAR */}
      <div className="word-statusbar" style={{ gap: 12 }}>
        <span>Word Count: {wordCount}</span>
        <span>Char Count: {charCount}</span>
        <span>Page count: ~{estimatedPages} sheets</span>
        <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>Font: Times New Roman</span>
        
        {/* Word Goal */}
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          Goal: 
          <input 
            type="number" 
            placeholder="None" 
            value={wordGoal || ''} 
            onChange={e => setWordGoal(parseInt(e.target.value) || 0)}
            style={{ width: 55, height: 18, background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 3, padding: '0 4px', fontSize: 10, color: 'var(--text-primary)' }}
          />
        </span>
        {wordGoal > 0 && (
          <div style={{ width: 80, height: 6, background: 'var(--border-subtle)', borderRadius: 3, overflow: 'hidden', display: 'inline-block' }} title={`${wordCount} / ${wordGoal} words`}>
            <div 
              style={{ 
                width: `${Math.min(100, (wordCount / wordGoal) * 100)}%`, 
                height: '100%', 
                background: wordCount >= wordGoal ? 'var(--success)' : 'var(--accent)', 
                transition: 'width 0.3s ease' 
              }} 
            />
          </div>
        )}
        
        {/* Estimated Reading Time */}
        <span style={{ color: 'var(--text-tertiary)' }}>~{Math.max(1, Math.ceil(wordCount / 200))} min read</span>

        {/* Zoom Control */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>Zoom:</span>
          <input 
            type="range" 
            min="50" 
            max="150" 
            value={zoom} 
            onChange={e => setZoom(parseInt(e.target.value))}
            style={{ width: 80, cursor: 'pointer', height: 4 }}
          />
          <span style={{ fontSize: 10, width: 30, textAlign: 'right' }}>{zoom}%</span>
        </div>
        
        <span style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12 }}>
          {pageSize.toUpperCase()} ({orientation}) | Margins: {marginPreset}
        </span>
      </div>
      {/* Advanced Customizer Modal */}
      <AdvancedCustomizerModal
        isOpen={showAdvancedCustomizer}
        onClose={() => setShowAdvancedCustomizer(false)}
        onApplyPrint={handlePrintPdf}
      />

    </div>
  )
}

