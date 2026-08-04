/**
 * 🔒 Security Store — Ported from frontend
 */

import { create } from 'zustand'
import { apiClient } from '../services/apiClient'
import { showToast } from '../utils/toast'
import { AI_CONFIG } from '../utils/config'

interface Vulnerability {
  id: string
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info'
  title: string
  description: string
  file?: string
  line?: number
  recommendation?: string
}

interface SecurityState {
  isScanning: boolean
  lastScanDate: string | null
  vulnerabilities: Vulnerability[]
  overallScore: number | null
  scanProgress: number
  error: string | null

  startScan: (sessionId: string, flavor: string, model?: string) => Promise<void>
  clearResults: () => void
}

export const useSecurityStore = create<SecurityState>()((set) => ({
  isScanning: false,
  lastScanDate: null,
  vulnerabilities: [],
  overallScore: null,
  scanProgress: 0,
  error: null,

  startScan: async (sessionId, flavor, model = AI_CONFIG.DEFAULT_MODEL) => {
    set({ isScanning: true, scanProgress: 0, error: null })
    try {
      const result = await apiClient.post('/api/dev/scan', { session_id: sessionId, flavor, model })
      set({
        isScanning: false,
        vulnerabilities: result.data.vulnerabilities || [],
        overallScore: result.data.score ?? null,
        lastScanDate: new Date().toISOString(),
        scanProgress: 100,
      })
      showToast('Security scan completed', 'success')
    } catch (err: any) {
      set({ isScanning: false, error: err.message, scanProgress: 0 })
      showToast('Security scan failed', 'error')
    }
  },

  clearResults: () => set({ vulnerabilities: [], overallScore: null, lastScanDate: null, scanProgress: 0 }),
}))
