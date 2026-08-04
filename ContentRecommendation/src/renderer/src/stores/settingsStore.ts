import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ============================================================================
// 🎨 THEME PRESETS — Ported from frontend appStore.js
// ============================================================================

export const THEME_PRESETS: Record<string, any> = {
  // Classic IDE Themes
  'vscode-dark': { name: 'VS Code Dark', isDark: true, accentColor: '#007acc', secondaryColor: '#005a9e', bgPrimary: '#1e1e1e', bgSecondary: '#252526', bgElevated: '#333333', bgInput: '#3c3c3c', textPrimary: '#cccccc', border: '#444444', editorTheme: 'vs-dark' },
  'vscode-light': { name: 'VS Code Light', isDark: false, accentColor: '#007acc', secondaryColor: '#005a9e', bgPrimary: '#ffffff', bgSecondary: '#f3f3f3', bgElevated: '#ffffff', bgInput: '#ffffff', textPrimary: '#333333', border: '#cccccc', editorTheme: 'vs' },
  'dracula': { name: 'Dracula', isDark: true, accentColor: '#ff79c6', secondaryColor: '#bd93f9', bgPrimary: '#282a36', bgSecondary: '#21222c', bgElevated: '#44475a', bgInput: '#282a36', textPrimary: '#f8f8f2', border: '#44475a', editorTheme: 'vs-dark' },
  'monokai': { name: 'Monokai', isDark: true, accentColor: '#a6e22e', secondaryColor: '#fd971f', bgPrimary: '#272822', bgSecondary: '#1e1f1c', bgElevated: '#3e3d32', bgInput: '#272822', textPrimary: '#f8f8f2', border: '#3e3d32', editorTheme: 'vs-dark' },
  'one-dark': { name: 'One Dark Pro', isDark: true, accentColor: '#61afef', secondaryColor: '#c678dd', bgPrimary: '#282c34', bgSecondary: '#21252b', bgElevated: '#3e4451', bgInput: '#1b1d23', textPrimary: '#abb2bf', border: '#181a1f', editorTheme: 'vs-dark' },
  'github-dark': { name: 'GitHub Dark', isDark: true, accentColor: '#58a6ff', secondaryColor: '#1f6feb', bgPrimary: '#0d1117', bgSecondary: '#161b22', bgElevated: '#21262d', bgInput: '#0d1117', textPrimary: '#c9d1d9', border: '#30363d', editorTheme: 'vs-dark' },
  'github-light': { name: 'GitHub Light', isDark: false, accentColor: '#0969da', secondaryColor: '#005cc5', bgPrimary: '#ffffff', bgSecondary: '#f6f8fa', bgElevated: '#ffffff', bgInput: '#f6f8fa', textPrimary: '#24292f', border: '#d0d7de', editorTheme: 'vs' },
  
  // Premium Redesigned Themes
  'nexus-aurora': { name: 'Content Recommendation AI Aurora', isDark: true, accentColor: '#d946ef', secondaryColor: '#8b5cf6', bgPrimary: '#0b0914', bgSecondary: '#110e20', bgElevated: '#1a1430', bgInput: '#0e0b1b', textPrimary: '#e8e5f2', border: 'rgba(217, 70, 239, 0.15)', editorTheme: 'vs-dark' },
  'nebula-deep': { name: 'Nebula Deep', isDark: true, accentColor: '#06b6d4', secondaryColor: '#3b82f6', bgPrimary: '#040814', bgSecondary: '#070f24', bgElevated: '#0b193a', bgInput: '#050c1e', textPrimary: '#e0e7ff', border: 'rgba(6, 182, 212, 0.15)', editorTheme: 'vs-dark' },
  'retro-sunset': { name: 'Retro Sunset', isDark: true, accentColor: '#f97316', secondaryColor: '#ec4899', bgPrimary: '#0d0714', bgSecondary: '#140c20', bgElevated: '#201233', bgInput: '#0d0714', textPrimary: '#fbcfe8', border: 'rgba(249, 115, 22, 0.15)', editorTheme: 'vs-dark' },
  'cyber-hacker': { name: 'Cyber Hacker', isDark: true, accentColor: '#22c55e', secondaryColor: '#10b981', bgPrimary: '#050806', bgSecondary: '#090f0b', bgElevated: '#0f1c13', bgInput: '#050806', textPrimary: '#d1fae5', border: 'rgba(34, 197, 94, 0.15)', editorTheme: 'vs-dark' },
  'monochrome-luxe': { name: 'Monochrome Luxe', isDark: true, accentColor: '#ffffff', secondaryColor: '#a3a3a3', bgPrimary: '#0a0a0a', bgSecondary: '#121212', bgElevated: '#1c1c1c', bgInput: '#0a0a0a', textPrimary: '#f5f5f5', border: 'rgba(255, 255, 255, 0.12)', editorTheme: 'vs-dark' },

  // Content Recommendation AI Original Themes (using default base variables)
  'default': { name: 'Content Recommendation AI Dark', isDark: true, accentColor: '#6366f1', secondaryColor: '#8b5cf6', editorTheme: 'vs-dark' },
  'ocean': { name: 'Ocean', isDark: true, accentColor: '#0ea5e9', secondaryColor: '#06b6d4', editorTheme: 'vs-dark' },
  'forest': { name: 'Forest', isDark: true, accentColor: '#10b981', secondaryColor: '#34d399', editorTheme: 'vs-dark' },
  'sunset': { name: 'Sunset', isDark: true, accentColor: '#f59e0b', secondaryColor: '#f97316', editorTheme: 'vs-dark' },
}

export const FONT_OPTIONS = [
  { id: 'inter', name: 'Inter', family: 'Inter, system-ui, sans-serif' },
  { id: 'space', name: 'Space Grotesk', family: '"Space Grotesk", system-ui, sans-serif' },
  { id: 'roboto-mono', name: 'Roboto Mono', family: '"Roboto Mono", monospace' },
  { id: 'jetbrains', name: 'JetBrains Mono', family: '"JetBrains Mono", monospace' },
  { id: 'fira', name: 'Fira Code', family: '"Fira Code", monospace' },
  { id: 'cascadia', name: 'Cascadia Code', family: '"Cascadia Code", monospace' },
  { id: 'sf', name: 'SF Mono', family: '"SF Mono", Monaco, monospace' },
  { id: 'roboto', name: 'Roboto', family: 'Roboto, system-ui, sans-serif' },
  { id: 'poppins', name: 'Poppins', family: 'Poppins, system-ui, sans-serif' },
  { id: 'manrope', name: 'Manrope', family: 'Manrope, system-ui, sans-serif' },
]

export const LAYOUT_PRESETS: Record<string, { name: string; description: string; sidebarVisible: boolean; panelVisible: boolean; rightPanelVisible: boolean }> = {
  classic: { name: 'Classic IDE', description: 'Sidebar + Editor + Bottom Panel', sidebarVisible: true, panelVisible: true, rightPanelVisible: true },
  zen: { name: 'Zen Mode', description: 'Minimal UI, focus on code', sidebarVisible: false, panelVisible: false, rightPanelVisible: false },
  split: { name: 'Split View', description: 'Side-by-side editor + AI', sidebarVisible: true, panelVisible: false, rightPanelVisible: true },
  compact: { name: 'Compact', description: 'Sidebar + Editor only', sidebarVisible: true, panelVisible: false, rightPanelVisible: false },
  presentation: { name: 'Presentation', description: 'Full screen editor', sidebarVisible: false, panelVisible: false, rightPanelVisible: false },
  terminal: { name: 'Terminal Focus', description: 'Large bottom panel', sidebarVisible: true, panelVisible: true, rightPanelVisible: false },
}

// ============================================================================
// 🔧 SETTINGS STORE
// ============================================================================

interface SettingsState {
  // Theme
  isDark: boolean
  themePreset: string
  accentColor: string
  secondaryColor: string
  
  // Custom VS Code style overrides (if defined by preset)
  bgPrimary?: string
  bgSecondary?: string
  bgElevated?: string
  bgInput?: string
  textPrimary?: string
  border?: string
  editorTheme?: string
  
  gradientStart: string
  gradientEnd: string

  // Typography
  fontFamily: string
  fontSize: number
  lineHeight: number

  // Effects
  glassOpacity: number
  glassBlur: number
  borderRadius: number
  animationsEnabled: boolean
  animationSpeed: 'slow' | 'normal' | 'fast'
  reducedMotion: boolean
  bgPattern: string
  glowLevel: 'none' | 'subtle' | 'intense'

  // Backend
  backendUrl: string
  apiKeys: Record<string, string>

  // Layout
  layoutPreset: string
  customCSS: string

  // Editor Settings
  tabSize: number
  wordWrap: boolean
  minimap: boolean
  breadcrumbs: boolean

  // File explorer settings
  explorerDepthLimit: number
  hiddenFolders: string[]
  hiddenExtensions: string[]
  agentToolCallLimit: number
  recursionLimit: number
  maxToolCallHard: number
  requireApproval: boolean
  ollamaBaseUrl: string
  openrouterBaseUrl: string
  mistralBaseUrl: string

  // Save & Download Path
  savePath: string
  setSavePath: (path: string) => void

  // Actions
  toggleTheme: () => void
  setTheme: (isDark: boolean) => void
  setThemePreset: (preset: string) => void
  setAccentColor: (color: string) => void
  setSecondaryColor: (color: string) => void
  setGradientColors: (start: string, end: string) => void
  setFontFamily: (font: string) => void
  setFontSize: (size: number) => void
  setLineHeight: (h: number) => void
  setGlassOpacity: (o: number) => void
  setGlassBlur: (b: number) => void
  setBorderRadius: (r: number) => void
  setAnimationsEnabled: (e: boolean) => void
  setAnimationSpeed: (s: 'slow' | 'normal' | 'fast') => void
  setReducedMotion: (r: boolean) => void
  setBgPattern: (p: string) => void
  setGlowLevel: (l: 'none' | 'subtle' | 'intense') => void
  setBackendUrl: (url: string) => void
  setApiKey: (provider: string, key: string) => void
  setLayoutPreset: (preset: string) => void
  setCustomCSS: (css: string) => void
  setTabSize: (s: number) => void
  setWordWrap: (w: boolean) => void
  setMinimap: (m: boolean) => void
  setBreadcrumbs: (b: boolean) => void
  setExplorerDepthLimit: (limit: number) => void
  setHiddenFolders: (folders: string[]) => void
  addHiddenFolder: (folder: string) => void
  removeHiddenFolder: (folder: string) => void
  setHiddenExtensions: (extensions: string[]) => void
  addHiddenExtension: (ext: string) => void
  removeHiddenExtension: (ext: string) => void
  setAgentToolCallLimit: (limit: number) => void
  setRecursionLimit: (limit: number) => void
  setMaxToolCallHard: (limit: number) => void
  setRequireApproval: (e: boolean) => void
  setOllamaBaseUrl: (url: string) => void
  setOpenrouterBaseUrl: (url: string) => void
  setMistralBaseUrl: (url: string) => void
  applyTheme: () => void
  resetTheme: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      // Theme
      isDark: true,
      themePreset: 'vscode-dark',
      accentColor: '#007acc',
      secondaryColor: '#005a9e',
      bgPrimary: '#1e1e1e',
      bgSecondary: '#252526',
      bgElevated: '#333333',
      bgInput: '#3c3c3c',
      textPrimary: '#cccccc',
      border: '#444444',
      editorTheme: 'vs-dark',
      gradientStart: '#007acc',
      gradientEnd: '#005a9e',

      // Typography
      fontFamily: 'jetbrains',
      fontSize: 14,
      lineHeight: 1.6,

      // Effects
      glassOpacity: 0.7,
      glassBlur: 16,
      borderRadius: 12,
      animationsEnabled: true,
      animationSpeed: 'normal',
      reducedMotion: false,
      bgPattern: 'aurora',
      glowLevel: 'subtle',

      // Backend
      backendUrl: 'http://localhost:8000',
      apiKeys: {},

      // Layout
      layoutPreset: 'classic',
      customCSS: '',

      // Editor & File Explorer
      tabSize: 2,
      wordWrap: true,
      minimap: true,
      breadcrumbs: true,
      explorerDepthLimit: 5,
      hiddenFolders: ['node_modules', '.git', 'target', '.venv', '__pycache__', '.next', 'dist', 'build'],
      hiddenExtensions: ['.pyc', '.DS_Store'],
      agentToolCallLimit: 30,
      recursionLimit: 500,
      maxToolCallHard: 200,
      requireApproval: true,
      ollamaBaseUrl: 'http://localhost:2002/ollama',       // proxy route → https://ollama.com
      openrouterBaseUrl: 'http://localhost:2002/openrouter/api/v1',  // proxy route → https://openrouter.ai
      mistralBaseUrl: 'http://localhost:2002/mistral/v1',  // proxy route → https://api.mistral.ai
      savePath: '',

      // ── Actions ──────────────────────────────────────────────────
      setSavePath: (path: string) => set({ savePath: path }),
      toggleTheme: () => { set(s => ({ isDark: !s.isDark })); get().applyTheme() },
      setTheme: (isDark) => { set({ isDark }); get().applyTheme() },

      setThemePreset: (preset) => {
        const theme = THEME_PRESETS[preset]
        if (theme) {
          set({ 
            themePreset: preset, 
            isDark: theme.isDark,
            accentColor: theme.accentColor, 
            secondaryColor: theme.secondaryColor, 
            gradientStart: theme.gradientStart || theme.accentColor, 
            gradientEnd: theme.gradientEnd || theme.secondaryColor,
            bgPrimary: theme.bgPrimary,
            bgSecondary: theme.bgSecondary,
            bgElevated: theme.bgElevated,
            bgInput: theme.bgInput,
            textPrimary: theme.textPrimary,
            border: theme.border,
            editorTheme: theme.editorTheme || (theme.isDark ? 'vs-dark' : 'vs')
          })
          get().applyTheme()
        }
      },

      setAccentColor: (c) => { set({ accentColor: c, themePreset: 'custom' }); get().applyTheme() },
      setSecondaryColor: (c) => { set({ secondaryColor: c, themePreset: 'custom' }); get().applyTheme() },
      setGradientColors: (s, e) => { set({ gradientStart: s, gradientEnd: e, themePreset: 'custom' }); get().applyTheme() },

      setFontFamily: (f) => set({ fontFamily: f }),
      setFontSize: (s) => set({ fontSize: s }),
      setLineHeight: (h) => set({ lineHeight: h }),
      setGlassOpacity: (o) => set({ glassOpacity: o }),
      setGlassBlur: (b) => set({ glassBlur: b }),
      setBorderRadius: (r) => set({ borderRadius: r }),
      setAnimationsEnabled: (e) => set({ animationsEnabled: e }),
      setAnimationSpeed: (s) => set({ animationSpeed: s }),
      setReducedMotion: (r) => set({ reducedMotion: r }),
      setBgPattern: (p) => set({ bgPattern: p }),
      setGlowLevel: (l) => set({ glowLevel: l }),
      setBackendUrl: (url) => set({ backendUrl: url }),
      setApiKey: (provider, key) => set(s => ({ apiKeys: { ...s.apiKeys, [provider]: key } })),
      setCustomCSS: (css) => set({ customCSS: css }),
      setTabSize: (s) => set({ tabSize: s }),
      setWordWrap: (w) => set({ wordWrap: w }),
      setMinimap: (m) => set({ minimap: m }),
      setBreadcrumbs: (b) => set({ breadcrumbs: b }),
      setExplorerDepthLimit: (limit) => set({ explorerDepthLimit: limit }),
      setHiddenFolders: (hiddenFolders) => set({ hiddenFolders }),
      addHiddenFolder: (folder) => {
        const trimmed = folder.trim()
        if (!trimmed) return
        const current = get().hiddenFolders || []
        if (!current.includes(trimmed)) {
          set({ hiddenFolders: [...current, trimmed] })
        }
      },
      removeHiddenFolder: (folder) => {
        const current = get().hiddenFolders || []
        set({ hiddenFolders: current.filter(f => f !== folder) })
      },
      setHiddenExtensions: (hiddenExtensions) => set({ hiddenExtensions }),
      addHiddenExtension: (ext) => {
        let trimmed = ext.trim()
        if (!trimmed) return
        if (!trimmed.startsWith('.')) trimmed = `.${trimmed}`
        const current = get().hiddenExtensions || []
        if (!current.includes(trimmed)) {
          set({ hiddenExtensions: [...current, trimmed] })
        }
      },
      removeHiddenExtension: (ext) => {
        const current = get().hiddenExtensions || []
        set({ hiddenExtensions: current.filter(e => e !== ext) })
      },
      setAgentToolCallLimit: (limit) => set({ agentToolCallLimit: limit }),
      setRecursionLimit: (limit) => set({ recursionLimit: limit }),
      setMaxToolCallHard: (limit) => set({ maxToolCallHard: limit }),
      setRequireApproval: (e) => set({ requireApproval: e }),
      setOllamaBaseUrl: (url) => {
        localStorage.setItem('OLLAMA_BASE_URL', url)
        set({ ollamaBaseUrl: url })
      },
      setOpenrouterBaseUrl: (url) => {
        localStorage.setItem('OPENROUTER_BASE_URL', url)
        set({ openrouterBaseUrl: url })
      },
      setMistralBaseUrl: (url) => {
        localStorage.setItem('MISTRAL_BASE_URL', url)
        set({ mistralBaseUrl: url })
      },

      setLayoutPreset: (preset) => {
        const layout = LAYOUT_PRESETS[preset]
        if (layout) set({ layoutPreset: preset })
      },

      // Apply all theme CSS variables to DOM
      applyTheme: () => {
        const state = get()
        const root = document.documentElement

        // Dark/Light mode base
        root.setAttribute('data-theme', state.isDark ? 'dark' : 'light')

        // Apply base colors
        root.style.setProperty('--accent', state.accentColor)
        root.style.setProperty('--accent-hover', state.secondaryColor)
        root.style.setProperty('--statusbar-bg', state.accentColor)
        root.style.setProperty('--gradient-start', state.gradientStart || state.accentColor)
        root.style.setProperty('--gradient-end', state.gradientEnd || state.secondaryColor)
        root.style.setProperty('--gradient-brand', `linear-gradient(135deg, ${state.gradientStart || state.accentColor}, ${state.gradientEnd || state.secondaryColor})`)

        // Apply VS Code style overrides if present
        if (state.bgPrimary) root.style.setProperty('--bg-primary', state.bgPrimary); else root.style.removeProperty('--bg-primary')
        if (state.bgSecondary) {
          root.style.setProperty('--bg-secondary', state.bgSecondary)
          root.style.setProperty('--activity-bar-bg', state.bgSecondary)
          root.style.setProperty('--sidebar-bg', state.bgSecondary)
          root.style.setProperty('--titlebar-bg', state.bgSecondary)
        } else {
          root.style.removeProperty('--bg-secondary'); root.style.removeProperty('--activity-bar-bg'); root.style.removeProperty('--sidebar-bg'); root.style.removeProperty('--titlebar-bg')
        }
        if (state.bgElevated) root.style.setProperty('--bg-elevated', state.bgElevated); else root.style.removeProperty('--bg-elevated')
        if (state.bgInput) root.style.setProperty('--bg-input', state.bgInput); else root.style.removeProperty('--bg-input')
        if (state.textPrimary) {
          root.style.setProperty('--text-primary', state.textPrimary)
          root.style.setProperty('--text-secondary', state.textPrimary + 'cc')
        } else {
          root.style.removeProperty('--text-primary'); root.style.removeProperty('--text-secondary')
        }
        if (state.border) {
          root.style.setProperty('--border', state.border)
          root.style.setProperty('--border-subtle', state.border + '80')
        } else {
          root.style.removeProperty('--border'); root.style.removeProperty('--border-subtle')
        }

        // Safe Hex to RGB parser helper
        const hexToRgb = (hexStr: string) => {
          let cleaned = hexStr.replace('#', '').trim()
          if (cleaned.length === 3) {
            cleaned = cleaned.split('').map(c => c + c).join('')
          }
          const val = parseInt(cleaned, 16)
          return {
            r: (val >> 16) & 255,
            g: (val >> 8) & 255,
            b: val & 255
          }
        }

        // Derived alpha variants
        try {
          const accentRgb = hexToRgb(state.accentColor)
          root.style.setProperty('--accent-rgb', `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`)
          root.style.setProperty('--accent-muted', `rgba(${accentRgb.r},${accentRgb.g},${accentRgb.b},0.15)`)
          root.style.setProperty('--selection', `rgba(${accentRgb.r},${accentRgb.g},${accentRgb.b},0.3)`)
          
          const hoverRgb = hexToRgb(state.secondaryColor)
          root.style.setProperty('--accent-hover-rgb', `${hoverRgb.r}, ${hoverRgb.g}, ${hoverRgb.b}`)
        } catch (e) {
          // Fallbacks in case color is not valid hex
          root.style.setProperty('--accent-rgb', '99, 102, 241')
          root.style.setProperty('--accent-muted', 'rgba(99, 102, 241, 0.15)')
          root.style.setProperty('--selection', 'rgba(99, 102, 241, 0.3)')
          root.style.setProperty('--accent-hover-rgb', '139, 92, 246')
        }

        // Typography
        const fontDef = FONT_OPTIONS.find(f => f.id === state.fontFamily)
        root.style.setProperty('--font-family', fontDef?.family || 'Inter, system-ui, sans-serif')
        root.style.setProperty('--font-size', `${state.fontSize}px`)
        root.style.setProperty('--line-height', `${state.lineHeight}`)

        // Effects
        root.style.setProperty('--glass-opacity', `${state.glassOpacity}`)
        root.style.setProperty('--glass-blur', `${state.glassBlur}px`)
        root.style.setProperty('--border-radius', `${state.borderRadius}px`)
        
        // Dynamic Glass Background configurations
        if (state.isDark) {
          root.style.setProperty('--glass-bg', `rgba(13, 13, 20, ${state.glassOpacity})`)
          root.style.setProperty('--glass-border', `rgba(255, 255, 255, 0.06)`)
        } else {
          root.style.setProperty('--glass-bg', `rgba(255, 255, 255, ${state.glassOpacity})`)
          root.style.setProperty('--glass-border', `rgba(0, 0, 0, 0.06)`)
        }

        // Glow opacity conversion
        const glowMap: Record<string, string> = { none: '0', subtle: '0.15', intense: '0.45' }
        root.style.setProperty('--glow-opacity', glowMap[state.glowLevel] || '0.15')

        // Animations
        if (state.reducedMotion || !state.animationsEnabled) {
          root.style.setProperty('--animation-duration', '0.01ms')
        } else {
          const speedMap: Record<string, string> = { slow: '0.5s', normal: '0.3s', fast: '0.15s' }
          root.style.setProperty('--animation-duration', speedMap[state.animationSpeed] || '0.3s')
        }

        // Custom CSS
        if (state.customCSS) {
          let el = document.getElementById('custom-theme-css')
          if (!el) { el = document.createElement('style'); el.id = 'custom-theme-css'; document.head.appendChild(el) }
          el.textContent = state.customCSS
        }

        // Notify Electron main process
        if (window.electronAPI?.theme) {
          window.electronAPI.theme.set(state.isDark ? 'dark' : 'light')
        }
      },

      resetTheme: () => {
        set({
          isDark: true, themePreset: 'default',
          accentColor: '#6366f1', secondaryColor: '#8b5cf6', gradientStart: '#6366f1', gradientEnd: '#d946ef',
          fontFamily: 'jetbrains', fontSize: 14, lineHeight: 1.6,
          glassOpacity: 0.7, glassBlur: 16, borderRadius: 12,
          animationsEnabled: true, animationSpeed: 'normal', reducedMotion: false,
          bgPattern: 'aurora', glowLevel: 'subtle', customCSS: '',
          layoutPreset: 'classic',
          explorerDepthLimit: 5,
          hiddenFolders: ['node_modules', '.git', 'target', '.venv', '__pycache__', '.next', 'dist', 'build'],
          hiddenExtensions: ['.pyc', '.DS_Store'],
          agentToolCallLimit: 30,
          recursionLimit: 500,
          maxToolCallHard: 200,
          requireApproval: true,
          ollamaBaseUrl: 'http://localhost:2002/ollama',
          openrouterBaseUrl: 'http://localhost:2002/openrouter/api/v1',
          mistralBaseUrl: 'http://localhost:2002/mistral/v1',
        })
        get().applyTheme()
      },
    }),
    {
      name: 'nexus-settings',
      partialize: (state) => ({
        isDark: state.isDark, themePreset: state.themePreset,
        accentColor: state.accentColor, secondaryColor: state.secondaryColor,
        bgPrimary: state.bgPrimary, bgSecondary: state.bgSecondary, bgElevated: state.bgElevated,
        bgInput: state.bgInput, textPrimary: state.textPrimary, border: state.border, editorTheme: state.editorTheme,
        gradientStart: state.gradientStart, gradientEnd: state.gradientEnd,
        fontFamily: state.fontFamily, fontSize: state.fontSize, lineHeight: state.lineHeight,
        glassOpacity: state.glassOpacity, glassBlur: state.glassBlur, borderRadius: state.borderRadius,
        animationsEnabled: state.animationsEnabled, animationSpeed: state.animationSpeed,
        reducedMotion: state.reducedMotion, bgPattern: state.bgPattern, glowLevel: state.glowLevel,
        backendUrl: state.backendUrl, apiKeys: state.apiKeys,
        layoutPreset: state.layoutPreset, customCSS: state.customCSS,
        tabSize: state.tabSize, wordWrap: state.wordWrap, minimap: state.minimap, breadcrumbs: state.breadcrumbs,
        explorerDepthLimit: state.explorerDepthLimit,
        hiddenFolders: state.hiddenFolders,
        hiddenExtensions: state.hiddenExtensions,
        agentToolCallLimit: state.agentToolCallLimit,
        recursionLimit: state.recursionLimit, maxToolCallHard: state.maxToolCallHard,
        requireApproval: state.requireApproval,
        ollamaBaseUrl: state.ollamaBaseUrl,
        openrouterBaseUrl: state.openrouterBaseUrl,
        mistralBaseUrl: state.mistralBaseUrl,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Migrate any stale value that is NOT the proxy route back to the proxy route.
        // Bad values seen in the wild:
        //   'http://localhost:11434'  — raw Ollama port (pre-proxy)
        //   'http://localhost:2002'   — proxy base without path
        //   'https://ollama.com'      — upstream target (causes browser CORS block)
        //   'http://ollama.com'       — same, http variant
        const badOllama = [
          'http://localhost:11434',
          'http://localhost:2002',
          'https://ollama.com',
          'http://ollama.com',
        ]
        if (!state.ollamaBaseUrl || badOllama.includes(state.ollamaBaseUrl) || state.ollamaBaseUrl.startsWith('https://ollama.com')) {
          state.ollamaBaseUrl = 'http://localhost:2002/ollama'
          try { localStorage.setItem('OLLAMA_BASE_URL', 'http://localhost:2002/ollama') } catch {}
        }
        setTimeout(() => state.applyTheme(), 0)
      },
    }
  )
)
