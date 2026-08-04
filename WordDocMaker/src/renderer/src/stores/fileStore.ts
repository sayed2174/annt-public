/**
 * 📂 File Store — Workspace-aware, persisted across IDE restarts
 * Manages the file explorer tree, workspace path, and provides
 * actions for opening/creating workspaces used by the AI agent.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useOutputStore } from './outputStore'
import { useEditorStore } from './editorStore'
import { useSettingsStore } from './settingsStore'

let watcherCleanup: (() => void) | null = null;
let refreshTimeout: NodeJS.Timeout | null = null;

const cleanupWatcher = () => {
  if (watcherCleanup) { watcherCleanup(); watcherCleanup = null; }
  if (refreshTimeout) { clearTimeout(refreshTimeout); refreshTimeout = null; }
};

const setupWatcher = (get: () => FileState) => {
  if (watcherCleanup) return;
  if (!window.electronAPI?.fs?.onChanged) return;
  
  watcherCleanup = window.electronAPI.fs.onChanged((event) => {
    useOutputStore.getState().appendLog('System', `File watcher event: ${event.type} -> ${event.path}`, 'debug')
    
    // Auto-reload file content in the editor if it was changed externally
    if (event.type === 'change' && event.path) {
      useEditorStore.getState().reloadFileIfClean(event.path);
    }
    
    if (refreshTimeout) clearTimeout(refreshTimeout);
    refreshTimeout = setTimeout(() => {
      useOutputStore.getState().appendLog('System', `Refreshing tree from watcher...`, 'debug')
      get().refreshTree(true);
    }, 150);
  });
};

export interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileNode[]
  extension?: string
  size?: number
}

interface FileState {
  workspacePath: string | null
  fileTree: FileNode[]
  expandedPaths: Set<string>
  isLoading: boolean
  recentWorkspaces?: string[]
  copiedPaths: string[]
  setCopiedPaths: (paths: string[]) => void

  setWorkspace: (path: string) => void
  setFileTree: (tree: FileNode[]) => void
  toggleExpand: (path: string) => void
  setLoading: (v: boolean) => void
  refreshTree: (background?: boolean) => Promise<void>
  openWorkspace: (path: string) => Promise<void>
  createWorkspace: (name: string) => Promise<string | null>
  closeWorkspace: () => void
}

export const useFileStore = create<FileState>()(
  persist(
    (set, get) => ({
      workspacePath: null,
      fileTree: [],
      expandedPaths: new Set<string>(),
      isLoading: false,
      recentWorkspaces: [],
      copiedPaths: [],
      setCopiedPaths: (paths) => set({ copiedPaths: paths }),

      setWorkspace: (path) => set({ workspacePath: path }),

      setFileTree: (tree) => set({ fileTree: tree, isLoading: false }),

      toggleExpand: (path) => {
        set(s => {
          const next = new Set(s.expandedPaths)
          if (next.has(path)) next.delete(path)
          else next.add(path)
          return { expandedPaths: next }
        })
      },

      setLoading: (v) => set({ isLoading: v }),

      refreshTree: async (background = false) => {
        const path = get().workspacePath
        if (!path || !window.electronAPI?.fs) return
        
        // Ensure backend is watching this folder (critical for app restarts)
        if (!watcherCleanup && window.electronAPI.fs.watch) {
          useOutputStore.getState().appendLog('System', `Starting file watcher for: ${path}`, 'info')
          await window.electronAPI.fs.watch(path);
          setupWatcher(get);
        }

        if (!background) set({ isLoading: true })
        try {
          const settings = useSettingsStore.getState()
          const depth = settings.explorerDepthLimit ?? 5
          const tree = await window.electronAPI.fs.readTree(path, depth, settings.hiddenFolders, settings.hiddenExtensions)
          set({ fileTree: tree, isLoading: false })
        } catch {
          if (!background) set({ isLoading: false })
        }
      },

      /**
       * Open a workspace folder: set path, start watcher, refresh tree.
       */
      openWorkspace: async (path: string) => {
        cleanupWatcher()
        const recents = get().recentWorkspaces || []
        const filtered = recents.filter(w => w !== path)
        const updatedRecents = [path, ...filtered].slice(0, 5)
        set({ workspacePath: path, fileTree: [], isLoading: true, expandedPaths: new Set(), recentWorkspaces: updatedRecents })
        try {
          if (window.electronAPI?.fs?.watch) {
            await window.electronAPI.fs.watch(path)
            setupWatcher(get)
          }
          if (window.electronAPI?.fs?.readTree) {
            const settings = useSettingsStore.getState()
            const depth = settings.explorerDepthLimit ?? 5
            const tree = await window.electronAPI.fs.readTree(path, depth, settings.hiddenFolders, settings.hiddenExtensions)
            set({ fileTree: tree, isLoading: false })
          }
        } catch {
          set({ isLoading: false })
        }
      },

      /**
       * Create a new project folder under ~/NexusProjects/ and open it.
       * Returns the created path, or null on failure.
       */
      createWorkspace: async (name: string) => {
        if (!window.electronAPI?.fs?.createProjectDir) return null
        try {
          const result = await window.electronAPI.fs.createProjectDir(name)
          if (result?.path) {
            await get().openWorkspace(result.path)
            return result.path
          }
          return null
        } catch {
          return null
        }
      },

      /**
       * Close workspace: stop watcher, clear state.
       */
      closeWorkspace: () => {
        cleanupWatcher()
        if (window.electronAPI?.fs?.unwatch) {
          window.electronAPI.fs.unwatch()
        }
        set({ workspacePath: null, fileTree: [], expandedPaths: new Set() })
      },
    }),
    {
      name: 'nexus-file-store',
      partialize: (state) => ({
        workspacePath: state.workspacePath,
        recentWorkspaces: state.recentWorkspaces || [],
      }),
      // Convert Set to/from Array for JSON serialization
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name)
          if (!str) return null
          const parsed = JSON.parse(str)
          return parsed
        },
        setItem: (name, value) => {
          localStorage.setItem(name, JSON.stringify(value))
        },
        removeItem: (name) => localStorage.removeItem(name),
      },
    }
  )
)
