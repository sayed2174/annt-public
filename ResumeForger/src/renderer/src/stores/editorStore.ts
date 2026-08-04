import { create } from 'zustand'
import { wordAPI } from '../services/apiClient'
import { useWordDocStore } from './wordDocStore'
import { showToast } from '../utils/toast'

export interface FileTab {
  path: string
  name: string
  extension: string
  content: string
  isDirty: boolean
  language: string
}

interface EditorState {
  openTabs: FileTab[]
  activeTabPath: string | null
  addTab: (tab: Omit<FileTab, 'isDirty'>) => void
  closeTab: (path: string) => void
  setActiveTab: (path: string) => void
  updateContent: (path: string, content: string, markDirty?: boolean) => void
  markSaved: (path: string) => void

  closeAllTabs: () => void
  reloadFileIfClean: (path: string) => Promise<void>
  saveFile: (path?: string) => Promise<void>
  saveAll: () => Promise<void>
}

function detectLanguage(ext: string): string {
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    py: 'python', rs: 'rust', go: 'go', java: 'java', kt: 'kotlin',
    cpp: 'cpp', c: 'c', cs: 'csharp', rb: 'ruby', php: 'php',
    html: 'html', css: 'css', scss: 'scss', less: 'less',
    json: 'json', yaml: 'yaml', yml: 'yaml', xml: 'xml',
    md: 'markdown', sql: 'sql', sh: 'shell', bash: 'shell',
    dockerfile: 'dockerfile', toml: 'toml', ini: 'ini',
    env: 'plaintext', txt: 'plaintext', log: 'plaintext'
  }
  return map[ext.toLowerCase()] || 'plaintext'
}

export const useEditorStore = create<EditorState>((set, get) => ({
  openTabs: [],
  activeTabPath: null,

  addTab: (tab) => {
    const existing = get().openTabs.find(t => t.path === tab.path)
    if (existing) {
      set({ activeTabPath: tab.path })
      return
    }
    const newTab: FileTab = { ...tab, isDirty: false, language: detectLanguage(tab.extension) }
    set(s => ({ openTabs: [...s.openTabs, newTab], activeTabPath: tab.path }))
  },

  closeTab: (path) => {
    set(s => {
      const tabs = s.openTabs.filter(t => t.path !== path)
      let active = s.activeTabPath
      if (active === path) {
        const idx = s.openTabs.findIndex(t => t.path === path)
        active = tabs[Math.min(idx, tabs.length - 1)]?.path || null
      }
      return { openTabs: tabs, activeTabPath: active }
    })
  },

  setActiveTab: (path) => set({ activeTabPath: path }),

  updateContent: (path, content, markDirty = true) => {
    set(s => ({
      openTabs: s.openTabs.map(t => t.path === path ? { ...t, content, isDirty: markDirty } : t)
    }))
  },


  markSaved: (path) => {
    set(s => ({
      openTabs: s.openTabs.map(t => t.path === path ? { ...t, isDirty: false } : t)
    }))
  },

  closeAllTabs: () => set({ openTabs: [], activeTabPath: null }),

  reloadFileIfClean: async (path) => {
    const tab = get().openTabs.find(t => t.path === path)
    if (!tab || tab.isDirty) return // Do not overwrite user's unsaved changes

    if (!window.electronAPI?.fs) return
    try {
      const result = await window.electronAPI.fs.readFile(path)
      if (result && !result.error) {
        set(s => ({
          openTabs: s.openTabs.map(t => t.path === path ? { ...t, content: result.content, isDirty: false } : t)
        }))
      }
    } catch {}
  },

  saveFile: async (path) => {
    const targetPath = path || get().activeTabPath
    if (!targetPath) return

    const tab = get().openTabs.find(t => t.path === targetPath)
    if (!tab) return

    if (targetPath.endsWith('.docx')) {
      const docStore = useWordDocStore.getState()
      const title = targetPath.split(/[/\\]/).pop()?.replace(/\.docx$/, '') || 'Document'
      try {
        const result = await wordAPI.saveLocal({
          file_path: targetPath,
          title: title,
          content_html: tab.content,
          pageSize: docStore.documentConfig.pageSize || 'A4',
          orientation: docStore.documentConfig.orientation || 'portrait',
          margins: docStore.documentConfig.margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
          fontName: 'Times New Roman',
          fontSize: '12pt'
        })
        if (result) {
          get().markSaved(targetPath)
          showToast('Document saved successfully', 'success')
        } else {
          showToast('Save failed: Unknown error', 'error')
        }
      } catch (err: any) {
        showToast(`Failed to save docx: ${err.message || err}`, 'error')
      }
      return
    }

    if (!window.electronAPI?.fs) return
    try {
      const result = await window.electronAPI.fs.writeFile(tab.path, tab.content)
      if (result?.success) {
        get().markSaved(tab.path)
      }
    } catch (err) {
      console.error('Failed to save file:', err)
    }
  },

  saveAll: async () => {
    const state = get()
    const dirtyTabs = state.openTabs.filter(t => t.isDirty)
    await Promise.all(dirtyTabs.map(async (tab) => {
      try {
        if (tab.path.endsWith('.docx')) {
          const docStore = useWordDocStore.getState()
          const title = tab.path.split(/[/\\]/).pop()?.replace(/\.docx$/, '') || 'Document'
          const result = await wordAPI.saveLocal({
            file_path: tab.path,
            title,
            content_html: tab.content,
            pageSize: docStore.documentConfig.pageSize || 'A4',
            orientation: docStore.documentConfig.orientation || 'portrait',
            margins: docStore.documentConfig.margins || { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
            fontName: 'Times New Roman',
            fontSize: '12pt'
          })
          if (result?.success) {
            state.markSaved(tab.path)
          }
        } else {
          if (!window.electronAPI?.fs) return
          const result = await window.electronAPI.fs.writeFile(tab.path, tab.content)
          if (result?.success) {
            state.markSaved(tab.path)
          }
        }
      } catch (err) {
        console.error('Failed to save file:', err)
      }
    }))
  }
}))
