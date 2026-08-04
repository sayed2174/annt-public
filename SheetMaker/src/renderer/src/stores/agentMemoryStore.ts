/**
 * 🧠 Agent Memory Store — Hybrid: serverless IndexedDB or FastAPI
 */

import { create } from 'zustand'
import { memoryAPI, devAPI } from '../services/apiClient'
import { showToast } from '../utils/toast'

function isServerless(): boolean {
  try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true }
}

interface MemoryEntry {
  id: string
  type: string
  content: string
  timestamp: string
  importance: number
  cluster?: string
}

interface MemoryCluster {
  name: string
  entries: MemoryEntry[]
  summary?: string
}

interface AgentMemoryState {
  isLoading: boolean
  memories: MemoryEntry[]
  clusters: MemoryCluster[]
  summary: any | null
  learningStats: any | null
  userProfile: any | null
  error: string | null

  fetchMemories: (sessionId: string, query?: string) => Promise<void>
  fetchClusters: (sessionId: string) => Promise<void>
  fetchSummary: (sessionId: string) => Promise<void>
  fetchLearningStats: (sessionId: string) => Promise<void>
  fetchUserProfile: () => void
  deleteMemory: (sessionId: string, memoryId: string) => Promise<void>
  reindexCodebase: (sessionId: string) => Promise<void>
  consolidate: (sessionId: string) => Promise<void>
  clearAll: () => void
}

export const useAgentMemoryStore = create<AgentMemoryState>()((set) => ({
  isLoading: false,
  memories: [],
  clusters: [],
  summary: null,
  learningStats: null,
  userProfile: null,
  error: null,

  fetchMemories: async (sessionId, query) => {
    set({ isLoading: true })
    try {
      if (isServerless()) {
        const { getMemories } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
        const data = await getMemories(sessionId, { query, limit: 50 })
        set({ memories: data as any, isLoading: false })
        return
      }
      const data = await memoryAPI.getMemories(sessionId)
      set({ memories: data.memories || data || [], isLoading: false })
    } catch (err: any) {
      set({ isLoading: false, error: err.message })
    }
  },

  fetchClusters: async (sessionId) => {
    try {
      if (isServerless()) {
        const { clusterMemories } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
        const clusters = await clusterMemories(sessionId)
        set({ clusters: clusters.map(c => ({ name: c.domain, entries: c.memories as any, summary: `${c.count} entries, avg importance ${c.avg_importance.toFixed(2)}` })) })
        return
      }
      const data = await memoryAPI.getClusters(sessionId)
      set({ clusters: data.clusters || data || [] })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  fetchSummary: async (sessionId) => {
    try {
      if (isServerless()) {
        const { getMemorySummary } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
        set({ summary: await getMemorySummary(sessionId) })
        return
      }
      const data = await memoryAPI.getSummary(sessionId)
      set({ summary: data })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  fetchLearningStats: async (sessionId) => {
    try {
      if (isServerless()) {
        const { getLearningStats } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
        set({ learningStats: await getLearningStats(sessionId) })
        return
      }
      const data = await memoryAPI.getLearningStats(sessionId)
      set({ learningStats: data })
    } catch (err: any) {
      set({ error: err.message })
    }
  },

  fetchUserProfile: async () => {
    if (isServerless()) {
      const { getUserMemoryProfile } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
      set({ userProfile: getUserMemoryProfile() })
    }
  },

  deleteMemory: async (sessionId, memoryId) => {
    try {
      if (isServerless()) {
        const { deleteMemory } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
        await deleteMemory(sessionId, memoryId)
        set(s => ({ memories: s.memories.filter(m => m.id !== memoryId) }))
        showToast('Memory entry deleted', 'info')
        return
      }
      await memoryAPI.deleteMemory(sessionId, memoryId)
      set(s => ({ memories: s.memories.filter(m => m.id !== memoryId) }))
      showToast('Memory entry deleted', 'info')
    } catch {
      showToast('Failed to delete memory', 'error')
    }
  },

  reindexCodebase: async (sessionId) => {
    set({ isLoading: true })
    try {
      if (!isServerless()) {
        await devAPI.reindexCodebase(sessionId)
      }
      showToast('Vector index rebuilt', 'success')
      set({ isLoading: false })
    } catch {
      set({ isLoading: false })
      showToast('Re-index failed', 'error')
    }
  },

  consolidate: async (sessionId) => {
    if (!isServerless()) return
    try {
      const { consolidateMemories } = await import('../features/ai-chat/serverless/serverlessMemoryStore')
      const pruned = await consolidateMemories(sessionId)
      showToast(`Consolidated: pruned ${pruned} low-importance memories`, 'success')
    } catch {
      showToast('Consolidation failed', 'error')
    }
  },

  clearAll: () => set({ memories: [], clusters: [], summary: null, learningStats: null }),
}))
