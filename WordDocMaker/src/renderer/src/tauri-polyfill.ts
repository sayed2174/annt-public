import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: any;
  }
}

// @ts-ignore
window.electronAPI = {
  env: {
    BACKEND_PORT: null,
  },
  window: {
    minimize: () => invoke('window_minimize'),
    maximize: () => invoke('window_maximize'),
    close: () => invoke('window_close'),
    isMaximized: () => invoke('window_is_maximized'),
  },
  theme: {
    shouldUseDark: () => invoke('theme_should_use_dark'),
    shouldUseDarkColors: () => invoke('theme_should_use_dark'),
    set: (mode: string) => invoke('theme_set', { mode }),
  },
  app: {
    version: () => invoke('app_version'),
    getVersion: () => invoke('app_version'),
    getPath: (name: string) => invoke('app_get_path', { name }),
    openExternal: (url: string) => invoke('app_open_external', { url }).catch(() => {}) as Promise<void>,
    showInFolder: (path: string) => invoke('app_show_in_folder', { path }).catch(() => {}) as Promise<void>,
  },
  fs: {
    readDir: (path: string) => invoke('fs_read_dir', { path }),
    readTree: (path: string, depth = 5, hiddenFolders?: string[], hiddenExtensions?: string[]) => 
      invoke('fs_read_tree', { path, depth, hiddenFolders, hiddenExtensions }),
    watch: (path: string) => invoke('fs_watch', { path }),
    unwatch: () => invoke('fs_unwatch'),
    readFile: (path: string) => invoke('fs_read_file', { path }),
    writeFile: (path: string, content: string) => 
      invoke('fs_write_file', { path, content })
        .then(() => ({ success: true }))
        .catch(err => ({ success: false, error: String(err) })),
    createFile: (path: string) => 
      invoke('fs_write_file', { path, content: '' })
        .then(() => ({ success: true }))
        .catch(err => ({ success: false, error: String(err) })),
    createDir: (path: string) => 
      invoke('fs_create_dir', { path })
        .then(() => ({ success: true }))
        .catch(err => ({ success: false, error: String(err) })),
    delete: (path: string) => 
      invoke('fs_delete', { path })
        .then(() => ({ success: true }))
        .catch(err => ({ success: false, error: String(err) })),
    rename: (oldPath: string, newPath: string) => 
      invoke('fs_rename', { oldPath, newPath })
        .then(() => ({ success: true }))
        .catch(err => ({ success: false, error: String(err) })),
    stat: (path: string) => invoke('fs_stat', { path }),
    importZipWorkspace: () => invoke('fs_import_zip_workspace'),
    exportZipWorkspace: (path: string) => invoke('fs_export_zip_workspace', { path }),
    getDefaultProjectsDir: () => invoke('fs_get_default_projects_dir').catch(() => ({ path: '' })) as Promise<{ path: string }>,
    createProjectDir: (name: string) => invoke('fs_create_project_dir', { name }),
    searchFiles: (dirPath: string, query: string, options: any) => invoke('fs_search_files', { dirPath, query, options }).catch(() => []) as Promise<any[]>,
    replaceFiles: (dirPath: string, query: string, replacement: string, options: any) => invoke('fs_replace_files', { dirPath, query, replacement, options }).catch(() => ({ success: false, error: 'Replace failed' })) as Promise<any>,
    transcribeAudio: (blob: any) => invoke('fs_transcribe_audio', { blob }).catch(() => "") as Promise<string>,
    downloadFile: (url: string, destPath: string, workspacePath: string) => invoke('fs_download_file', { url, destPath, workspacePath }),
    extractZip: (zipPath: string, extractTo: string, workspacePath: string) => invoke('fs_extract_zip', { zipPath, extractTo, workspacePath }),
    extractArchive: (archivePath: string, outputDir: string, workspacePath: string) => invoke('fs_extract_archive', { archivePath, outputDir, workspacePath }),
    compressToZip: (inputPath: string, outputZip: string, workspacePath: string) => invoke('fs_compress_to_zip', { inputPath, outputZip, workspacePath }),
    clipboardGetFiles: () => invoke('clipboard_get_files') as Promise<string[]>,
    clipboardSetFiles: (paths: string[]) => invoke('clipboard_set_files', { paths }) as Promise<void>,
    copy: (srcPath: string, destPath: string) => invoke('fs_copy', { srcPath, destPath }) as Promise<boolean>,
    gitClone: (repoUrl: string, destDir: string, workspacePath: string) => invoke('fs_git_clone', { repoUrl, destDir, workspacePath }),
    fetchWebPage: (url: string) => invoke('fs_fetch_web_page', { url }),
    npmLookup: (packageName: string) => invoke('fs_npm_lookup', { packageName }),
    pypiLookup: (packageName: string) => invoke('fs_pypi_lookup', { packageName }),
    onChanged: (callback: any) => {
      if (!window.__TAURI_INTERNALS__) return () => {};
      let unlisten: (() => void) | undefined;
      listen('fs:changed', (e: any) => callback(e.payload)).then(u => unlisten = u);
      return () => { if (unlisten) unlisten() };
    },
    onDownloadProgress: (callback: any) => {
      if (!window.__TAURI_INTERNALS__) return () => {};
      let unlisten: (() => void) | undefined;
      listen('fs:downloadProgress', (e: any) => callback(e.payload)).then(u => unlisten = u);
      return () => { if (unlisten) unlisten() };
    },
  },
  git: {
    isRepo: (path: string) => invoke('git_is_repo', { path }),
    init: (path: string) => invoke('git_init', { path }),
    status: (path: string) => invoke('git_status', { path }),
    log: (path: string, maxCount?: number) => invoke('git_log', { path, maxCount }),
    add: (path: string, files: string[]) => invoke('git_add', { path, files }),
    reset: (path: string, files: string[]) => invoke('git_reset', { path, files }),
    commit: (path: string, message: string) => invoke('git_commit', { path, message }),
    branches: (path: string) => invoke('git_branches', { path }),
    checkout: (path: string, branch: string) => invoke('git_checkout', { path, branch }),
    createBranch: (path: string, name: string) => invoke('git_create_branch', { path, name }),
    push: (path: string, remote?: string, branch?: string) => invoke('git_push', { path, remote, branch }),
    pull: (path: string, remote?: string, branch?: string) => invoke('git_pull', { path, remote, branch }),
    diff: (path: string, file?: string) => invoke('git_diff', { path, file }),
    stash: (path: string, action: string) => invoke('git_stash', { path, action }),
  },
  themeBuilder: {
    extract: (themePath: string, outputDir: string) => invoke('theme_builder_extract', { themePath, outputDir }),
    build: (workspaceDir: string, outputPath: string) => invoke('theme_builder_build', { workspaceDir, outputPath }),
    readMetadata: (themePath: string) => invoke('theme_builder_read_metadata', { themePath }),
    listModules: (workspaceDir: string) => invoke('theme_builder_list_modules', { workspaceDir }),
    updateMetadata: (workspaceDir: string, updates: any) => invoke('theme_builder_update_metadata', { workspaceDir, updates }),
    deepDecode: (workspaceDir: string, moduleName: string) => invoke('theme_builder_deep_decode', { workspaceDir, moduleName }),
    deepBuild: (workspaceDir: string, moduleName: string) => invoke('theme_builder_deep_build', { workspaceDir, moduleName }),
    openThemeFile: () => invoke('theme_builder_open_theme_file'),
    saveThemeFile: (defaultName?: string) => invoke('theme_builder_save_theme_file', { defaultName }),
    onProgress: (callback: any) => {
      if (!window.__TAURI_INTERNALS__) return () => {};
      let unlisten: (() => void) | undefined;
      listen('themeBuilder:progress', (e: any) => callback(e.payload)).then(u => unlisten = u);
      return () => { if (unlisten) unlisten() };
    },
  },
  dialog: {
    openFolder: () => open({ directory: true, multiple: false }),
    openFile: () => open({ directory: false, multiple: false }),
  },

  /**
   * 🎬 yt-dlp Sidecar Bridge
   * Connects to the bundled yt-dlp binary via Tauri shell sidecar.
   * Works seamlessly in both dev mode and standalone EXE builds.
   */
  ytdlp: {
    /**
     * Start a download task. Progress is streamed via onProgress().
     * @param params.taskId      Unique task ID to correlate progress events
     * @param params.videoId     YouTube video ID (e.g. "dQw4w9WgXcQ")
     * @param params.formatStr   yt-dlp format string (e.g. "bestvideo[height<=1080]+bestaudio")
     * @param params.mergeFormat Output container when merging streams (default: "mp4")
     * @param params.outputDir   Override download directory (optional)
     */
    download: (params: {
      taskId: string
      videoId: string
      formatStr: string
      mergeFormat?: string
      outputDir?: string
    }) => invoke('ytdlp_download', { params }),

    /**
     * Cancel an active download by task ID.
     */
    cancel: (taskId: string) => invoke('ytdlp_cancel', { taskId }),

    /**
     * Fetch all available stream formats for a video using yt-dlp --dump-json.
     * Returns raw format descriptors (extension, resolution, fps, hasVideo, hasAudio, fileSize).
     */
    getFormats: async (videoId: string) => {
      const raw = await invoke('ytdlp_get_formats', { videoId }) as any[]
      return raw.map((f: any) => ({
        formatId:  f.formatId  || f.format_id  || '',
        extension: f.extension || '',
        resolution: f.resolution || '',
        note:      f.note      || '',
        fileSize:  f.fileSize  || f.file_size  || '',
        hasVideo:  f.hasVideo  ?? f.has_video  ?? false,
        hasAudio:  f.hasAudio  ?? f.has_audio  ?? false,
        fps:       f.fps       || 0,
      }))
    },

    /**
     * Subscribe to real-time yt-dlp progress events.
     * The callback receives: { taskId, status, progress, speed, eta, size, error }
     * Returns an unlisten function to stop listening.
     */
    search: async (query: string): Promise<string> => {
      if (!window.__TAURI_INTERNALS__) throw new Error('Tauri not available')
      return invoke<string>('ytdlp_search', { query })
    },
    onProgress: (callback: (evt: {
      taskId: string
      status: 'downloading' | 'merging' | 'completed' | 'failed'
      progress: number
      speed?: string
      eta?: string
      size?: string
      error?: string
    }) => void) => {
      if (!window.__TAURI_INTERNALS__) return () => {}
      let unlisten: (() => void) | undefined
      listen('ytdlp:progress', (e: any) => callback(e.payload)).then(u => unlisten = u)
      return () => { if (unlisten) unlisten() }
    },
  },
};
