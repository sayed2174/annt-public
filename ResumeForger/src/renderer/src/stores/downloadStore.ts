/**
 * 📥 Download Store — Ported from frontend
 */

import { create } from 'zustand'
import { showToast } from '../utils/toast'

interface DownloadItem {
  id: string
  filename: string
  progress: number
  status: 'pending' | 'downloading' | 'complete' | 'error'
  url?: string
  blob?: Blob
  error?: string
}

interface DownloadState {
  queue: DownloadItem[]
  addDownload: (item: DownloadItem) => void
  updateProgress: (id: string, progress: number) => void
  completeDownload: (id: string, blob: Blob) => void
  failDownload: (id: string, error: string) => void
  removeDownload: (id: string) => void
  clearAll: () => void
  startLocalDownload: (blob: Blob, filename: string) => void
}

export const useDownloadStore = create<DownloadState>()((set, get) => ({
  queue: [],

  addDownload: (item) => set(s => ({ queue: [...s.queue, item] })),

  updateProgress: (id, progress) =>
    set(s => ({
      queue: s.queue.map(d => d.id === id ? { ...d, progress, status: 'downloading' as const } : d),
    })),

  completeDownload: (id, blob) =>
    set(s => ({
      queue: s.queue.map(d =>
        d.id === id ? { ...d, progress: 100, status: 'complete' as const, blob } : d
      ),
    })),

  failDownload: (id, error) =>
    set(s => ({
      queue: s.queue.map(d =>
        d.id === id ? { ...d, status: 'error' as const, error } : d
      ),
    })),

  removeDownload: (id) => set(s => ({ queue: s.queue.filter(d => d.id !== id) })),

  clearAll: () => set({ queue: [] }),

  startLocalDownload: (blob, filename) => {
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    showToast(`Downloaded: ${filename}`, 'success')
  },
}))
