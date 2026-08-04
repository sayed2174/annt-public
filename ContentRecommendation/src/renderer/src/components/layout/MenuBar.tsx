/**
 * 📋 Menu Bar — VS Code-style horizontal menu with dropdown menus
 * Supports keyboard shortcuts display, hover-switching between menus,
 * and click-outside-to-close behavior.
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { useUIStore } from '../../stores/uiStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useEditorStore } from '../../stores/editorStore'
import { useFileStore } from '../../stores/fileStore'
import { useOutputStore } from '../../stores/outputStore'

/* ── Types ── */
interface MenuItem {
  label: string
  shortcut?: string
  action?: () => void
  divider?: boolean
  disabled?: boolean
}

interface MenuDefinition {
  label: string
  items: MenuItem[]
}

export function MenuBar() {
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [hoverActive, setHoverActive] = useState(false)
  const menuBarRef = useRef<HTMLDivElement>(null)

  // Store hooks
  const {
    toggleSidebar, toggleBottomPanel, toggleRightPanel,
    setCommandPaletteOpen, setSidebarPanel
  } = useUIStore()
  const { toggleTheme, isDark } = useSettingsStore()
  const { closeTab, closeAllTabs, activeTabPath, openTabs } = useEditorStore()
  const { workspacePath, refreshTree } = useFileStore()

  // Close menu on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
        setHoverActive(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openMenu) {
        setOpenMenu(null)
        setHoverActive(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [openMenu])

  const handleMenuClick = (menuLabel: string) => {
    if (openMenu === menuLabel) {
      setOpenMenu(null)
      setHoverActive(false)
    } else {
      setOpenMenu(menuLabel)
      setHoverActive(true)
    }
  }

  const handleMenuHover = (menuLabel: string) => {
    if (hoverActive && openMenu) {
      setOpenMenu(menuLabel)
    }
  }

  const runAction = useCallback((action?: () => void) => {
    if (action) action()
    setOpenMenu(null)
    setHoverActive(false)
  }, [])

  const handleSave = useCallback(async () => {
    const tab = useEditorStore.getState().openTabs.find(
      t => t.path === useEditorStore.getState().activeTabPath
    )
    if (!tab || !window.electronAPI?.fs) return
    const result = await window.electronAPI.fs.writeFile(tab.path, tab.content)
    if (result?.success) useEditorStore.getState().markSaved(tab.path)
  }, [])

  const handleSaveAll = useCallback(async () => {
    const tabs = useEditorStore.getState().openTabs.filter(t => t.isDirty)
    if (!window.electronAPI?.fs) return
    for (const tab of tabs) {
      const result = await window.electronAPI.fs.writeFile(tab.path, tab.content)
      if (result?.success) useEditorStore.getState().markSaved(tab.path)
    }
  }, [])

  const handleOpenFolder = useCallback(async () => {
    if (!window.electronAPI?.dialog) return
    const path = await window.electronAPI.dialog.openFolder()
    if (path) useFileStore.getState().openWorkspace(path)
  }, [])

  const handleImportZip = useCallback(async () => {
    if (!window.electronAPI?.fs?.importZipWorkspace) return
    const path = await window.electronAPI.fs.importZipWorkspace()
    if (path) {
      useFileStore.getState().openWorkspace(path)
      useOutputStore.getState().appendLog('System', `Imported ZIP workspace to: ${path}`, 'info')
    }
  }, [])

  const handleExportZip = useCallback(async () => {
    if (!window.electronAPI?.fs?.exportZipWorkspace || !workspacePath) return
    
    useOutputStore.getState().appendLog('System', `Starting ZIP export for workspace: ${workspacePath}`, 'info')
    
    const result = await window.electronAPI.fs.exportZipWorkspace(workspacePath)
    if (result?.success) {
      useOutputStore.getState().appendLog('System', `Successfully exported workspace to: ${result.path}`, 'info')
      alert(`Workspace successfully exported to:\n${result.path}`)
    } else if (result?.error) {
      useOutputStore.getState().appendLog('System', `Failed to export workspace: ${result.error}`, 'error')
      alert(`Failed to export workspace:\n${result.error}`)
    }
  }, [workspacePath])

  const handleNewFile = useCallback(() => {
    if (!workspacePath) return
    setSidebarPanel('explorer')
  }, [workspacePath])

  /* ── Menu Definitions ── */
  const menus: MenuDefinition[] = [
    {
      label: 'File',
      items: [
        { label: 'New File', shortcut: 'Ctrl+N', action: handleNewFile },
        { label: 'Open Folder...', shortcut: 'Ctrl+K Ctrl+O', action: handleOpenFolder },
        { label: 'Import ZIP...', action: handleImportZip },
        { label: 'Export Workspace as ZIP...', action: handleExportZip, disabled: !workspacePath },
        { label: '', divider: true },
        { label: 'Save', shortcut: 'Ctrl+S', action: handleSave, disabled: !activeTabPath },
        { label: 'Save All', shortcut: 'Ctrl+Shift+S', action: handleSaveAll },
        { label: '', divider: true },
        { label: 'Close Editor', shortcut: 'Ctrl+W', action: () => activeTabPath && closeTab(activeTabPath), disabled: !activeTabPath },
        { label: 'Close All Editors', action: closeAllTabs, disabled: openTabs.length === 0 },
        { label: '', divider: true },
        { label: 'Exit', shortcut: 'Alt+F4', action: () => window.electronAPI?.window?.close() },
      ]
    },
    {
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: 'Ctrl+Z', action: () => document.execCommand('undo') },
        { label: 'Redo', shortcut: 'Ctrl+Y', action: () => document.execCommand('redo') },
        { label: '', divider: true },
        { label: 'Cut', shortcut: 'Ctrl+X', action: () => document.execCommand('cut') },
        { label: 'Copy', shortcut: 'Ctrl+C', action: () => document.execCommand('copy') },
        { label: 'Paste', shortcut: 'Ctrl+V', action: () => document.execCommand('paste') },
        { label: '', divider: true },
        { label: 'Find', shortcut: 'Ctrl+F', action: () => {} },
        { label: 'Replace', shortcut: 'Ctrl+H', action: () => {} },
        { label: 'Find in Files', shortcut: 'Ctrl+Shift+F', action: () => setSidebarPanel('search') },
      ]
    },
    {
      label: 'Selection',
      items: [
        { label: 'Select All', shortcut: 'Ctrl+A', action: () => document.execCommand('selectAll') },
        { label: '', divider: true },
        { label: 'Copy Line Up', shortcut: 'Shift+Alt+↑' },
        { label: 'Copy Line Down', shortcut: 'Shift+Alt+↓' },
        { label: 'Move Line Up', shortcut: 'Alt+↑' },
        { label: 'Move Line Down', shortcut: 'Alt+↓' },
      ]
    },
    {
      label: 'View',
      items: [
        { label: 'Command Palette...', shortcut: 'Ctrl+Shift+P', action: () => setCommandPaletteOpen(true) },
        { label: '', divider: true },
        { label: 'Explorer', shortcut: 'Ctrl+Shift+E', action: () => setSidebarPanel('explorer') },
        { label: 'Search', shortcut: 'Ctrl+Shift+F', action: () => setSidebarPanel('search') },
        { label: 'Source Control', shortcut: 'Ctrl+Shift+G', action: () => setSidebarPanel('git') },
        { label: '', divider: true },
        { label: 'Toggle Sidebar', shortcut: 'Ctrl+B', action: toggleSidebar },
        { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: toggleBottomPanel },
        { label: 'Toggle AI Chat', shortcut: 'Ctrl+Shift+A', action: toggleRightPanel },
        { label: '', divider: true },
        { label: `${isDark ? 'Light' : 'Dark'} Theme`, action: toggleTheme },
      ]
    },
    {
      label: 'Terminal',
      items: [
        { label: 'New Terminal', shortcut: 'Ctrl+Shift+`', action: toggleBottomPanel },
        { label: 'Toggle Terminal', shortcut: 'Ctrl+`', action: toggleBottomPanel },
      ]
    },
    {
      label: 'Help',
      items: [
        { label: 'Keyboard Shortcuts', shortcut: 'Ctrl+K Ctrl+S' },
        { label: '', divider: true },
        { label: 'About Content Recommendation AI', action: () => {
          alert('Content Recommendation AI v1.0')
        }},
      ]
    },
  ]

  return (
    <div className="menu-bar" ref={menuBarRef}>
      {menus.map(menu => (
        <div key={menu.label} className="menu-bar__item-wrap">
          <button
            className={`menu-bar__trigger ${openMenu === menu.label ? 'menu-bar__trigger--active' : ''}`}
            onClick={() => handleMenuClick(menu.label)}
            onMouseEnter={() => handleMenuHover(menu.label)}
          >
            {menu.label}
          </button>

          {openMenu === menu.label && (
            <div className="menu-bar__dropdown">
              {menu.items.map((item, idx) =>
                item.divider ? (
                  <div key={`div-${idx}`} className="menu-bar__divider" />
                ) : (
                  <button
                    key={item.label}
                    className={`menu-bar__menu-item ${item.disabled ? 'menu-bar__menu-item--disabled' : ''}`}
                    onClick={() => !item.disabled && runAction(item.action)}
                    disabled={item.disabled}
                  >
                    <span className="menu-bar__menu-item-label">{item.label}</span>
                    {item.shortcut && (
                      <span className="menu-bar__menu-item-shortcut">{item.shortcut}</span>
                    )}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
