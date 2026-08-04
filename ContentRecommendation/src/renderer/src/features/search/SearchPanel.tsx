/**
 * 🔍 Search Panel — Global workspace search with results tree
 * Searches across all files in the workspace using the native fs:searchFiles IPC.
 * Clicking a result opens the file in the editor at the matched line.
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import {
  Search, ChevronRight, ChevronDown, ListFilter,
  CaseSensitive, WholeWord, Regex, FileText, Loader2, X,
  Edit3, Save, Copy
} from 'lucide-react'
import { useFileStore } from '../../stores/fileStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'

/* ── Types ── */
interface SearchMatch {
  line: number
  text: string
}

interface SearchResult {
  path: string
  matches: SearchMatch[]
}

export function SearchPanel() {
  const { workspacePath } = useFileStore()
  const addTab = useEditorStore(s => s.addTab)

  const [searchQuery, setSearchQuery] = useState('')
  const [replaceQuery, setReplaceQuery] = useState('')
  const [showReplace, setShowReplace] = useState(false)
  const [isSearching, setIsSearching] = useState(false)

  // Toggles
  const [matchCase, setMatchCase] = useState(false)
  const [matchWord, setMatchWord] = useState(false)
  const [useRegex, setUseRegex] = useState(false)

  // Advanced toggles & settings
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [includeQuery, setIncludeQuery] = useState('')
  const [excludeQuery, setExcludeQuery] = useState('')
  const [maxFileSize, setMaxFileSize] = useState('5MB')
  const [isReplacing, setIsReplacing] = useState(false)

  // Results
  const [results, setResults] = useState<SearchResult[]>([])
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set())
  const [hasSearched, setHasSearched] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  // Debounce ref
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const totalMatches = results.reduce((sum, r) => sum + r.matches.length, 0)

  // Notepad State & Handlers
  const [editingFile, setEditingFile] = useState<{ path: string; name: string; content: string } | null>(null)

  const handleOpenNotepad = async (filePath: string) => {
    if (!window.electronAPI?.fs?.readFile) return
    try {
      const result = await window.electronAPI.fs.readFile(filePath)
      if (result && !result.error) {
        setEditingFile({
          path: result.path,
          name: result.name,
          content: result.content
        })
      } else {
        showToast('Failed to open file: ' + (result?.error || 'Unknown error'), 'error')
      }
    } catch (e: any) {
      showToast('Error opening file: ' + (e.message || e), 'error')
    }
  }

  const handleSaveInNotepad = async (content: string) => {
    if (!editingFile) return
    try {
      const result = await window.electronAPI.fs.writeFile(editingFile.path, content)
      if (result && !result.error) {
        setEditingFile(prev => prev ? { ...prev, content } : null)
        showToast('Changes saved successfully', 'success')
        handleSearch()
      } else {
        showToast(`Save failed: ${result?.error || 'Unknown error'}`, 'error')
      }
    } catch (e: any) {
      showToast(`Error saving file: ${e.message || e}`, 'error')
    }
  }

  const handleRenameInNotepad = async (newName: string) => {
    if (!editingFile || !newName.trim() || newName === editingFile.name) return
    const sep = editingFile.path.includes('/') ? '/' : '\\'
    const parentDir = editingFile.path.substring(0, editingFile.path.lastIndexOf(sep))
    const newPath = `${parentDir}${sep}${newName}`
    
    try {
      const result = await window.electronAPI.fs.rename(editingFile.path, newPath)
      if (result && !result.error) {
        setEditingFile(prev => prev ? { ...prev, path: newPath, name: newName } : null)
        showToast('File renamed successfully', 'success')
        handleSearch()
      } else {
        showToast(`Rename failed: ${result?.error || 'Unknown error'}`, 'error')
      }
    } catch (e: any) {
      showToast(`Error renaming file: ${e.message || e}`, 'error')
    }
  }

  const handleCopyInNotepad = () => {
    if (!editingFile) return
    navigator.clipboard.writeText(editingFile.content)
    showToast('Copied content to clipboard', 'success')
  }

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim() || !workspacePath) return
    if (!window.electronAPI?.fs?.searchFiles) return

    setIsSearching(true)
    setSearchError(null)
    setHasSearched(true)

    try {
      let maxFileSizeB: number | undefined
      if (maxFileSize) {
        const match = maxFileSize.match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)?$/i)
        if (match) {
          const val = parseFloat(match[1])
          const unit = match[2]?.toUpperCase()
          if (unit === 'KB') maxFileSizeB = val * 1024
          else if (unit === 'MB') maxFileSizeB = val * 1024 * 1024
          else if (unit === 'GB') maxFileSizeB = val * 1024 * 1024 * 1024
          else maxFileSizeB = val
        }
      }

      const res = await window.electronAPI.fs.searchFiles(workspacePath, searchQuery, {
        matchCase,
        matchWord,
        useRegex,
        include: showAdvanced && includeQuery.trim() ? includeQuery : undefined,
        exclude: showAdvanced && excludeQuery.trim() ? excludeQuery : undefined,
        maxFileSize: maxFileSizeB
      }) as any

      if (res?.error) {
        setSearchError(res.error)
        setResults([])
      } else {
        setResults(res || [])
        // Auto-expand all files if few results
        if (res && res.length <= 10) {
          setExpandedFiles(new Set(res.map((r: SearchResult) => r.path)))
        } else {
          setExpandedFiles(new Set())
        }
      }
    } catch (err: any) {
      setSearchError(err.message || 'Search failed')
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }, [searchQuery, workspacePath, matchCase, matchWord, useRegex, showAdvanced, includeQuery, excludeQuery, maxFileSize])

  const handleInputChange = (value: string) => {
    setSearchQuery(value)
    // Auto-search after a short delay
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    if (value.trim().length >= 2) {
      searchTimerRef.current = setTimeout(() => {
        handleSearchAuto(value)
      }, 500)
    } else if (value.trim().length === 0) {
      setResults([])
      setHasSearched(false)
    }
  }

  const handleSearchAuto = async (query: string) => {
    if (!query.trim() || !workspacePath) return
    if (!window.electronAPI?.fs?.searchFiles) return

    setIsSearching(true)
    setSearchError(null)
    setHasSearched(true)

    try {
      let maxFileSizeB: number | undefined
      if (maxFileSize) {
        const match = maxFileSize.match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)?$/i)
        if (match) {
          const val = parseFloat(match[1])
          const unit = match[2]?.toUpperCase()
          if (unit === 'KB') maxFileSizeB = val * 1024
          else if (unit === 'MB') maxFileSizeB = val * 1024 * 1024
          else if (unit === 'GB') maxFileSizeB = val * 1024 * 1024 * 1024
          else maxFileSizeB = val
        }
      }

      const res = await window.electronAPI.fs.searchFiles(workspacePath, query, {
        matchCase,
        matchWord,
        useRegex,
        include: showAdvanced && includeQuery.trim() ? includeQuery : undefined,
        exclude: showAdvanced && excludeQuery.trim() ? excludeQuery : undefined,
        maxFileSize: maxFileSizeB
      }) as any

      if (res?.error) {
        setSearchError(res.error)
        setResults([])
      } else {
        setResults(res || [])
        if (res && res.length <= 10) {
          setExpandedFiles(new Set(res.map((r: SearchResult) => r.path)))
        } else {
          setExpandedFiles(new Set())
        }
      }
    } catch (err: any) {
      setSearchError(err.message || 'Search failed')
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const handleReplaceAll = async () => {
    if (!searchQuery.trim() || !workspacePath) return
    if (!window.electronAPI?.fs?.replaceFiles) {
      setSearchError('Replace action is not supported on this platform.')
      return
    }

    const confirmReplace = window.confirm(
      `Are you sure you want to replace all occurrences of "${searchQuery}" with "${replaceQuery}" in the workspace?\n\nThis will edit your workspace files directly.`
    )
    if (!confirmReplace) return

    setIsReplacing(true)
    setSearchError(null)

    try {
      let maxFileSizeB: number | undefined
      if (maxFileSize) {
        const match = maxFileSize.match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)?$/i)
        if (match) {
          const val = parseFloat(match[1])
          const unit = match[2]?.toUpperCase()
          if (unit === 'KB') maxFileSizeB = val * 1024
          else if (unit === 'MB') maxFileSizeB = val * 1024 * 1024
          else if (unit === 'GB') maxFileSizeB = val * 1024 * 1024 * 1024
          else maxFileSizeB = val
        }
      }

      const res = await window.electronAPI.fs.replaceFiles(
        workspacePath,
        searchQuery,
        replaceQuery,
        {
          matchCase,
          matchWord,
          useRegex,
          include: showAdvanced && includeQuery.trim() ? includeQuery : undefined,
          exclude: showAdvanced && excludeQuery.trim() ? excludeQuery : undefined,
          maxFileSize: maxFileSizeB
        }
      )

      if (res?.error) {
        setSearchError(res.error)
      } else {
        alert(
          `Successfully replaced occurrences!\n\nFiles affected: ${res.filesAffected}\nTotal replacements made: ${res.replacementsMade}`
        )
        handleSearch()
      }
    } catch (err: any) {
      setSearchError(err.message || 'Replace failed')
    } finally {
      setIsReplacing(false)
    }
  }

  const toggleFileExpand = (filePath: string) => {
    setExpandedFiles(prev => {
      const next = new Set(prev)
      if (next.has(filePath)) next.delete(filePath)
      else next.add(filePath)
      return next
    })
  }

  const handleClickMatch = async (filePath: string, _line: number) => {
    if (!window.electronAPI?.fs?.readFile) return
    const result = await window.electronAPI.fs.readFile(filePath)
    if (result && !result.error) {
      addTab({
        path: result.path,
        name: result.name,
        extension: result.extension,
        content: result.content,
        language: getLanguageFromExt(result.extension)
      })
    }
  }

  const clearSearch = () => {
    setSearchQuery('')
    setResults([])
    setHasSearched(false)
    setSearchError(null)
  }

  const getRelativePath = (fullPath: string) => {
    if (!workspacePath) return fullPath
    const normalized = fullPath.replace(/\\/g, '/')
    const normalizedWs = workspacePath.replace(/\\/g, '/')
    if (normalized.startsWith(normalizedWs)) {
      return normalized.slice(normalizedWs.length + 1)
    }
    return fullPath
  }

  const getFileName = (fullPath: string) => {
    return fullPath.replace(/\\/g, '/').split('/').pop() || fullPath
  }

  const getFileDir = (fullPath: string) => {
    const rel = getRelativePath(fullPath)
    const parts = rel.split('/')
    if (parts.length <= 1) return ''
    return parts.slice(0, -1).join('/')
  }

  if (!workspacePath) {
    return (
      <div style={{ padding: 16, textAlign: 'center' }}>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Please open a folder to search across files.
        </p>
      </div>
    )
  }

  const ToggleButton = ({ active, icon: Icon, onClick, title }: any) => (
    <button
      onClick={onClick}
      title={title}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
        background: active ? 'var(--accent-muted)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-tertiary)',
        border: '1px solid',
        borderColor: active ? 'var(--accent)' : 'transparent',
        borderRadius: 4,
        cursor: 'pointer'
      }}
    >
      <Icon size={14} />
    </button>
  )

  return (
    <>
      <div className="sidebar__header">
        <span>Search</span>
        <div className="sidebar__header-actions">
          {isSearching && (
            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)' }} />
          )}
          <button className="sidebar__header-btn" onClick={handleSearch} title="Search">
            <Search size={14} />
          </button>
          <button
            className="sidebar__header-btn"
            onClick={() => setShowAdvanced(!showAdvanced)}
            title="Toggle Advanced Search Options"
            style={{ color: showAdvanced ? 'var(--accent)' : 'inherit' }}
          >
            <ListFilter size={14} />
          </button>
          {hasSearched && (
            <button className="sidebar__header-btn" onClick={clearSearch} title="Clear Search">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
          <button
            onClick={() => setShowReplace(!showReplace)}
            style={{
              background: 'none', border: 'none', color: 'var(--text-secondary)',
              cursor: 'pointer', padding: 4, marginTop: 2
            }}
          >
            {showReplace ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ position: 'relative' }}>
              <input
                value={searchQuery}
                onChange={e => handleInputChange(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSearch() }}
                placeholder="Search"
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '4px 68px 4px 6px',
                  fontSize: 12,
                  color: 'var(--text-primary)',
                  outline: 'none',
                  fontFamily: 'inherit'
                }}
              />
              <div style={{ position: 'absolute', right: 4, top: 4, display: 'flex', gap: 2 }}>
                <ToggleButton active={matchCase} icon={CaseSensitive} onClick={() => setMatchCase(!matchCase)} title="Match Case" />
                <ToggleButton active={matchWord} icon={WholeWord} onClick={() => setMatchWord(!matchWord)} title="Match Whole Word" />
                <ToggleButton active={useRegex} icon={Regex} onClick={() => setUseRegex(!useRegex)} title="Use Regular Expression" />
              </div>
            </div>

            {showReplace && (
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <input
                    value={replaceQuery}
                    onChange={e => setReplaceQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleReplaceAll() }}
                    placeholder="Replace"
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '4px 6px',
                      fontSize: 12,
                      color: 'var(--text-primary)',
                      outline: 'none',
                      fontFamily: 'inherit'
                    }}
                  />
                </div>
                <button
                  onClick={handleReplaceAll}
                  disabled={isReplacing || !searchQuery.trim()}
                  title="Replace All"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px 8px',
                    height: 26,
                    background: 'var(--accent)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: 600,
                    opacity: isReplacing || !searchQuery.trim() ? 0.5 : 1
                  }}
                >
                  {isReplacing ? (
                    <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    'Replace All'
                  )}
                </button>
              </div>
            )}

            {showAdvanced && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                padding: '8px 10px',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(255, 255, 255, 0.02)',
                marginTop: 2
              }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Advanced Filters
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Files to include</label>
                  <input
                    value={includeQuery}
                    onChange={e => setIncludeQuery(e.target.value)}
                    placeholder="e.g. *.rs, *.js (comma separated)"
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '3px 6px',
                      fontSize: 11,
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Files to exclude</label>
                  <input
                    value={excludeQuery}
                    onChange={e => setExcludeQuery(e.target.value)}
                    placeholder="e.g. node_modules, target"
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '3px 6px',
                      fontSize: 11,
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Max file size limit</label>
                  <input
                    value={maxFileSize}
                    onChange={e => setMaxFileSize(e.target.value)}
                    placeholder="e.g. 5MB, 500KB"
                    style={{
                      width: '100%',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '3px 6px',
                      fontSize: 11,
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary bar */}
        {hasSearched && !isSearching && !searchError && (
          <div style={{
            fontSize: 11, color: 'var(--text-tertiary)', padding: '4px 0',
            borderBottom: '1px solid var(--border)', marginBottom: 4
          }}>
            {results.length > 0
              ? `${totalMatches} result${totalMatches !== 1 ? 's' : ''} in ${results.length} file${results.length !== 1 ? 's' : ''}`
              : 'No results found.'
            }
          </div>
        )}

        {/* Error */}
        {searchError && (
          <div style={{
            fontSize: 11, color: 'var(--error)', padding: '8px',
            background: 'var(--error-muted)', borderRadius: 'var(--radius-sm)'
          }}>
            {searchError}
          </div>
        )}

        {/* Results tree */}
        <div style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 220px)' }}>
          {isSearching ? (
            <div style={{ padding: 24, textAlign: 'center' }}>
              <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', color: 'var(--accent)', margin: '0 auto 8px' }} />
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Searching workspace...</p>
            </div>
          ) : (
            results.map(fileResult => (
              <div key={fileResult.path} style={{ marginBottom: 2 }}>
                {/* File header */}
                <button
                  onClick={() => toggleFileExpand(fileResult.path)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, width: '100%',
                    padding: '4px 6px', border: 'none', cursor: 'pointer',
                    background: 'none', color: 'var(--text-primary)', fontSize: 12,
                    fontFamily: 'inherit', textAlign: 'left', borderRadius: 'var(--radius-sm)',
                  }}
                  onMouseOver={e => e.currentTarget.style.background = 'var(--hover)'}
                  onMouseOut={e => e.currentTarget.style.background = 'none'}
                >
                  {expandedFiles.has(fileResult.path)
                    ? <ChevronDown size={12} style={{ flexShrink: 0 }} />
                    : <ChevronRight size={12} style={{ flexShrink: 0 }} />
                  }
                  <FileText size={14} style={{ flexShrink: 0, color: 'var(--accent)' }} />
                  <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {getFileName(fileResult.path)}
                  </span>
                  <span style={{ color: 'var(--text-tertiary)', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {getFileDir(fileResult.path)}
                  </span>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenNotepad(fileResult.path);
                      }}
                      title="Edit in Popup Notepad"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-tertiary)',
                        cursor: 'pointer',
                        padding: '2px 4px',
                        borderRadius: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onMouseOver={e => e.currentTarget.style.color = 'var(--accent)'}
                      onMouseOut={e => e.currentTarget.style.color = 'var(--text-tertiary)'}
                    >
                      <Edit3 size={12} />
                    </button>
                    <span style={{
                      background: 'var(--accent-muted)', color: 'var(--accent)',
                      borderRadius: 10, padding: '1px 6px', fontSize: 10, fontWeight: 600,
                    }}>
                      {fileResult.matches.length}
                    </span>
                  </div>
                </button>

                {/* Match lines */}
                {expandedFiles.has(fileResult.path) && (
                  <div style={{ paddingLeft: 24 }}>
                    {fileResult.matches.map((match, idx) => (
                      <button
                        key={`${fileResult.path}-${match.line}-${idx}`}
                        onClick={() => handleClickMatch(fileResult.path, match.line)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                          padding: '3px 6px', border: 'none', cursor: 'pointer',
                          background: 'none', color: 'var(--text-secondary)', fontSize: 12,
                          fontFamily: 'var(--font-mono, monospace)', textAlign: 'left',
                          borderRadius: 'var(--radius-sm)',
                        }}
                        onMouseOver={e => e.currentTarget.style.background = 'var(--hover)'}
                        onMouseOut={e => e.currentTarget.style.background = 'none'}
                        title={`Line ${match.line}: ${match.text}`}
                      >
                        <span style={{
                          color: 'var(--text-tertiary)', fontSize: 10, minWidth: 30,
                          textAlign: 'right', flexShrink: 0
                        }}>
                          {match.line}
                        </span>
                        <HighlightedText text={match.text} query={searchQuery} useRegex={useRegex} matchCase={matchCase} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {/* Empty state */}
          {!isSearching && !hasSearched && (
            <div style={{ padding: 24, textAlign: 'center' }}>
              <Search size={32} style={{ color: 'var(--text-tertiary)', margin: '0 auto 12px', opacity: 0.3 }} />
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                Type to search across all files in your workspace.
              </p>
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, opacity: 0.7 }}>
                Press Enter or wait for auto-search.
              </p>
            </div>
          )}
        </div>
      </div>

      {editingFile && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(6px)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}>
          <div style={{
            background: 'var(--bg-panel, #1e1e2e)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            width: '100%',
            maxWidth: 700,
            height: '100%',
            maxHeight: 500,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
          }}>
            {/* Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-sidebar, #181825)',
              gap: 12,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                <FileText size={16} style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Content Recommendation AI Popup Notepad
                </span>
                <input
                  defaultValue={editingFile.name}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      handleRenameInNotepad(e.currentTarget.value)
                    }
                  }}
                  placeholder="Filename"
                  style={{
                    flex: 1,
                    background: 'var(--bg-input, #313244)',
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    padding: '4px 8px',
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    outline: 'none',
                    minWidth: 150,
                  }}
                  title="Rename file and press Enter"
                />
              </div>
              <button
                onClick={() => setEditingFile(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: 4,
                  borderRadius: 4,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onMouseOver={e => e.currentTarget.style.background = 'var(--hover)'}
                onMouseOut={e => e.currentTarget.style.background = 'none'}
              >
                <X size={16} />
              </button>
            </div>

            {/* Path indicator */}
            <div style={{
              fontSize: 11,
              color: 'var(--text-tertiary)',
              padding: '6px 16px',
              background: 'var(--bg-sidebar, #181825)',
              borderBottom: '1px solid var(--border)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }} title={editingFile.path}>
              Path: {editingFile.path}
            </div>

            {/* Editor Area */}
            <div style={{ flex: 1, position: 'relative', background: '#11111b' }}>
              <textarea
                value={editingFile.content}
                onChange={e => {
                  const val = e.target.value
                  setEditingFile(prev => prev ? { ...prev, content: val } : null)
                }}
                style={{
                  width: '100%',
                  height: '100%',
                  background: 'transparent',
                  border: 'none',
                  resize: 'none',
                  outline: 'none',
                  padding: 16,
                  color: '#cdd6f4',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: 13,
                  lineHeight: '1.5',
                  overflowY: 'auto',
                }}
              />
            </div>

            {/* Footer */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '12px 16px',
              borderTop: '1px solid var(--border)',
              background: 'var(--bg-sidebar, #181825)',
              gap: 8,
            }}>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(editingFile.path)
                  showToast('Path copied to clipboard', 'info')
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 500,
                }}
                onMouseOver={e => {
                  e.currentTarget.style.background = 'var(--hover)'
                  e.currentTarget.style.color = 'var(--text-primary)'
                }}
                onMouseOut={e => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = 'var(--text-secondary)'
                }}
              >
                Copy Path
              </button>
              <button
                onClick={handleCopyInNotepad}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 500,
                }}
                onMouseOver={e => {
                  e.currentTarget.style.background = 'var(--hover)'
                  e.currentTarget.style.color = 'var(--text-primary)'
                }}
                onMouseOut={e => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = 'var(--text-secondary)'
                }}
              >
                <Copy size={14} />
                Copy Content
              </button>
              <button
                onClick={() => handleSaveInNotepad(editingFile.content)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 16px',
                  background: 'var(--accent, #89b4fa)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                }}
                onMouseOver={e => e.currentTarget.style.opacity = '0.9'}
                onMouseOut={e => e.currentTarget.style.opacity = '1'}
              >
                <Save size={14} />
                Save File
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/* ── Highlighted text component ── */
function HighlightedText({ text, query, useRegex, matchCase }: {
  text: string, query: string, useRegex: boolean, matchCase: boolean
}) {
  if (!query) return <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>

  try {
    let pattern: RegExp
    if (useRegex) {
      pattern = new RegExp(`(${query})`, matchCase ? 'g' : 'gi')
    } else {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      pattern = new RegExp(`(${escaped})`, matchCase ? 'g' : 'gi')
    }

    const parts = text.split(pattern)

    return (
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {parts.map((part, i) =>
          pattern.test(part) ? (
            <span key={i} style={{
              background: 'var(--accent-muted)',
              color: 'var(--accent)',
              fontWeight: 700,
              borderRadius: 2,
              padding: '0 1px',
            }}>
              {part}
            </span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </span>
    )
  } catch {
    return <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
  }
}

/* ── Helper: extension to Monaco language ── */
function getLanguageFromExt(ext: string): string {
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    py: 'python', rs: 'rust', go: 'go', java: 'java', c: 'c', cpp: 'cpp',
    cs: 'csharp', rb: 'ruby', php: 'php', swift: 'swift', kt: 'kotlin',
    html: 'html', css: 'css', scss: 'scss', less: 'less',
    json: 'json', yaml: 'yaml', yml: 'yaml', xml: 'xml',
    md: 'markdown', sql: 'sql', sh: 'shell', bash: 'shell',
    ps1: 'powershell', bat: 'bat', dockerfile: 'dockerfile',
    toml: 'toml', ini: 'ini', env: 'plaintext', txt: 'plaintext',
  }
  return map[ext?.toLowerCase()] || 'plaintext'
}
