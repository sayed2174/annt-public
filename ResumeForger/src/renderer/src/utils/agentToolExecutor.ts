import { useOutputStore } from '../stores/outputStore'
import { useFileStore } from '../stores/fileStore'

// ─── Types ──────────────────────────────────────────────────────────────────

interface ToolResult {
  /** Updated content with tool tag replaced by markdown */
  updatedContent: string
  /** Whether a tool was found and executed */
  executed: boolean
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const log = (message: string, level: 'info' | 'warn' | 'error' | 'debug' = 'info') => {
  useOutputStore.getState().appendLog('Agent', message, level)
}

const getWorkspacePath = (): string | null => {
  return useFileStore.getState().workspacePath
}

const refreshFileTree = () => {
  useFileStore.getState().refreshTree(true)
}

const resolveWorkspacePath = (relativePath: string): string | null => {
  const wp = getWorkspacePath()
  if (!wp) return null
  // If already absolute, check it's inside workspace
  if (relativePath.startsWith('/') || (relativePath.length > 1 && relativePath[1] === ':')) {
    const normalized = relativePath.replace(/\//g, '\\')
    const wpNorm = wp.replace(/\//g, '\\')
    if (normalized.startsWith(wpNorm)) return relativePath
    return null // Reject paths outside workspace
  }
  return `${wp}/${relativePath}`
}

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

// ─── Tool Executors ─────────────────────────────────────────────────────────

async function executeDownload(url: string, destPath: string): Promise<string> {
  const fullDest = resolveWorkspacePath(destPath.trim())
  if (!fullDest) {
    log(`Download blocked: path "${destPath}" is outside workspace`, 'error')
    return `> ❌ **Download blocked:** Path must be inside the workspace`
  }

  log(`⬇ Starting download: ${url.trim()}`, 'info')
  log(`  → Destination: ${destPath}`, 'debug')

  try {
    const res = await window.electronAPI.fs.downloadFile(url.trim(), fullDest, getWorkspacePath() || '')
    if (res.success) {
      log(`✅ Download complete: ${destPath} (${formatBytes(res.size || 0)})`, 'info')
      refreshFileTree()
      return `\n> ✅ **Downloaded:** \`${destPath}\` (${formatBytes(res.size || 0)})\n> 🔗 \`${url.trim()}\`\n`
    } else {
      log(`❌ Download failed: ${res.error}`, 'error')
      return `\n> ❌ **Download failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ Download error: ${err.message}`, 'error')
    return `\n> ❌ **Download error:** ${err.message}\n`
  }
}

async function executeGitClone(repoUrl: string, folderName: string): Promise<string> {
  const fullDest = resolveWorkspacePath(folderName.trim())
  if (!fullDest) {
    log(`Clone blocked: path "${folderName}" is outside workspace`, 'error')
    return `> ❌ **Clone blocked:** Path must be inside the workspace`
  }

  log(`🔄 Cloning repository: ${repoUrl.trim()}`, 'info')
  log(`  → Into: ${folderName}`, 'debug')

  try {
    const res = await window.electronAPI.fs.gitClone(repoUrl.trim(), fullDest, getWorkspacePath() || '')
    if (res.success) {
      log(`✅ Clone complete: ${folderName}`, 'info')
      refreshFileTree()
      return `\n> ✅ **Cloned:** \`${repoUrl.trim()}\` → \`${folderName}\`\n`
    } else {
      log(`❌ Clone failed: ${res.error}`, 'error')
      return `\n> ❌ **Clone failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ Clone error: ${err.message}`, 'error')
    return `\n> ❌ **Clone error:** ${err.message}\n`
  }
}

async function executeExtractZip(zipPath: string, extractTo: string): Promise<string> {
  const fullZip = resolveWorkspacePath(zipPath.trim())
  const fullDest = resolveWorkspacePath(extractTo.trim())
  if (!fullZip || !fullDest) {
    log(`Extract blocked: paths must be inside workspace`, 'error')
    return `> ❌ **Extract blocked:** Paths must be inside the workspace`
  }

  log(`📦 Extracting: ${zipPath} → ${extractTo}`, 'info')

  try {
    const res = await window.electronAPI.fs.extractZip(fullZip, fullDest, getWorkspacePath() || '')
    if (res.success) {
      log(`✅ Extracted ${res.count} files to: ${extractTo}`, 'info')
      refreshFileTree()
      return `\n> ✅ **Extracted:** \`${zipPath}\` → \`${extractTo}\` (${res.count} files)\n`
    } else {
      log(`❌ Extract failed: ${res.error}`, 'error')
      return `\n> ❌ **Extract failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ Extract error: ${err.message}`, 'error')
    return `\n> ❌ **Extract error:** ${err.message}\n`
  }
}

async function executeFetchWeb(url: string): Promise<string> {
  log(`🌐 Fetching web page: ${url.trim()}`, 'info')

  try {
    const res = await window.electronAPI.fs.fetchWebPage(url.trim())
    if (res.success) {
      log(`✅ Fetched: "${res.title}" (${formatBytes(res.contentLength || 0)})`, 'info')
      const preview = (res.content || '').substring(0, 3000)
      return `\n> 🌐 **Fetched:** [${res.title || url.trim()}](${res.url})\n> ${res.description || ''}\n\n<details><summary>Page content (${formatBytes(res.contentLength || 0)})</summary>\n\n\`\`\`\n${preview}${(res.contentLength || 0) > 3000 ? '\n... (truncated)' : ''}\n\`\`\`\n</details>\n`
    } else {
      log(`❌ Fetch failed: ${res.error}`, 'error')
      return `\n> ❌ **Fetch failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ Fetch error: ${err.message}`, 'error')
    return `\n> ❌ **Fetch error:** ${err.message}\n`
  }
}

async function executeNpmLookup(packageName: string): Promise<string> {
  log(`📦 Looking up npm package: ${packageName.trim()}`, 'info')

  try {
    const res = await window.electronAPI.fs.npmLookup(packageName.trim())
    if (res.success) {
      log(`✅ Found: ${res.name}@${res.latestVersion}`, 'info')
      const deps = res.dependencies?.slice(0, 10).join(', ') || 'none'
      const keywords = res.keywords?.slice(0, 8).join(', ') || 'none'
      return `\n> 📦 **npm:** [${res.name}](${res.homepage || `https://npmjs.com/package/${res.name}`}) v${res.latestVersion}\n> ${res.description || ''}\n> **License:** ${res.license || 'N/A'} · **Keywords:** ${keywords}\n> **Dependencies:** ${deps}\n`
    } else {
      log(`❌ npm lookup failed: ${res.error}`, 'error')
      return `\n> ❌ **npm lookup failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ npm lookup error: ${err.message}`, 'error')
    return `\n> ❌ **npm lookup error:** ${err.message}\n`
  }
}

async function executePypiLookup(packageName: string): Promise<string> {
  log(`🐍 Looking up PyPI package: ${packageName.trim()}`, 'info')

  try {
    const res = await window.electronAPI.fs.pypiLookup(packageName.trim())
    if (res.success) {
      log(`✅ Found: ${res.name}==${res.latestVersion}`, 'info')
      const keywords = res.keywords?.slice(0, 8).join(', ') || 'none'
      return `\n> 🐍 **PyPI:** [${res.name}](${res.homepage || `https://pypi.org/project/${res.name}`}) v${res.latestVersion}\n> ${res.description || ''}\n> **Author:** ${res.author || 'N/A'} · **License:** ${res.license || 'N/A'}\n> **Python:** ${res.requiresPython || 'any'} · **Keywords:** ${keywords}\n`
    } else {
      log(`❌ PyPI lookup failed: ${res.error}`, 'error')
      return `\n> ❌ **PyPI lookup failed:** ${res.error}\n`
    }
  } catch (err: any) {
    log(`❌ PyPI lookup error: ${err.message}`, 'error')
    return `\n> ❌ **PyPI lookup error:** ${err.message}\n`
  }
}

async function executeListFiles(relativePath: string = '.'): Promise<string> {
  const fullPath = resolveWorkspacePath(relativePath)
  if (!fullPath) return `> ❌ **Access Denied:** Path must be inside workspace`
  
  log(`📂 Listing files: ${relativePath}`, 'debug')
  try {
    const tree = await window.electronAPI.fs.readTree(fullPath, 1)
    if (!tree || tree.length === 0) return `> 📂 **Directory is empty:** \`${relativePath}\``
    
    const list = tree.map((n: any) => `${n.isDirectory ? '📁' : '📄'} ${n.name}`).join('\n')
    return `\n> 📂 **Contents of \`${relativePath}\`:**\n\`\`\`\n${list}\n\`\`\`\n`
  } catch (err: any) {
    return `> ❌ **Error listing files:** ${err.message}`
  }
}

async function executeReadFile(relativePath: string): Promise<string> {
  const fullPath = resolveWorkspacePath(relativePath)
  if (!fullPath) return `> ❌ **Access Denied:** Path must be inside workspace`
  
  log(`📄 Reading file: ${relativePath}`, 'debug')
  try {
    const content = await window.electronAPI.fs.readFile(fullPath)
    const language = relativePath.split('.').pop() || 'plaintext'
    return `\n> 📄 **Read file:** \`${relativePath}\`\n\`\`\`${language}\n${content}\n\`\`\`\n`
  } catch (err: any) {
    return `> ❌ **Error reading file:** ${err.message}`
  }
}

async function executeSearchFiles(query: string): Promise<string> {
  const wp = getWorkspacePath()
  if (!wp) return `> ❌ **No workspace open**`
  
  log(`🔍 Searching files for: "${query}"`, 'info')
  try {
    const results = await window.electronAPI.fs.searchFiles(wp, query, { recursive: true, limit: 10 })
    if (!results || results.length === 0) return `> 🔍 **No matches found** for "${query}"`
    
    const list = results.slice(0, 10).map((r: any) => `📄 \`${r.path.replace(wp, '')}\` (Line ${r.line})`).join('\n')
    return `\n> 🔍 **Search results for "${query}":**\n${list}\n`
  } catch (err: any) {
    return `> ❌ **Search failed:** ${err.message}`
  }
}

// ─── Main Entry Point ───────────────────────────────────────────────────────

const TOOL_PATTERNS = [
  { regex: /\[TOOL:download_file\(([^,]+),\s*([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeDownload(m[1], m[2]) },
  { regex: /\[TOOL:git_clone\(([^,]+),\s*([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeGitClone(m[1], m[2]) },
  { regex: /\[TOOL:extract_zip\(([^,]+),\s*([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeExtractZip(m[1], m[2]) },
  { regex: /\[TOOL:fetch_web\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeFetchWeb(m[1]) },
  { regex: /\[TOOL:npm_lookup\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeNpmLookup(m[1]) },
  { regex: /\[TOOL:pypi_lookup\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executePypiLookup(m[1]) },
  { regex: /\[TOOL:list_files\(([^)]*)\)\]/, handler: (m: RegExpMatchArray) => executeListFiles(m[1]) },
  { regex: /\[TOOL:read_file\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeReadFile(m[1]) },
  { regex: /\[TOOL:list_project_files\(\)\]/, handler: () => executeListFiles('.') },
  { regex: /\[TOOL:retrieve_local_code\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeReadFile(m[1]) },
  { regex: /\[TOOL:search_files\(([^)]+)\)\]/, handler: (m: RegExpMatchArray) => executeSearchFiles(m[1]) },
]

const executedToolCalls = new Set<string>()
const toolLoadingText = `\n> ⏳ **Executing tool call...**\n`

/**
 * Scan the full accumulated content for tool-call patterns.
 */
export function processToolCalls(
  fullContent: string,
  messageId: string,
  onUpdate: (id: string, content: string) => void
): ToolResult {
  if (!window.electronAPI?.fs) {
    return { updatedContent: fullContent, executed: false }
  }

  let content = fullContent
  let executed = false

  for (const { regex, handler } of TOOL_PATTERNS) {
    const match = content.match(regex)
    if (match) {
      const toolTag = match[0]
      const toolKey = `${messageId}:${toolTag}`

      // Replace the tag immediately with a loading indicator
      content = content.replace(toolTag, toolLoadingText)
      executed = true

      if (!executedToolCalls.has(toolKey)) {
        executedToolCalls.add(toolKey)

        handler(match).then((resultMarkdown) => {
          log(`Tool call completed`, 'debug')
          
          // Use the callback to update message content
          onUpdate(messageId, resultMarkdown)
        }).catch((err) => {
          log(`Tool execution error: ${err}`, 'error')
          onUpdate(messageId, `\n> ❌ **Tool Error:** ${err.message}\n`)
        })
      }
    }
  }

  return { updatedContent: content, executed }
}

export function resetToolCallTracker(): void {
  executedToolCalls.clear()
}
