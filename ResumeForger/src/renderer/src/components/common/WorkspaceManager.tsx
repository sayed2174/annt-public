import { useEffect } from 'react'
import { useFileStore } from '../../stores/fileStore'
import { useEditorStore } from '../../stores/editorStore'
import { useAIStore } from '../../stores/aiStore'

export function WorkspaceManager() {
  const workspacePath = useFileStore(s => s.workspacePath)
  const refreshTree = useFileStore(s => s.refreshTree)
  const reloadFileIfClean = useEditorStore(s => s.reloadFileIfClean)
  const setActiveSession = useAIStore(s => s.setActiveSession)

  // 1. Global File System Watcher
  useEffect(() => {
    if (!window.electronAPI?.fs?.onChanged) return

    const unsub = window.electronAPI.fs.onChanged((event: { type: string; path: string }) => {
      if (event.type === 'change') {
        // If a file changes (e.g. edited by an AI Agent on disk), reload the editor content
        reloadFileIfClean(event.path)
      } else if (event.type === 'add' || event.type === 'unlink' || event.type === 'addDir' || event.type === 'unlinkDir') {
        // If files are created or deleted, refresh the File Explorer tree
        refreshTree()
      }
    })

    return unsub
  }, [refreshTree, reloadFileIfClean])

  // 2. Workspace to Session Sync
  // When the user opens a NEW workspace folder (e.g. via File > Open), find a matching session.
  // IMPORTANT: Do NOT depend on activeSessionId — that creates an infinite loop
  // (session switch -> workspace change -> session switch -> ...)
  useEffect(() => {
    if (!workspacePath) return

    // Read activeSessionId imperatively to avoid dependency loop
    const currentSessionId = useAIStore.getState().activeSessionId
    const currentSessions = useAIStore.getState().sessions
    const activeSession = currentSessions.find(s => s.id === currentSessionId)

    // Already synced — do nothing
    if (activeSession?.workspace_path === workspacePath) return

    // Only sync if the workspace change was NOT triggered by a session switch.
    // If the current session has a workspace_path, the user switched sessions
    // (setActiveSession called openWorkspace), so we should NOT override it.
    if (activeSession?.workspace_path) return

    // No session active or session has no workspace — find one for this folder
    const sessionForWorkspace = currentSessions.find(s => s.workspace_path === workspacePath)
    if (sessionForWorkspace && sessionForWorkspace.id !== currentSessionId) {
      setActiveSession(sessionForWorkspace.id)
    }
  }, [workspacePath, setActiveSession])

  return null // Headless orchestrator
}
