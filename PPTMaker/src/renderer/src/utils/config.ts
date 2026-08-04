// Nexus IDE Configuration - Updated with Full Backend Integration
import modelsData from '../config/models.json'

// Try to get dynamic port passed from Electron Main -> Preload, fallback to Vite env
const port = window.electronAPI?.env?.BACKEND_PORT || import.meta.env.VITE_BACKEND_PORT || '8001';

export const API_URL = import.meta.env.VITE_API_URL || `http://127.0.0.1:${port}`;
export const WS_URL = import.meta.env.VITE_WS_URL || `ws://127.0.0.1:${port}`;

// Feature Flags
export const FEATURES = {
  ENABLE_AI: import.meta.env.VITE_ENABLE_AI === 'true' || true,
  ENABLE_COLLABORATION: import.meta.env.VITE_ENABLE_COLLABORATION === 'true' || false,
  ENABLE_DEBUGGER: import.meta.env.VITE_ENABLE_DEBUGGER === 'true' || true,
  ENABLE_GIT: import.meta.env.VITE_ENABLE_GIT === 'true' || true,
  ENABLE_MULTI_AGENT: true, // 🎭 Multi-Agent System
};

// AI Configuration
const defaultModelObj = modelsData.find(m => m.is_default);
export const AI_CONFIG = {
  DEFAULT_MODEL: defaultModelObj ? defaultModelObj.id : (modelsData[0] ? modelsData[0].id : 'mistral-large-latest'),
  MAX_TOKENS: 2048,
  TEMPERATURE: 0.7,
  STREAMING_ENABLED: true,
  MULTI_AGENT_ENABLED: true,
};

// Editor Configuration
export const EDITOR_CONFIG = {
  DEFAULT_FONT_SIZE: 14,
  DEFAULT_TAB_SIZE: 2,
  DEFAULT_LANGUAGE: 'javascript',
  AUTOSAVE_INTERVAL: 30000, // 30 seconds
  MAX_RECENT_FILES: 20,
  MAX_OPEN_FILES: 10,
};



// Terminal Configuration
export const TERMINAL_CONFIG = {
  DEFAULT_SHELL: 'bash',
  HISTORY_SIZE: 1000,
  MAX_OUTPUT_LINES: 500,
};

// Theme Configuration
export const THEME_CONFIG = {
  DARK: {
    background: '#0d1117',
    surface: '#161b22',
    border: '#30363d',
    text: '#c9d1d9',
    textMuted: '#7d8590',
    accent: '#6366f1',
    accentHover: '#818cf8',
  },
  LIGHT: {
    background: '#ffffff',
    surface: '#f6f8fa',
    border: '#d0d7de',
    text: '#24292f',
    textMuted: '#656d76',
    accent: '#6366f1',
    accentHover: '#4f46e5',
  },
};


export const DEMO_MODE = {
  ENABLED: import.meta.env.VITE_DEMO_MODE === 'true' || false,
  
  // Demo user info
  USER: {
    name: 'Demo User',
    email: 'demo@nexus-ide.dev',
    avatar: null,
    role: 'Developer',
  },
  
  // Demo session
  SESSION: {
    id: 'demo-session-001',
    name: 'Demo Project',
    flavor: 'universal',
    description: 'A sample project to showcase Nexus IDE features',
    createdAt: new Date().toISOString(),
  },
  
  // Demo settings
  SETTINGS: {
    theme: 'dark',
    fontSize: 14,
    wordWrap: true,
    minimap: true,
    tabSize: 2,
  },
};


// ============================================================================
// 🎭 MULTI-AGENT SYSTEM CONFIGURATION
// ============================================================================

export const AGENT_TYPES = {
  CODE_GENERATOR: 'code_generator',
  CODE_UPDATER: 'code_updater',
  CODE_FIXER: 'code_fixer',
  PERFORMANCE_METRICER: 'performance_metricer',
  AUTO_IMPROVEMENTER: 'auto_improvementer',
  SECURITY_AUDITOR: 'security_auditor',
  DOCUMENTATION_WRITER: 'documentation_writer',
  TEST_GENERATOR: 'test_generator',
  REFACTORING_ENGINE: 'refactoring_engine',
  PORTING_ENGINE: 'porting_engine',
  FILE_ORGANIZER: 'file_organizer',
  GENERAL_CHAT: 'general_chat',
};

export const AGENT_CONFIG = {
  [AGENT_TYPES.CODE_GENERATOR]: {
    id: 'code_generator',
    name: '🏗️ Code Generator',
    icon: 'Hammer',
    description: 'Creates new projects, files, and implementations from scratch',
    capabilities: ['Generate complete projects', 'Create new files', 'Implement features', 'Scaffolding'],
    color: '#3B82F6',
    prompt: 'Generate production-ready code from scratch',
  },
  [AGENT_TYPES.CODE_UPDATER]: {
    id: 'code_updater',
    name: '🔄 Code Updater',
    icon: 'RefreshCw',
    description: 'Modifies and extends existing code with new features',
    capabilities: ['Add features', 'Modify existing code', 'Update dependencies', 'Integrate APIs'],
    color: '#8B5CF6',
    prompt: 'Update and extend existing code',
  },
  [AGENT_TYPES.CODE_FIXER]: {
    id: 'code_fixer',
    name: '🐛 Code Fixer',
    icon: 'Bug',
    description: 'Debugs errors, fixes bugs, and resolves issues',
    capabilities: ['Fix syntax errors', 'Resolve runtime exceptions', 'Debug logic errors', 'StackOverflow search'],
    color: '#EF4444',
    prompt: 'Fix bugs and errors in code',
  },
  [AGENT_TYPES.PERFORMANCE_METRICER]: {
    id: 'performance_metricer',
    name: '⚡ Performance Metricer',
    icon: 'Zap',
    description: 'Optimizes code for speed, memory, and scalability',
    capabilities: ['Algorithm optimization', 'Memory profiling', 'Database query optimization', 'Caching'],
    color: '#F59E0B',
    prompt: 'Optimize code performance',
  },
  [AGENT_TYPES.AUTO_IMPROVEMENTER]: {
    id: 'auto_improvementer',
    name: '✨ Auto Improvementer',
    icon: 'Sparkles',
    description: 'Enhances code quality and applies best practices',
    capabilities: ['Apply design patterns', 'Improve readability', 'Reduce complexity', 'Modernize code'],
    color: '#10B981',
    prompt: 'Improve code quality and apply best practices',
  },
  [AGENT_TYPES.SECURITY_AUDITOR]: {
    id: 'security_auditor',
    name: '🔒 Security Auditor',
    icon: 'Shield',
    description: 'Identifies vulnerabilities and implements security measures',
    capabilities: ['Find vulnerabilities', 'Input validation', 'Secure authentication', 'Secret management'],
    color: '#DC2626',
    prompt: 'Audit and fix security vulnerabilities',
  },
  [AGENT_TYPES.DOCUMENTATION_WRITER]: {
    id: 'documentation_writer',
    name: '📝 Documentation Writer',
    icon: 'FileText',
    description: 'Creates comprehensive documentation and comments',
    capabilities: ['Write README', 'API documentation', 'Code comments', 'Usage examples'],
    color: '#6366F1',
    prompt: 'Generate comprehensive documentation',
  },
  [AGENT_TYPES.TEST_GENERATOR]: {
    id: 'test_generator',
    name: '🧪 Test Generator',
    icon: 'FlaskConical',
    description: 'Generates comprehensive test suites',
    capabilities: ['Unit tests', 'Integration tests', 'Edge case testing', 'Mock generation'],
    color: '#EC4899',
    prompt: 'Generate test suites',
  },
  [AGENT_TYPES.REFACTORING_ENGINE]: {
    id: 'refactoring_engine',
    name: '🔧 Refactoring Engine',
    icon: 'Wrench',
    description: 'Restructures code for better maintainability',
    capabilities: ['Extract methods', 'Rename refactoring', 'Design patterns', 'Reduce coupling'],
    color: '#14B8A6',
    prompt: 'Refactor code for better maintainability',
  },
  [AGENT_TYPES.PORTING_ENGINE]: {
    id: 'porting_engine',
    name: '🚀 Porting Engine',
    icon: 'Rocket',
    description: 'Converts code between languages and frameworks',
    capabilities: ['Language conversion', 'Framework migration', 'Platform adaptation', 'Logic preservation'],
    color: '#F97316',
    prompt: 'Port code to different language/framework',
  },
  [AGENT_TYPES.FILE_ORGANIZER]: {
    id: 'file_organizer',
    name: '📁 File Organizer',
    icon: 'FolderTree',
    description: 'Creates, moves, renames, deletes, and organizes files & directories',
    capabilities: ['Create directories', 'Move/rename files', 'Project scaffolding', 'Cleanup unused files'],
    color: '#0EA5E9',
    prompt: 'Organize and manage project files and directories',
  },
  [AGENT_TYPES.GENERAL_CHAT]: {
    id: 'general_chat',
    name: '💬 General Assistant',
    icon: 'MessageSquare',
    description: 'Answers questions and provides guidance',
    capabilities: ['Explain concepts', 'Code examples', 'How-to questions', 'Architectural advice'],
    color: '#64748B',
    prompt: 'Answer general programming questions',
  },
};

// ============================================================================
// 🛠️ TECHNOLOGY STACKS CONFIGURATION
// ============================================================================

export const TECH_STACKS = {
  universal: {
    id: 'universal',
    name: 'Universal Architect',
    icon: 'Infinity',
    type: 'All-in-One',
    description: 'The All-Rounder. Capable of building Servers, Clients, and connecting them automatically.',
    features: ['Multi-stack', 'Auto-detection', 'Full-stack', 'Integration'],
    color: 'indigo',
    featured: true,
  },
  frontend: {
    id: 'frontend',
    name: 'React (Vite)',
    icon: 'Code2',
    type: 'Web',
    description: 'Modern SPA with Tailwind CSS, Framer Motion, and premium glassmorphism UI.',
    features: ['React 18+', 'Tailwind v3.4', 'Framer Motion', 'Zustand'],
    color: 'cyan',
  },
  nextjs: {
    id: 'nextjs',
    name: 'Next.js',
    icon: 'Globe',
    type: 'Web',
    description: 'Full-stack React with App Router, SSR, and Server Actions.',
    features: ['App Router', 'SSR/SSG', 'Server Actions', 'TypeScript'],
    color: 'slate',
  },
  backend: {
    id: 'backend',
    name: 'FastAPI',
    icon: 'Server',
    type: 'Backend',
    description: 'High-performance Async Python API with Pydantic V2 and LangGraph.',
    features: ['Async', 'Pydantic V2', 'LangGraph', 'FAISS'],
    color: 'emerald',
  },
  fullstack: {
    id: 'fullstack',
    name: 'Full Stack',
    icon: 'Layers',
    type: 'Web',
    description: 'React Frontend + FastAPI Backend with unified architecture.',
    features: ['React + FastAPI', 'Type Safety', 'Unified', 'Production'],
    color: 'purple',
  },
  django: {
    id: 'django',
    name: 'Django',
    icon: 'Box',
    type: 'Web',
    description: 'Robust, battery-included Python backend with DRF.',
    features: ['Django 5+', 'DRF', 'PostgreSQL', 'Celery'],
    color: 'green',
  },
  android: {
    id: 'android',
    name: 'Android',
    icon: 'Smartphone',
    type: 'Mobile',
    description: 'Native Kotlin with Jetpack Compose and Material3.',
    features: ['Kotlin', 'Jetpack Compose', 'MVVM', 'Hilt'],
    color: 'emerald',
  },
  flutter: {
    id: 'flutter',
    name: 'Flutter',
    icon: 'SmartphoneNfc',
    type: 'Mobile',
    description: 'Cross-platform mobile apps with Dart and Riverpod.',
    features: ['Dart 3+', 'Riverpod', 'Cross-platform', 'Clean Arch'],
    color: 'sky',
  },
  theme: {
    id: 'theme',
    name: 'Realme/Oppo Theme',
    icon: 'Palette',
    type: 'Customization',
    description: 'Automated Realme/Oppo UI Theme Builder and Editor.',
    features: ['.theme', 'AXML decoding', 'Icons', 'Colors'],
    color: 'purple',
  },
  pyside6: {
    id: 'pyside6',
    name: 'Desktop (Qt)',
    icon: 'Monitor',
    type: 'Desktop',
    description: 'Professional Desktop Apps with Python and PySide6.',
    features: ['PySide6', 'QThread', 'QSS Styling', 'Signals/Slots'],
    color: 'blue',
  },
  rust: {
    id: 'rust',
    name: 'Rust',
    icon: 'Cog',
    type: 'Systems',
    description: 'High-performance Systems CLI with Tokio and Clap.',
    features: ['Rust 2021', 'Tokio', 'Clap', 'Anyhow'],
    color: 'red',
  },
  java: {
    id: 'java',
    name: 'Java',
    icon: 'Coffee',
    type: 'Backend',
    description: 'Pure Java 17+ with Gradle and modern patterns.',
    features: ['Java 17+', 'Gradle', 'Picocli', 'Jackson'],
    color: 'orange',
  },
  python: {
    id: 'python',
    name: 'Python',
    icon: 'CodeSquare',
    type: 'Scripting',
    description: 'Advanced Python scripting with type hints and async.',
    features: ['Python 3.12+', 'Type hints', 'Asyncio', 'Pydantic'],
    color: 'blue',
  },
  bat: {
    id: 'bat',
    name: 'Batch (Win)',
    icon: 'SquareTerminal',
    type: 'Scripting',
    description: 'Windows Automation & Scripting.',
    features: ['Batch', 'Automation', 'System Admin', 'Scripting'],
    color: 'slate',
  },
};

// ============================================================================
// 🔌 API ENDPOINTS - Full Backend Integration
// ============================================================================

export const ENDPOINTS = {
  // Health Check
  HEALTH: '/',

  // Auth
  AUTH: {
    LOGIN: '/auth/token',
    REGISTER: '/auth/register',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    VALIDATE: '/auth/validate',
  },

  // 🤖 Dev Agent (Multi-Agent System)
  DEV: {
    // Agents
    GET_AGENTS: '/api/dev/agents',

    // Chat
    CHAT: '/api/dev/chat',
    CHAT_MULTI_AGENT: '/api/dev/chat/multi-agent',

    // Code Execution
    RUN: '/api/dev/run',
    PREVIEW: '/api/dev/preview',

    // Analysis
    SCAN: '/api/dev/scan',

    // File Management
    UPLOAD: '/api/dev/upload',
    SAVE_FILE: '/api/dev/save_file',
    READ_FILE: '/api/dev/read_file',
    DELETE_FILE: '/api/dev/file',
    CLEAR_CONTEXT: '/api/dev/context',

    // Session State
    GET_STATE: '/api/dev/state',
    RESET: '/api/dev/reset',

    // Porting
    PORT: '/api/dev/port',

    // Converters
    CONVERT: {
      IPYNB_TO_PY: '/api/dev/convert/ipynb_to_py',
      PY_TO_IPYNB: '/api/dev/convert/py_to_ipynb',
      PPT_TO_WEBSITE: '/api/dev/convert/ppt_to_website',
    },
  },

  // Sessions
  SESSIONS: {
    LIST: '/api/sessions',
    CREATE: '/api/sessions',
    UPDATE: (id: string) => `/api/sessions/${id}`,
    DELETE: (id: string) => `/api/sessions/${id}`,
  },

  // Files
  FILES: {
    LIST: '/api/files',
    UPLOAD: '/api/files/upload',
    DOWNLOAD: '/api/files/download',
    DELETE: '/api/files/delete',
    RENAME: '/api/files/rename',
  },

  // AI
  AI: {
    CHAT: '/api/ai/chat',
    COMPLETE: '/api/ai/complete',
    EXPLAIN: '/api/ai/explain',
    FIX: '/api/ai/fix',
    CONVERT: '/api/ai/convert',
  },

  // Terminal
  TERMINAL: {
    EXECUTE: '/api/terminal/execute',
    STREAM: '/api/terminal/stream',
  },
};

// ============================================================================
// 📁 FILE ICONS & LANGUAGE DEFINITIONS
// ============================================================================

export const FILE_ICONS = {
  // Programming Languages
  'js': 'javascript',
  'jsx': 'javascript',
  'ts': 'typescript',
  'tsx': 'typescript',
  'py': 'python',
  'java': 'java',
  'cpp': 'cpp',
  'c': 'c',
  'cs': 'csharp',
  'go': 'go',
  'rs': 'rust',
  'rb': 'ruby',
  'php': 'php',
  'swift': 'swift',
  'kt': 'kotlin',
  'scala': 'scala',
  'r': 'r',
  'm': 'objective-c',
  'mm': 'objective-cpp',
  'dart': 'dart',

  // Web
  'html': 'html',
  'htm': 'html',
  'css': 'css',
  'scss': 'scss',
  'sass': 'sass',
  'less': 'less',
  'json': 'json',
  'xml': 'xml',
  'svg': 'svg',

  // Data
  'csv': 'csv',
  'sql': 'sql',
  'yaml': 'yaml',
  'yml': 'yaml',
  'toml': 'toml',
  'ini': 'ini',
  'env': 'env',

  // Config
  'md': 'markdown',
  'txt': 'text',
  'log': 'log',
  'gitignore': 'git',
  'dockerfile': 'docker',
  'docker-compose.yml': 'docker',

  // Shell
  'sh': 'shell',
  'bash': 'shell',
  'zsh': 'shell',
  'fish': 'shell',
  'ps1': 'powershell',
  'bat': 'bat',
  'cmd': 'cmd',

  // Jupyter
  'ipynb': 'jupyter',
};

export const LANGUAGE_DEFINITIONS = {
  javascript: {
    id: 'javascript',
    extensions: ['.js', '.jsx', '.mjs', '.cjs'],
    aliases: ['JavaScript', 'javascript', 'js'],
  },
  typescript: {
    id: 'typescript',
    extensions: ['.ts', '.tsx', '.mts', '.cts'],
    aliases: ['TypeScript', 'typescript', 'ts'],
  },
  python: {
    id: 'python',
    extensions: ['.py', '.pyw', '.pyi', '.ipynb'],
    aliases: ['Python', 'python', 'py'],
  },
  html: {
    id: 'html',
    extensions: ['.html', '.htm', '.xhtml'],
    aliases: ['HTML', 'html'],
  },
  css: {
    id: 'css',
    extensions: ['.css'],
    aliases: ['CSS', 'css'],
  },
  json: {
    id: 'json',
    extensions: ['.json', '.jsonc'],
    aliases: ['JSON', 'json'],
  },
  markdown: {
    id: 'markdown',
    extensions: ['.md', '.markdown', '.mdown'],
    aliases: ['Markdown', 'markdown', 'md'],
  },
  yaml: {
    id: 'yaml',
    extensions: ['.yaml', '.yml'],
    aliases: ['YAML', 'yaml', 'YML', 'yml'],
  },
  sql: {
    id: 'sql',
    extensions: ['.sql'],
    aliases: ['SQL', 'sql'],
  },
  shell: {
    id: 'shell',
    extensions: ['.sh', '.bash', '.zsh', '.bat', '.cmd', '.ps1'],
    aliases: ['Shell', 'sh', 'bash', 'zsh', 'powershell', 'batch'],
  },
  rust: {
    id: 'rust',
    extensions: ['.rs'],
    aliases: ['Rust', 'rust'],
  },
  go: {
    id: 'go',
    extensions: ['.go'],
    aliases: ['Go', 'go'],
  },
  kotlin: {
    id: 'kotlin',
    extensions: ['.kt', '.kts'],
    aliases: ['Kotlin', 'kotlin', 'kt'],
  },
  java: {
    id: 'java',
    extensions: ['.java'],
    aliases: ['Java', 'java'],
  },
  dart: {
    id: 'dart',
    extensions: ['.dart'],
    aliases: ['Dart', 'dart'],
  },
};

// ============================================================================
// ⌨️ KEYBOARD SHORTCUTS
// ============================================================================

export const KEYBOARD_SHORTCUTS = {
  // File
  NEW_FILE: { key: 'Ctrl+N', mac: 'Cmd+N', action: 'New File' },
  NEW_FOLDER: { key: 'Ctrl+Shift+N', mac: 'Cmd+Shift+N', action: 'New Folder' },
  OPEN_FILE: { key: 'Ctrl+O', mac: 'Cmd+O', action: 'Open File' },
  SAVE: { key: 'Ctrl+S', mac: 'Cmd+S', action: 'Save' },
  SAVE_ALL: { key: 'Ctrl+K S', mac: 'Cmd+K S', action: 'Save All' },

  // Edit
  UNDO: { key: 'Ctrl+Z', mac: 'Cmd+Z', action: 'Undo' },
  REDO: { key: 'Ctrl+Y', mac: 'Cmd+Shift+Z', action: 'Redo' },
  CUT: { key: 'Ctrl+X', mac: 'Cmd+X', action: 'Cut' },
  COPY: { key: 'Ctrl+C', mac: 'Cmd+C', action: 'Copy' },
  PASTE: { key: 'Ctrl+V', mac: 'Cmd+V', action: 'Paste' },
  FIND: { key: 'Ctrl+F', mac: 'Cmd+F', action: 'Find' },
  REPLACE: { key: 'Ctrl+H', mac: 'Cmd+H', action: 'Replace' },

  // View
  TOGGLE_SIDEBAR: { key: 'Ctrl+B', mac: 'Cmd+B', action: 'Toggle Sidebar' },
  TOGGLE_PANEL: { key: 'Ctrl+J', mac: 'Cmd+J', action: 'Toggle Panel' },
  TOGGLE_TERMINAL: { key: 'Ctrl+`', mac: 'Cmd+`', action: 'Toggle Terminal' },
  COMMAND_PALETTE: { key: 'Ctrl+Shift+P', mac: 'Cmd+Shift+P', action: 'Command Palette' },
  QUICK_OPEN: { key: 'Ctrl+P', mac: 'Cmd+P', action: 'Quick Open' },

  // Navigation
  GO_TO_FILE: { key: 'Ctrl+P', mac: 'Cmd+P', action: 'Go to File' },
  GO_TO_SYMBOL: { key: 'Ctrl+Shift+O', mac: 'Cmd+Shift+O', action: 'Go to Symbol' },
  GO_TO_LINE: { key: 'Ctrl+G', mac: 'Cmd+G', action: 'Go to Line' },

  // Editor
  CLOSE_TAB: { key: 'Ctrl+W', mac: 'Cmd+W', action: 'Close Tab' },
  CLOSE_ALL_TABS: { key: 'Ctrl+K Ctrl+W', mac: 'Cmd+K Cmd+W', action: 'Close All Tabs' },
  NEXT_TAB: { key: 'Ctrl+Tab', mac: 'Cmd+Tab', action: 'Next Tab' },
  PREV_TAB: { key: 'Ctrl+Shift+Tab', mac: 'Cmd+Shift+Tab', action: 'Previous Tab' },

  // AI
  OPEN_AI_CHAT: { key: 'Ctrl+Shift+A', mac: 'Cmd+Shift+A', action: 'Open AI Chat' },
  INLINE_COMPLETION: { key: 'Ctrl+Space', mac: 'Cmd+Space', action: 'Trigger Completion' },
  TOGGLE_MULTI_AGENT: { key: 'Ctrl+Shift+M', mac: 'Cmd+Shift+M', action: 'Toggle Multi-Agent Mode' },
};

// ============================================================================
// ⚙️ DEFAULT SETTINGS
// ============================================================================

export const DEFAULT_SETTINGS = {
  // Appearance
  theme: 'dark',
  fontSize: 14,
  fontFamily: 'JetBrains Mono, Fira Code:, monospace',
  lineHeight: 1.5,
  wordWrap: true,
  minimap: true,
  breadcrumbs: true,

  // Editor
  tabSize: 2,
  insertSpaces: true,
  detectIndentation: true,
  trimTrailingWhitespace: true,
  insertFinalNewline: true,

  // Files
  autoSave: 'afterDelay',
  autoSaveDelay: 1000,
  exclude: [
    '**/node_modules',
    '**/.git',
    '**/dist',
    '**/build',
    '**/.next',
    '**/.nuxt',
    '**/__pycache__',
    '**/.venv',
    '**/.env',
  ],

  // Terminal
  terminalFontSize: 12,
  terminalFontFamily: 'JetBrains Mono, monospace',
  terminalCursorStyle: 'line',
  terminalCursorBlink: true,

  // AI
  aiEnabled: true,
  aiAutoComplete: true,
  aiInlineSuggestions: true,
  aiTemperature: 0.7,

  // Multi-Agent
  multiAgentEnabled: true,
  preferredAgent: null, // null = auto-detect
};

// ============================================================================
// 🚨 ERROR & SUCCESS MESSAGES
// ============================================================================

export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection.',
  UNAUTHORIZED: 'Session expired. Please sign in again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  SERVER_ERROR: 'An unexpected error occurred. Please try again.',
  VALIDATION_ERROR: 'Please check your input and try again.',
  FILE_TOO_LARGE: 'File size exceeds the maximum limit.',
  UNSUPPORTED_FORMAT: 'This file format is not supported.',
  AGENT_ERROR: 'Agent encountered an error. Please try again.',
  STREAM_ERROR: 'Stream connection lost. Retrying...',
};

export const SUCCESS_MESSAGES = {
  FILE_SAVED: 'File saved successfully.',
  FILE_CREATED: 'File created successfully.',
  FILE_DELETED: 'File deleted successfully.',
  SESSION_CREATED: 'Session created successfully.',
  SETTINGS_SAVED: 'Settings saved successfully.',
  COPIED_TO_CLIPBOARD: 'Copied to clipboard.',
  AGENT_ACTIVATED: 'Agent activated successfully.',
  CODE_GENERATED: 'Code generated successfully.',
  PROJECT_PORTED: 'Project ported successfully.',
};

// ============================================================================
// 🎯 INTENT DETECTION PATTERNS (Frontend Mirror of Backend)
// ============================================================================

export const INTENT_PATTERNS = {
  CODE_GENERATOR: [
    /\b(create|generate|build|make|write|implement|develop|code)\b.*\b(app|application|project|website|api|service|function|class|component)\b/i,
    /\b(from scratch|new project|start fresh|greenfield)\b/i,
    /\b(generate|create)\b.*\b(code|file|script|module)\b/i,
  ],
  CODE_UPDATER: [
    /\b(update|modify|change|edit|add|insert|append|extend)\b.*\b(to|in|into)\b/i,
    /\b(add feature|implement|integrate)\b.*\b(to|into)\b.*\b(existing|current|project)\b/i,
    /\b(update|upgrade)\b.*\b(version|dependency|library|package)\b/i,
  ],
  CODE_FIXER: [
    /\b(fix|debug|repair|correct|resolve|solve)\b.*\b(error|bug|issue|problem|exception|crash|fail)\b/i,
    /\b(not working|broken|fails|throws error|compilation error)\b/i,
    /\b(syntax error|runtime error|logic error|type error)\b/i,
  ],
  PERFORMANCE_METRICER: [
    /\b(performance|optimize|speed|fast|slow|latency|throughput|benchmark|profile)\b/i,
    /\b(memory leak|cpu usage|bottleneck|inefficient|slow query)\b/i,
    /\b(scale|scaling|concurrent|parallel|async|threading)\b/i,
  ],
  AUTO_IMPROVEMENTER: [
    /\b(improve|enhance|better|clean|refactor|modernize|upgrade)\b.*\b(code|quality|structure|architecture)\b/i,
    /\b(best practice|design pattern|solid principles|clean code)\b/i,
    /\b(code review|review|suggest improvements)\b/i,
  ],
  SECURITY_AUDITOR: [
    /\b(security|secure|vulnerability|exploit|injection|xss|csrf|auth)\b/i,
    /\b(sanitize|validate|encrypt|hash|password|token|jwt)\b/i,
    /\b(penetration test|security audit|security check)\b/i,
  ],
  DOCUMENTATION_WRITER: [
    /\b(document|doc|readme|comment|explain|description|api doc)\b/i,
    /\b(write documentation|generate docs|document code)\b/i,
    /\b(swagger|openapi|jsdoc|docstring)\b/i,
  ],
  TEST_GENERATOR: [
    /\b(test|testing|unit test|integration test|e2e|spec)\b/i,
    /\b(jest|pytest|mocha|vitest|cypress|playwright)\b/i,
    /\b(test coverage|coverage|mock|stub|fixture)\b/i,
  ],
  REFACTORING_ENGINE: [
    /\b(refactor|restructure|reorganize|split|extract|simplify)\b/i,
    /\b(extract method|extract class|inline|rename|move)\b/i,
    /\b(technical debt|legacy code|spaghetti code)\b/i,
  ],
  PORTING_ENGINE: [
    /\b(port|migrate|convert|transform|transpile)\b.*\b(to|from)\b/i,
    /\b(rewrite in|convert to|migrate to)\b.*\b(python|javascript|typescript|kotlin|rust|go|java)\b/i,
  ],
  FILE_ORGANIZER: [
    /\b(organize|restructure|rearrange|sort|clean\s?up|tidy)\b.*\b(file|folder|directory|project|structure|workspace)s?\b/i,
    /\b(create|make|add|new)\b.*\b(folder|directory|subdirectory|dir)\b/i,
    /\b(move|rename|relocate|transfer)\b.*\b(file|folder|directory)s?\b/i,
    /\b(delete|remove|clean|purge)\b.*\b(file|folder|directory|unused|duplicate)s?\b/i,
    /\b(project\s?structure|folder\s?structure|directory\s?layout|file\s?layout)s?\b/i,
  ],
};

// Export all configurations
export default {
  API_URL,
  WS_URL,
  DEMO_MODE,
  FEATURES,
  EDITOR_CONFIG,
  AI_CONFIG,
  TERMINAL_CONFIG,
  THEME_CONFIG,
  AGENT_TYPES,
  AGENT_CONFIG,
  TECH_STACKS,
  ENDPOINTS,
  FILE_ICONS,
  LANGUAGE_DEFINITIONS,
  KEYBOARD_SHORTCUTS,
  DEFAULT_SETTINGS,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  INTENT_PATTERNS,
};
