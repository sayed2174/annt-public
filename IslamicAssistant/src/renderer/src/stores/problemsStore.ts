/**
 * 🔴 Problems Store — VS Code-style diagnostics aggregator
 * Collects markers from Monaco editor models (TypeScript, ESLint, etc.)
 * and provides them to the Problems panel and StatusBar.
 */

import { create } from 'zustand'

export type ProblemSeverity = 'error' | 'warning' | 'info' | 'hint'

export interface Problem {
  id: string
  severity: ProblemSeverity
  message: string
  source: string           // e.g. "typescript", "eslint", "json"
  filePath: string         // full absolute path
  fileName: string         // basename for display
  startLine: number
  startCol: number
  endLine: number
  endCol: number
  code?: string | number   // diagnostic code e.g. "ts(2304)"
}

interface ProblemsState {
  problems: Problem[]
  filter: 'all' | 'errors' | 'warnings' | 'infos'

  // Counts for StatusBar
  errorCount: number
  warningCount: number
  infoCount: number

  // Actions
  setProblems: (filePath: string, problems: Problem[]) => void
  clearFile: (filePath: string) => void
  clearAll: () => void
  setFilter: (filter: 'all' | 'errors' | 'warnings' | 'infos') => void
}

const recount = (problems: Problem[]) => ({
  errorCount: problems.filter(p => p.severity === 'error').length,
  warningCount: problems.filter(p => p.severity === 'warning').length,
  infoCount: problems.filter(p => p.severity === 'info' || p.severity === 'hint').length,
})

export const useProblemsStore = create<ProblemsState>((set) => ({
  problems: [],
  filter: 'all',
  errorCount: 0,
  warningCount: 0,
  infoCount: 0,

  setProblems: (filePath, newProblems) => set((state) => {
    const others = state.problems.filter(p => p.filePath !== filePath)
    const merged = [...others, ...newProblems]
    return { problems: merged, ...recount(merged) }
  }),

  clearFile: (filePath) => set((state) => {
    const remaining = state.problems.filter(p => p.filePath !== filePath)
    return { problems: remaining, ...recount(remaining) }
  }),

  clearAll: () => set({ problems: [], errorCount: 0, warningCount: 0, infoCount: 0 }),

  setFilter: (filter) => set({ filter }),
}))

/**
 * Helper: Convert Monaco marker severity (1-8) to our severity type
 */
export function monacoSeverityToString(severity: number): ProblemSeverity {
  switch (severity) {
    case 8: return 'error'
    case 4: return 'warning'
    case 2: return 'info'
    case 1: return 'hint'
    default: return 'info'
  }
}
