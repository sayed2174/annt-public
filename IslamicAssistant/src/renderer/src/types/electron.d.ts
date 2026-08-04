// Type declarations for the electron API exposed via preload
interface ElectronAPI {
  env: {
    BACKEND_PORT: string | null
  }
  window: {
    minimize: () => void
    maximize: () => void
    close: () => void
    isMaximized: () => Promise<boolean>
  }
  dialog: {
    openFolder: () => Promise<string | null>
    openFile: () => Promise<string | null>
  }
  fs: {
    readDir: (path: string) => Promise<any[]>
    readTree: (path: string, depth?: number, hiddenFolders?: string[], hiddenExtensions?: string[]) => Promise<any[]>
    readFile: (path: string) => Promise<{ content: string; path: string; name: string; extension: string; size: number; error?: string }>
    writeFile: (path: string, content: string) => Promise<{ success?: boolean; error?: string }>
    createFile: (path: string) => Promise<{ success?: boolean; error?: string }>
    createDir: (path: string) => Promise<{ success?: boolean; error?: string }>
    rename: (oldPath: string, newPath: string) => Promise<{ success?: boolean; error?: string }>
    delete: (path: string) => Promise<{ success?: boolean; error?: string }>
    stat: (path: string) => Promise<any>
    watch: (path: string) => Promise<{ success: boolean }>
    unwatch: () => Promise<{ success: boolean }>
    onChanged: (callback: (event: any) => void) => () => void
    getDefaultProjectsDir: () => Promise<{ path: string }>
    createProjectDir: (name: string) => Promise<{ success?: boolean; path?: string; error?: string }>
    importZipWorkspace: () => Promise<string | null>
    exportZipWorkspace: (workspacePath: string) => Promise<{ success: boolean; path?: string; error?: string }>
    searchFiles: (dirPath: string, query: string, options: any) => Promise<any[]>
    transcribeAudio: (blob: any) => Promise<string>
    downloadFile: (url: string, destPath: string, workspacePath: string) => Promise<{ success: boolean; path?: string; size?: number; error?: string }>
    onDownloadProgress: (callback: (event: { url: string; dest: string; progress: number; downloaded: number; total: number; fileName?: string }) => void) => () => void
    extractZip: (zipPath: string, extractTo: string, workspacePath: string) => Promise<{ success: boolean; path?: string; entries?: string[]; count?: number; error?: string }>
    gitClone: (repoUrl: string, destDir: string, workspacePath: string) => Promise<{ success: boolean; path?: string; output?: string; error?: string }>
    fetchWebPage: (url: string) => Promise<{ success: boolean; url?: string; title?: string; description?: string; content?: string; contentLength?: number; error?: string }>
    npmLookup: (packageName: string) => Promise<{ success: boolean; name?: string; description?: string; latestVersion?: string; license?: string; homepage?: string; repository?: string; keywords?: string[]; dependencies?: string[]; readme?: string; error?: string }>
    pypiLookup: (packageName: string) => Promise<{ success: boolean; name?: string; description?: string; latestVersion?: string; license?: string; homepage?: string; author?: string; keywords?: string[]; requiresPython?: string; description_long?: string; error?: string }>
    replaceFiles: (dirPath: string, query: string, replacement: string, options: any) => Promise<any>
    compressToZip: (inputPath: string, outputZip: string, workspacePath: string) => Promise<any>
    extractArchive: (archivePath: string, outputDir: string, workspacePath: string) => Promise<any>
    clipboardGetFiles: () => Promise<string[]>
    clipboardSetFiles: (paths: string[]) => Promise<void>
    copy: (srcPath: string, destPath: string) => Promise<boolean>
  }
  git: {
    isRepo: (path: string) => Promise<boolean>
    init: (path: string) => Promise<{ success?: boolean; error?: string }>
    status: (path: string) => Promise<any>
    log: (path: string, maxCount?: number) => Promise<any>
    add: (path: string, files: string[]) => Promise<{ success?: boolean; error?: string }>
    reset: (path: string, files: string[]) => Promise<{ success?: boolean; error?: string }>
    commit: (path: string, message: string) => Promise<{ success?: boolean; error?: string }>
    branches: (path: string) => Promise<any>
    checkout: (path: string, branch: string) => Promise<{ success?: boolean; error?: string }>
    createBranch: (path: string, name: string) => Promise<{ success?: boolean; error?: string }>
    push: (path: string, remote?: string, branch?: string) => Promise<{ success?: boolean; error?: string }>
    pull: (path: string, remote?: string, branch?: string) => Promise<{ success?: boolean; error?: string }>
    diff: (path: string, file?: string) => Promise<string>
    stash: (path: string, action: 'push' | 'pop' | 'list') => Promise<any>
  }
  app: {
    version: () => Promise<string>
    getVersion: () => Promise<string>
    getPath: (name: string) => Promise<string>
    openExternal: (url: string) => Promise<void>
    showInFolder: (path: string) => Promise<void>
  }
  theme: {
    shouldUseDark: () => Promise<boolean>
    shouldUseDarkColors: () => Promise<boolean>
    set: (mode: 'dark' | 'light' | 'system' | string) => void
  }
  themeBuilder: {
    extract: (themePath: string, outputDir: string) => Promise<{
      success: boolean
      outputDir?: string
      metadata?: any
      modules?: any[]
      moduleCount?: number
      error?: string
    }>
    build: (workspaceDir: string, outputPath: string, options?: { updateTimestamp?: boolean; newUUID?: boolean }) => Promise<{
      success: boolean
      outputPath?: string
      size?: number
      metadata?: any
      moduleCount?: number
      error?: string
    }>
    readMetadata: (themePath: string) => Promise<{
      success: boolean
      metadata?: any
      entries?: any[]
      totalEntries?: number
      fileSize?: number
      error?: string
    }>
    listModules: (workspaceDir: string) => Promise<{
      success: boolean
      modules?: any[]
      error?: string
    }>
    updateMetadata: (workspaceDir: string, updates: any) => Promise<{
      success: boolean
      metadata?: any
      error?: string
    }>
    deepDecode: (workspaceDir: string, moduleName: string) => Promise<{
      success: boolean
      outputDir?: string
      error?: string
    }>
    deepBuild: (workspaceDir: string, moduleName: string) => Promise<{
      success: boolean
      outputPath?: string
      error?: string
    }>
    openThemeFile: () => Promise<string | null>
    saveThemeFile: (defaultName?: string) => Promise<string | null>
    onProgress: (callback: (event: { action: string; message: string; progress: number }) => void) => () => void
  }
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
    __TAURI_INTERNALS__?: any
  }
}

export {}
