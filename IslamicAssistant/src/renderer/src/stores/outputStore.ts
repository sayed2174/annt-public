import { create } from 'zustand'

export type LogLevel = 'info' | 'warn' | 'error' | 'debug'

export interface LogEntry {
  id: string
  timestamp: string
  level: LogLevel
  message: string
  source: string
}

interface OutputState {
  logs: LogEntry[]
  appendLog: (source: string, message: string, level?: LogLevel) => void
  clearLogs: (source?: string) => void
}

export const useOutputStore = create<OutputState>((set) => ({
  logs: [
    { id: '1', timestamp: new Date().toISOString(), level: 'info', message: 'Nexus IDE core systems online.', source: 'System' },
    { id: '2', timestamp: new Date().toISOString(), level: 'debug', message: 'Extension host activated.', source: 'Extension Host' },
  ],
  appendLog: (source, message, level = 'info') => set((state) => ({
    logs: [...state.logs, {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      level,
      message,
      source
    }]
  })),
  clearLogs: (source) => set((state) => ({
    logs: source ? state.logs.filter(l => l.source !== source) : []
  }))
}))
