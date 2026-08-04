/**
 * 🎯 Editor Context Store — Tracks active file, cursor, and selection
 * Used by AI Chat to automatically include context without copy-pasting.
 */

import { create } from 'zustand'

interface EditorContext {
  // Current file info
  activeFilePath: string | null
  activeFileName: string | null
  activeLanguage: string | null

  // Cursor position
  cursorLine: number
  cursorColumn: number

  // Selection
  selectedText: string | null
  selectionStartLine: number | null
  selectionEndLine: number | null

  // Actions
  setActiveFile: (path: string | null, name: string | null, language: string | null) => void
  setCursor: (line: number, col: number) => void
  setSelection: (text: string | null, startLine: number | null, endLine: number | null) => void

  // Build context string for AI
  getContextString: () => string
}

export const useEditorContextStore = create<EditorContext>((set, get) => ({
  activeFilePath: null,
  activeFileName: null,
  activeLanguage: null,
  cursorLine: 1,
  cursorColumn: 1,
  selectedText: null,
  selectionStartLine: null,
  selectionEndLine: null,

  setActiveFile: (path, name, language) => set({ activeFilePath: path, activeFileName: name, activeLanguage: language }),
  setCursor: (line, col) => set({ cursorLine: line, cursorColumn: col }),
  setSelection: (text, startLine, endLine) => set({ selectedText: text, selectionStartLine: startLine, selectionEndLine: endLine }),

  getContextString: () => {
    const s = get()
    const parts: string[] = []

    if (s.activeFilePath) {
      parts.push(`[Active File: ${s.activeFileName || s.activeFilePath} (${s.activeLanguage || 'unknown'})]`)
      parts.push(`[Cursor: Line ${s.cursorLine}, Column ${s.cursorColumn}]`)
    }

    if (s.selectedText && s.selectedText.trim()) {
      const truncated = s.selectedText.length > 2000
        ? s.selectedText.substring(0, 2000) + '\n... (truncated)'
        : s.selectedText
      parts.push(`[Selected Code (Lines ${s.selectionStartLine}-${s.selectionEndLine}):]`)
      parts.push('```')
      parts.push(truncated)
      parts.push('```')
    }

    return parts.length > 0 ? parts.join('\n') : ''
  }
}))
