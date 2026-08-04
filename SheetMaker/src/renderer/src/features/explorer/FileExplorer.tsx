/**
 * 📂 File Explorer — Enhanced with context menus, rename, delete, new file/folder
 * The workspace path is exposed to the AI store so agents are always workspace-aware.
 */

import { useEffect, useCallback, useState, useRef } from 'react'
import {
  FolderOpen, File, ChevronRight, RefreshCw, FolderPlus, FilePlus,
  Trash2, Edit3, Copy, Download, MoreVertical, Folder, FileArchive
} from 'lucide-react'
import { useFileStore, FileNode } from '../../stores/fileStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'

/* ── Context Menu Item ── */
interface MenuItem { label: string; icon: any; action: () => void; danger?: boolean; divider?: boolean }

export function FileExplorer() {
  const { workspacePath, fileTree, isLoading, refreshTree, expandedPaths, toggleExpand, openWorkspace, copiedPaths, setCopiedPaths } = useFileStore()

  const openFolder = useCallback(async () => {
    if (!window.electronAPI?.dialog) return
    const path = await window.electronAPI.dialog.openFolder()
    if (path) {
      openWorkspace(path)
    }
  }, [])

  const importZip = useCallback(async () => {
    if (!window.electronAPI?.fs?.importZipWorkspace) return
    const path = await window.electronAPI.fs.importZipWorkspace()
    if (path) {
      openWorkspace(path)
    }
  }, [])

  useEffect(() => {
    if (workspacePath) refreshTree()
  }, [workspacePath])



  // Context menu state
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; node: FileNode | null } | null>(null)
  const ctxRef = useRef<HTMLDivElement>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [creatingIn, setCreatingIn] = useState<{ dir: string; type: 'file' | 'folder' } | null>(null)
  const [createName, setCreateName] = useState('')

  // Close context menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ctxRef.current && !ctxRef.current.contains(e.target as Node)) setCtxMenu(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault()
    e.stopPropagation()
    setCtxMenu({ x: e.clientX, y: e.clientY, node })
  }

  const handleDelete = async (nodePath: string) => {
    setCtxMenu(null)
    if (!window.electronAPI?.fs?.delete) return
    if (!confirm(`Delete "${nodePath.split(/[/\\]/).pop()}"? This cannot be undone.`)) return
    const result = await window.electronAPI.fs.delete(nodePath)
    if (result?.error) { showToast(`Delete failed: ${result.error}`, 'error') }
    else { showToast('Deleted', 'success'); refreshTree() }
  }

  const handleStartRename = (node: FileNode) => {
    setCtxMenu(null)
    setRenaming(node.path)
    setRenameValue(node.name)
  }

  const handleRename = async (oldPath: string) => {
    if (!renameValue.trim() || !window.electronAPI?.fs?.rename) { setRenaming(null); return }
    const dir = oldPath.substring(0, oldPath.lastIndexOf(oldPath.includes('/') ? '/' : '\\'))
    const sep = oldPath.includes('/') ? '/' : '\\'
    const newPath = `${dir}${sep}${renameValue.trim()}`
    if (newPath === oldPath) { setRenaming(null); return }
    const result = await window.electronAPI.fs.rename(oldPath, newPath)
    if (result?.error) showToast(`Rename failed: ${result.error}`, 'error')
    else { showToast('Renamed', 'success'); refreshTree() }
    setRenaming(null)
  }

  const handleNewFile = (dir: string) => {
    setCtxMenu(null)
    setCreatingIn({ dir, type: 'file' })
    setCreateName('')
  }

  const handleNewFolder = (dir: string) => {
    setCtxMenu(null)
    setCreatingIn({ dir, type: 'folder' })
    setCreateName('')
  }

  const handleCreate = async () => {
    if (!creatingIn || !createName.trim()) { setCreatingIn(null); return }
    const sep = creatingIn.dir.includes('/') ? '/' : '\\'
    const fullPath = `${creatingIn.dir}${sep}${createName.trim()}`
    if (creatingIn.type === 'file') {
      const result = await window.electronAPI.fs.createFile(fullPath)
      if (result?.error) showToast(`Failed: ${result.error}`, 'error')
      else showToast('File created', 'success')
    } else {
      const result = await window.electronAPI.fs.createDir(fullPath)
      if (result?.error) showToast(`Failed: ${result.error}`, 'error')
      else showToast('Folder created', 'success')
    }
    refreshTree()
    setCreatingIn(null)
  }

  const handleNewFileRoot = () => {
    if (!workspacePath) return
    setCreatingIn({ dir: workspacePath, type: 'file' })
    setCreateName('')
  }

  const handleNewFolderRoot = () => {
    if (!workspacePath) return
    setCreatingIn({ dir: workspacePath, type: 'folder' })
    setCreateName('')
  }

  const handleCopy = async (paths: string[]) => {
    setCopiedPaths(paths)
    if (window.electronAPI?.fs?.clipboardSetFiles) {
      try {
        await window.electronAPI.fs.clipboardSetFiles(paths)
      } catch (e) {
        console.error('Failed to sync to system clipboard:', e)
      }
    }
    if (paths.length === 1) {
      const name = paths[0].split(/[/\\]/).pop() || ''
      showToast(`Copied "${name}"`, 'info')
    } else {
      showToast(`Copied ${paths.length} items`, 'info')
    }
  }

  const handlePaste = async (destDir: string) => {
    let pathsToPaste = copiedPaths
    if (pathsToPaste.length === 0) {
      if (window.electronAPI?.fs?.clipboardGetFiles) {
        try {
          pathsToPaste = await window.electronAPI.fs.clipboardGetFiles()
        } catch (e) {
          console.error('Failed to get files from system clipboard:', e)
        }
      }
    }

    if (!pathsToPaste || pathsToPaste.length === 0) {
      showToast('Clipboard is empty', 'warning')
      return
    }

    if (!window.electronAPI?.fs?.copy) {
      showToast('Copy API not available', 'error')
      return
    }

    showToast('Pasting items...', 'info')
    let successCount = 0
    let failCount = 0

    for (const srcPath of pathsToPaste) {
      const name = srcPath.split(/[/\\]/).pop() || 'file'
      const destPath = `${destDir}${destDir.includes('/') ? '/' : '\\'}${name}`
      try {
        const result = await window.electronAPI.fs.copy(srcPath, destPath)
        if (result) {
          successCount++
        } else {
          failCount++
        }
      } catch (e) {
        failCount++
      }
    }

    if (failCount > 0) {
      showToast(`Paste completed. Copied ${successCount} items. Failed for ${failCount} items.`, 'warning')
    } else {
      showToast(`Successfully pasted ${successCount} items`, 'success')
    }
    refreshTree()
  }

  const handleCompressToZip = async (node: FileNode) => {
    setCtxMenu(null)
    if (!window.electronAPI?.fs?.compressToZip) {
      showToast("ZIP Compression not supported", "error")
      return
    }

    if (!workspacePath) return

    const outputZip = node.path.replace(/\/$/, '').replace(/\\$/, '') + '.zip'
    showToast("Compressing into ZIP...", "info")

    try {
      const res = await window.electronAPI.fs.compressToZip(node.path, outputZip, workspacePath)
      if (res && res.success) {
        showToast("Compressed successfully to " + outputZip.split(/[/\\]/).pop(), "success")
        refreshTree()
      } else {
        showToast("Compression failed", "error")
      }
    } catch (e: any) {
      showToast("Compression error: " + e.message, "error")
    }
  }

  const handleExtractArchive = async (node: FileNode) => {
    setCtxMenu(null)
    if (!window.electronAPI?.fs?.extractArchive) {
      showToast("ZIP Extraction not supported", "error")
      return
    }

    if (!workspacePath) return

    const cleanPath = node.path.replace(/\.[^/\\.]+$/, '')
    const extractTo = cleanPath + '_extracted'
    showToast("Extracting archive...", "info")

    try {
      const res = await window.electronAPI.fs.extractArchive(node.path, extractTo, workspacePath)
      if (res && res.success) {
        showToast("Archive extracted successfully", "success")
        refreshTree()
      } else {
        showToast("Extraction failed", "error")
      }
    } catch (e: any) {
      showToast("Extraction error: " + e.message, "error")
    }
  }

  const workspaceName = workspacePath?.split(/[/\\]/).pop() || 'No Folder Open'

  return (
    <>
      <div className="sidebar__header">
        <span title={workspacePath || undefined}>{workspaceName}</span>
        <div className="sidebar__header-actions">
          <button className="sidebar__header-btn" onClick={() => refreshTree()} title="Refresh">
            <RefreshCw className={isLoading ? 'animate-spin' : ''} />
          </button>
          <button className="sidebar__header-btn" onClick={importZip} title="Import ZIP Workspace"><FileArchive size={14} /></button>
          <button className="sidebar__header-btn" onClick={handleNewFileRoot} title="New File"><FilePlus /></button>
          <button className="sidebar__header-btn" onClick={handleNewFolderRoot} title="New Folder"><FolderPlus /></button>
        </div>
      </div>

      <div className="file-tree" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        {!workspacePath ? (
          <div style={{ padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="glass-card" style={{
              padding: '16px', borderRadius: 'var(--radius-lg)', textAlign: 'center',
              display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center',
              background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-subtle)'
            }}>
              <FolderOpen size={28} style={{ color: 'var(--accent)', opacity: 0.8 }} />
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                Open a local folder or import a zip file to start development
              </div>
            </div>
            
            <button className="glass-card" onClick={openFolder} style={{
              padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '12px',
              fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: '8px', color: 'var(--accent)', width: '100%',
              border: '1px solid var(--border)', background: 'none'
            }}>
              <FolderOpen size={14} /> Open Folder
            </button>
            
            <button className="glass-card" onClick={importZip} style={{
              padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '12px',
              fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: '8px', color: 'var(--text-secondary)', width: '100%',
              border: '1px solid var(--border)', background: 'none'
            }}>
              <FileArchive size={14} /> Import ZIP
            </button>
          </div>
        ) : (
          <>
            {/* Inline create input at the root level */}
            {creatingIn && creatingIn.dir === workspacePath && (
              <div style={{ padding: '4px 8px', display: 'flex', gap: 4 }}>
                <input
                  autoFocus
                  value={createName}
                  onChange={e => setCreateName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setCreatingIn(null) }}
                  onBlur={handleCreate}
                  placeholder={creatingIn.type === 'file' ? 'filename.ext' : 'folder name'}
                  style={{
                    flex: 1, background: 'var(--bg-input)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)',
                    padding: '3px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit'
                  }}
                />
              </div>
            )}

            {fileTree.map(node => (
              <TreeNode
                key={node.path}
                node={node}
                depth={0}
                expandedPaths={expandedPaths}
                onToggle={toggleExpand}
                onContextMenu={handleContextMenu}
                renaming={renaming}
                renameValue={renameValue}
                setRenameValue={setRenameValue}
                onRename={handleRename}
                onCancelRename={() => setRenaming(null)}
                creatingIn={creatingIn}
                createName={createName}
                setCreateName={setCreateName}
                onHandleCreate={handleCreate}
                onCancelCreate={() => setCreatingIn(null)}
              />
            ))}
          </>
        )}
      </div>

      {/* Context Menu */}
      {ctxMenu && ctxMenu.node && (
        <div ref={ctxRef} style={{
          position: 'fixed', left: ctxMenu.x, top: ctxMenu.y, zIndex: 999,
          background: 'var(--bg-elevated)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
          padding: 4, minWidth: 180,
        }}>
          {ctxMenu.node.isDirectory && (
            <>
              <CtxItem icon={<FilePlus size={14} />} label="New File" onClick={() => handleNewFile(ctxMenu.node!.path)} />
              <CtxItem icon={<FolderPlus size={14} />} label="New Folder" onClick={() => handleNewFolder(ctxMenu.node!.path)} />
              <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
            </>
          )}

          {/* Zip/Unzip archive options */}
          {ctxMenu.node.name.toLowerCase().endsWith('.zip') && (
            <>
              <CtxItem icon={<FileArchive size={14} style={{ color: 'var(--accent)' }} />} label="Extract Zip Here" onClick={() => handleExtractArchive(ctxMenu.node!)} />
              <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
            </>
          )}
          
          <CtxItem icon={<FileArchive size={14} />} label="Compress to ZIP" onClick={() => handleCompressToZip(ctxMenu.node!)} />
          <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />

          <CtxItem icon={<Edit3 size={14} />} label="Rename" onClick={() => handleStartRename(ctxMenu.node!)} />
          <CtxItem icon={<Copy size={14} />} label="Copy File" onClick={() => { handleCopy([ctxMenu.node!.path]); setCtxMenu(null) }} />
          <CtxItem icon={<Copy size={14} />} label="Copy Path" onClick={() => { navigator.clipboard.writeText(ctxMenu.node!.path); setCtxMenu(null); showToast('Path copied', 'info') }} />

          {copiedPaths.length > 0 && (
            <CtxItem icon={<Download size={14} />} label={copiedPaths.length === 1 ? "Paste File" : `Paste (${copiedPaths.length} items)`} onClick={() => {
              const destDir = ctxMenu.node!.isDirectory ? ctxMenu.node!.path : ctxMenu.node!.path.substring(0, ctxMenu.node!.path.lastIndexOf(ctxMenu.node!.path.includes('/') ? '/' : '\\'))
              handlePaste(destDir)
              setCtxMenu(null)
            }} />
          )}

          <div style={{ height: 1, background: 'var(--border)', margin: '4px 0' }} />
          <CtxItem icon={<Trash2 size={14} />} label="Delete" danger onClick={() => handleDelete(ctxMenu.node!.path)} />
        </div>
      )}
    </>
  )
}

/* ── Context Menu Item Component ── */
function CtxItem({ icon, label, onClick, danger }: { icon: any; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '6px 10px',
      border: 'none', cursor: 'pointer', borderRadius: 'var(--radius-sm)', fontSize: 12, fontFamily: 'inherit',
      background: 'none', color: danger ? 'var(--error)' : 'var(--text-primary)', textAlign: 'left',
    }} onMouseOver={e => e.currentTarget.style.background = danger ? 'var(--error-muted)' : 'var(--hover)'}
       onMouseOut={e => e.currentTarget.style.background = 'none'}>
      {icon} {label}
    </button>
  )
}

/* ── Tree Node ── */
function TreeNode({ node, depth, expandedPaths, onToggle, onContextMenu, renaming, renameValue, setRenameValue, onRename, onCancelRename, creatingIn, createName, setCreateName, onHandleCreate, onCancelCreate }: {
  node: FileNode; depth: number; expandedPaths: Set<string>; onToggle: (p: string) => void
  onContextMenu: (e: React.MouseEvent, node: FileNode) => void
  renaming: string | null; renameValue: string; setRenameValue: (v: string) => void
  onRename: (path: string) => void; onCancelRename: () => void
  creatingIn: { dir: string; type: 'file' | 'folder' } | null; createName: string; setCreateName: (v: string) => void
  onHandleCreate: () => void; onCancelCreate: () => void
}) {
  const addTab = useEditorStore(s => s.addTab)
  const activeTabPath = useEditorStore(s => s.activeTabPath)
  const isExpanded = expandedPaths.has(node.path)
  const isActive = activeTabPath === node.path
  const isRenaming = renaming === node.path

  const handleClick = async () => {
    if (node.isDirectory) {
      onToggle(node.path)
    } else {
      if (!window.electronAPI?.fs) return
      
      const ext = (node.extension || node.name.split('.').pop() || '').toLowerCase()
      const isPptWorkspaceFile = node.path.includes('.awms/ppt') || node.path.includes('.awms\\ppt')
      const isBinary = ['docx', 'xlsx', 'pptx', 'ppt', 'pptjson', 'pdf', 'zip', 'png', 'jpg', 'jpeg', 'gif', 'ico', 'exe', 'bin'].includes(ext) || isPptWorkspaceFile

      if (isBinary) {
        addTab({
          path: node.path,
          name: node.name,
          extension: isPptWorkspaceFile ? 'pptjson' : ext,
          content: '',
          language: ext === 'docx' ? 'docx' : ['pptx', 'ppt', 'pptjson'].includes(ext) || isPptWorkspaceFile ? 'json' : 'binary'
        })
        return
      }

      try {
        const result = await window.electronAPI.fs.readFile(node.path)
        if (result && !result.error) {
          addTab({ path: result.path, name: result.name, extension: result.extension, content: result.content, language: '' })
        }
      } catch {
        addTab({ path: node.path, name: node.name, extension: ext, content: '', language: 'binary' })
      }
    }
  }

  return (
    <div>
      <div
        className={`file-tree__item file-node-animated ${isActive ? 'file-tree__item--active glow-indicator-active' : ''}`}
        style={{ paddingLeft: 8 + depth * 12 }}
        onClick={isRenaming ? undefined : handleClick}
        onContextMenu={e => onContextMenu(e, node)}
      >
        {node.isDirectory && (
          <ChevronRight className={`file-tree__chevron ${isExpanded ? 'file-tree__chevron--open' : ''}`} />
        )}
        {node.isDirectory
          ? <FolderOpen className="file-tree__icon" style={{ color: 'var(--warning)' }} />
          : <File className="file-tree__icon" style={{ color: getFileColor(node.extension || '') }} />
        }
        {isRenaming ? (
          <input
            autoFocus
            value={renameValue}
            onChange={e => setRenameValue(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onRename(node.path); if (e.key === 'Escape') onCancelRename() }}
            onBlur={() => onRename(node.path)}
            onClick={e => e.stopPropagation()}
            style={{
              flex: 1, background: 'var(--bg-input)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)',
              padding: '1px 4px', fontSize: 12, color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit',
            }}
          />
        ) : (
          <span className="file-tree__name truncate">{node.name}</span>
        )}
      </div>

      {node.isDirectory && isExpanded && (
        <>
          {/* Inline create input for this folder */}
          {creatingIn && creatingIn.dir === node.path && (
            <div style={{ paddingLeft: 8 + (depth + 1) * 12, display: 'flex', gap: 4, padding: '2px 8px 2px ' + (8 + (depth + 1) * 12) + 'px' }}>
              <input
                autoFocus
                value={createName}
                onChange={e => setCreateName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') onHandleCreate(); if (e.key === 'Escape') onCancelCreate() }}
                onBlur={onHandleCreate}
                placeholder={creatingIn.type === 'file' ? 'filename.ext' : 'folder name'}
                style={{
                  flex: 1, background: 'var(--bg-input)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-sm)',
                  padding: '2px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit',
                }}
              />
            </div>
          )}
          {node.children?.map(child => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              expandedPaths={expandedPaths}
              onToggle={onToggle}
              onContextMenu={onContextMenu}
              renaming={renaming}
              renameValue={renameValue}
              setRenameValue={setRenameValue}
              onRename={onRename}
              onCancelRename={onCancelRename}
              creatingIn={creatingIn}
              createName={createName}
              setCreateName={setCreateName}
              onHandleCreate={onHandleCreate}
              onCancelCreate={onCancelCreate}
            />
          ))}
        </>
      )}
    </div>
  )
}

function getFileColor(ext: string): string {
  const colors: Record<string, string> = {
    ts: '#3178c6', tsx: '#3178c6', js: '#f7df1e', jsx: '#f7df1e',
    py: '#3776ab', rs: '#dea584', go: '#00add8', java: '#ed8b00',
    html: '#e34f26', css: '#1572b6', scss: '#cc6699', json: '#a6e22e',
    md: '#519aba', yml: '#cb171e', yaml: '#cb171e', sql: '#e38c00',
    sh: '#89e051', env: '#ecd53f', toml: '#9c4121',
  }
  return colors[ext] || 'var(--text-tertiary)'
}
