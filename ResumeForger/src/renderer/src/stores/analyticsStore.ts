/**
 * 📊 Analytics Store — Hybrid: serverless or FastAPI
 * In serverless mode, computes metrics locally from Zustand state.
 */

import { create } from 'zustand'
import { apiClient } from '../services/apiClient'

function isServerless(): boolean {
  try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false' } catch { return true }
}

interface AnalyticsState {
  isLoading: boolean
  data: any | null
  codeMetrics: any | null
  agentUsage: any | null
  sessionStats: any | null
  dashboardData: any | null
  skillRadar: any | null
  productivityMetrics: any | null
  activityHeatmap: any | null
  error: string | null

  fetchAnalytics: (sessionId: string) => Promise<void>
  fetchDashboard: (timeRange?: string) => void
  fetchSkillRadar: () => void
  fetchProductivity: (timeRange?: string) => void
  fetchHeatmap: (timeRange?: string) => void
  clearAnalytics: () => void
}

export const useAnalyticsStore = create<AnalyticsState>()((set) => ({
  isLoading: false,
  data: null,
  codeMetrics: null,
  agentUsage: null,
  sessionStats: null,
  dashboardData: null,
  skillRadar: null,
  productivityMetrics: null,
  activityHeatmap: null,
  error: null,

  fetchAnalytics: async (sessionId) => {
    set({ isLoading: true, error: null })
    try {
      if (isServerless()) {
        const { getCodeQualityMetrics } = await import('../features/ai-chat/serverless/serverlessAnalyticsEngine')
        const metrics = getCodeQualityMetrics(sessionId)
        set({ isLoading: false, codeMetrics: metrics, agentUsage: null })
        return
      }
      const [metrics, usage] = await Promise.allSettled([
        apiClient.get(`/api/analytics/code-metrics/${sessionId}`),
        apiClient.get(`/api/analytics/agent-usage/${sessionId}`),
      ])
      set({
        isLoading: false,
        codeMetrics: metrics.status === 'fulfilled' ? metrics.value.data : null,
        agentUsage: usage.status === 'fulfilled' ? usage.value.data : null,
      })
    } catch (err: any) {
      set({ isLoading: false, error: err.message })
    }
  },

  fetchDashboard: async (timeRange = '7d') => {
    set({ isLoading: true })
    try {
      if (isServerless()) {
        const { getDashboardAnalytics } = await import('../features/ai-chat/serverless/serverlessAnalyticsEngine')
        set({ dashboardData: getDashboardAnalytics(timeRange as any), isLoading: false })
        return
      }
      const r = await apiClient.get(`/api/analytics/dashboard?time_range=${timeRange}`)
      set({ dashboardData: r.data, isLoading: false })
    } catch (err: any) { set({ isLoading: false, error: err.message }) }
  },

  fetchSkillRadar: async () => {
    try {
      if (isServerless()) {
        const { getSkillRadar } = await import('../features/ai-chat/serverless/serverlessAnalyticsEngine')
        set({ skillRadar: getSkillRadar() })
        return
      }
      const r = await apiClient.get('/api/analytics/skill-radar')
      set({ skillRadar: r.data })
    } catch {}
  },

  fetchProductivity: async (timeRange = '30d') => {
    try {
      if (isServerless()) {
        const { getProductivityMetrics } = await import('../features/ai-chat/serverless/serverlessAnalyticsEngine')
        set({ productivityMetrics: getProductivityMetrics(timeRange as any) })
        return
      }
      const r = await apiClient.get(`/api/analytics/productivity?time_range=${timeRange}`)
      set({ productivityMetrics: r.data })
    } catch {}
  },

  fetchHeatmap: async (timeRange = '30d') => {
    try {
      if (isServerless()) {
        const { getActivityHeatmap } = await import('../features/ai-chat/serverless/serverlessAnalyticsEngine')
        set({ activityHeatmap: getActivityHeatmap(timeRange as any) })
        return
      }
      const r = await apiClient.get(`/api/analytics/activity-heatmap?time_range=${timeRange}`)
      set({ activityHeatmap: r.data })
    } catch {}
  },

  clearAnalytics: () => set({ data: null, codeMetrics: null, agentUsage: null, sessionStats: null, dashboardData: null }),
}))
