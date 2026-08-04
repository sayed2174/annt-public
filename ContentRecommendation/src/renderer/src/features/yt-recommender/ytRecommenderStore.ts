/**
 * 🎬 Zustand Store for YouTube Recommender, Educational Analyzer, & Downloader Studio
 * UPGRADED: Recommendation History Storage, Deduplication, Pagination, Native Downloader Integration
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  serverlessYTRecommenderEngine,
  VideoRecommendation,
  VideoAnalysis,
  QuizQuestion,
  DownloaderTask,
  TopicReasoning
} from '../../services/serverlessYTRecommenderEngine'
import { showToast } from '../../utils/toast'
import { getClientModel } from '../../services/langchainWordAgent'
import { useAIStore } from '../../stores/aiStore'
import { useSettingsStore } from '../../stores/settingsStore'

export interface LearningPathStep {
  id: string
  title: string
  description: string
  skill_level: 'Beginner' | 'Intermediate' | 'Advanced'
  duration: string
  video_url?: string
}

/**
 * Helper: Strict Video Deduplication by ID & Title
 */
export function dedupeVideos(videos: VideoRecommendation[]): VideoRecommendation[] {
  const seenIds = new Set<string>()
  const seenTitles = new Set<string>()
  const result: VideoRecommendation[] = []

  for (const v of videos) {
    if (!v || !v.id || !v.title) continue
    const cleanTitle = v.title.toLowerCase().trim().replace(/[^a-z0-9]/g, '')
    if (seenIds.has(v.id) || seenTitles.has(cleanTitle)) {
      continue
    }
    seenIds.add(v.id)
    seenTitles.add(cleanTitle)
    result.push(v)
  }

  return result
}

/**
 * 💾 Save Recommendation History to persistent JSON file & LocalStorage
 * Works seamlessly in web mode and bundled standalone desktop builds
 */
export async function saveHistoryToJSONFile(history: VideoRecommendation[]) {
  const jsonStr = JSON.stringify(history, null, 2)
  const customSavePath = useSettingsStore.getState().savePath

  try {
    localStorage.setItem('annt_yt_recommendation_history.json', jsonStr)
  } catch (e) {
    console.warn('LocalStorage save history failed', e)
  }

  try {
    const eApi = (window as any).electronAPI
    if (eApi?.fs?.writeFile) {
      if (customSavePath) {
        const customFilePath = `${customSavePath}/recommendation_history.json`.replace(/\\/g, '/')
        await eApi.fs.writeFile(customFilePath, jsonStr)
      }
      if (eApi?.app?.getPath) {
        const appData = await eApi.app.getPath('appData')
        if (appData) {
          const filePath = `${appData}/recommendation_history.json`.replace(/\\/g, '/')
          await eApi.fs.writeFile(filePath, jsonStr)
        }
      }
    }
  } catch (e) {
    console.warn('Native FS save history failed', e)
  }
}

/**
 * 📂 Load Recommendation History from persistent JSON file / LocalStorage
 */
export async function loadHistoryFromJSONFile(): Promise<VideoRecommendation[]> {
  try {
    const eApi = (window as any).electronAPI
    if (eApi?.app?.getPath && eApi?.fs?.readFile) {
      const appData = await eApi.app.getPath('appData')
      if (appData) {
        const filePath = `${appData}/recommendation_history.json`.replace(/\\/g, '/')
        const content = await eApi.fs.readFile(filePath)
        if (content) {
          const parsed = JSON.parse(content)
          if (Array.isArray(parsed) && parsed.length > 0) return parsed
        }
      }
    }
  } catch (e) {
    // fallback to localStorage
  }

  try {
    const raw = localStorage.getItem('annt_yt_recommendation_history.json')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch (e) {
    console.warn('LocalStorage read history failed', e)
  }

  return []
}

interface YTRecommenderState {
  activeTab: 'recommendations' | 'education' | 'downloader' | 'vector-history' | 'watchlater' | 'learning-path' | 'history'

  // Recommendations state
  searchQuery: string
  recommendations: VideoRecommendation[]
  isSearching: boolean
  sortBy: 'default' | 'rating-desc' | 'views-desc' | 'match-desc'
  skillFilter: 'All' | 'Beginner' | 'Intermediate' | 'Advanced'
  durationFilter: 'Any' | '< 10 min' | '10–30 min' | '30–60 min' | '> 1 hour'

  // Sub-Topic Filtering & Reasoning
  subTopicFilter: string
  topicReasoning: TopicReasoning | null
  reasoningMode: 'deep' | 'quick'
  fetchCount: number

  // Pagination state
  currentPage: number
  itemsPerPage: number

  // Persistent Recommendation History Store
  recommendationHistory: VideoRecommendation[]

  // Search history
  searchHistory: string[]

  // Watch Later
  watchLater: VideoRecommendation[]

  // Selected video & analysis modal state
  selectedVideo: VideoRecommendation | null
  selectedVideoKey: number   // Unique key per open — ensures modal resets even for same video ID
  videoAnalysis: VideoAnalysis | null
  isAnalyzing: boolean

  // Educational Quiz state
  activeQuiz: QuizQuestion[] | null
  quizScore: number | null

  // Downloader tasks state
  downloadQueue: DownloaderTask[]
  downloadModalOpen: boolean
  pendingDownloadVideo: VideoRecommendation | null

  // Learning Path
  learningPath: LearningPathStep[]
  isGeneratingPath: boolean

  // Actions
  setActiveTab: (tab: YTRecommenderState['activeTab']) => void
  setSearchQuery: (query: string) => void
  setSortBy: (sort: YTRecommenderState['sortBy']) => void
  setSkillFilter: (filter: YTRecommenderState['skillFilter']) => void
  setDurationFilter: (filter: YTRecommenderState['durationFilter']) => void
  setSubTopicFilter: (filter: string) => void
  setReasoningMode: (mode: 'deep' | 'quick') => void
  setFetchCount: (count: number) => void

  // Pagination actions
  setCurrentPage: (page: number) => void
  setItemsPerPage: (num: number) => void

  executeSearch: (query?: string, fetchCountOverride?: number) => Promise<void>
  clearSearchHistory: () => void
  clearRecommendationHistory: () => void
  deleteHistoryItem: (videoId: string) => void
  exportHistoryToJSON: () => void
  importHistoryFromJSON: (jsonStr: string) => boolean

  // Watch Later
  toggleWatchLater: (video: VideoRecommendation) => void

  openVideoAnalysis: (video: VideoRecommendation) => void
  triggerVideoAnalysis: (video?: VideoRecommendation | null, filePath?: string) => Promise<void>
  closeVideoAnalysis: () => void

  generateQuiz: (topic: string) => Promise<void>
  submitQuiz: (answers: Record<string, number>) => void

  openDownloadModal: (video: VideoRecommendation) => void
  closeDownloadModal: () => void
  addDownloadTask: (video: VideoRecommendation, format: string, quality: string, formatId?: string, mergeMode?: boolean) => void
  clearCompletedDownloads: () => void

  clearVectorCache: () => void

  // Learning Path
  generateLearningPath: (goal: string) => Promise<void>
}

export const useYTRecommenderStore = create<YTRecommenderState>()(
  persist(
    (set, get) => ({
      activeTab: 'recommendations',
      searchQuery: '',
      recommendations: [],
      isSearching: false,
      sortBy: 'default',
      skillFilter: 'All',
      durationFilter: 'Any',

      subTopicFilter: 'All',
      topicReasoning: null,
      reasoningMode: 'deep',
      fetchCount: 16,

      currentPage: 1,
      itemsPerPage: 8,

      recommendationHistory: [],
      searchHistory: [],
      watchLater: [],

      selectedVideo: null,
      selectedVideoKey: 0,
      videoAnalysis: null,
      isAnalyzing: false,

      activeQuiz: null,
      quizScore: null,

      downloadQueue: [],
      downloadModalOpen: false,
      pendingDownloadVideo: null,

      learningPath: [],
      isGeneratingPath: false,

      setActiveTab: (tab) => set({ activeTab: tab }),
      setSearchQuery: (query) => set({ searchQuery: query }),
      setSortBy: (sort) => set({ sortBy: sort, currentPage: 1 }),
      setSkillFilter: (filter) => set({ skillFilter: filter, currentPage: 1 }),
      setDurationFilter: (filter) => set({ durationFilter: filter, currentPage: 1 }),
      setSubTopicFilter: (filter) => set({ subTopicFilter: filter, currentPage: 1 }),
      setReasoningMode: (mode) => set({ reasoningMode: mode }),
      setFetchCount: (count) => set({ fetchCount: count }),
      setCurrentPage: (page) => set({ currentPage: page }),
      setItemsPerPage: (num) => set({ itemsPerPage: num, currentPage: 1 }),

      clearSearchHistory: () => set({ searchHistory: [] }),
      clearRecommendationHistory: () => {
        set({ recommendationHistory: [] })
        saveHistoryToJSONFile([])
        showToast('Recommendation History cleared', 'info')
      },
      deleteHistoryItem: (videoId: string) => {
        const updated = get().recommendationHistory.filter(v => v.id !== videoId)
        set({ recommendationHistory: updated })
        saveHistoryToJSONFile(updated)
        showToast('Item deleted from history', 'info')
      },
      exportHistoryToJSON: async () => {
        const history = get().recommendationHistory
        const jsonStr = JSON.stringify(history, null, 2)
        const customSavePath = useSettingsStore.getState().savePath
        const fileName = `annt_recommendation_history_${new Date().toISOString().slice(0, 10)}.json`

        try {
          const eApi = (window as any).electronAPI
          if (customSavePath && eApi?.fs?.writeFile) {
            const targetFilePath = `${customSavePath}/${fileName}`.replace(/\\/g, '/')
            const res = await eApi.fs.writeFile(targetFilePath, jsonStr)
            if (res?.success !== false) {
              showToast(`Exported to ${targetFilePath} 💾`, 'success')
              return
            }
          }
        } catch (e) {
          console.warn('Custom save path export failed', e)
        }

        const blob = new Blob([jsonStr], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
        URL.revokeObjectURL(url)
        showToast('Exported recommendation history to JSON file 💾', 'success')
      },
      importHistoryFromJSON: (jsonStr: string) => {
        try {
          const parsed = JSON.parse(jsonStr)
          if (Array.isArray(parsed)) {
            const merged = dedupeVideos([...parsed, ...get().recommendationHistory])
            set({ recommendationHistory: merged })
            saveHistoryToJSONFile(merged)
            showToast(`Imported ${parsed.length} recommendations to history 📂`, 'success')
            return true
          }
        } catch {
          showToast('Failed to import JSON history file', 'error')
        }
        return false
      },

      toggleWatchLater: (video) => {
        const { watchLater } = get()
        const exists = watchLater.some(v => v.id === video.id)
        if (exists) {
          set({ watchLater: watchLater.filter(v => v.id !== video.id) })
          showToast(`Removed "${video.title}" from Watch Later`, 'info')
        } else {
          set({ watchLater: dedupeVideos([video, ...watchLater]) })
          showToast(`Saved "${video.title}" to Watch Later`, 'success')
        }
      },

      executeSearch: async (queryStr?: string, fetchCountOverride?: number) => {
        const q = queryStr !== undefined ? queryStr : get().searchQuery
        const trimmed = q.trim()
        if (!trimmed) return

        const { reasoningMode } = get()
        set({ isSearching: true, searchQuery: trimmed, currentPage: 1, subTopicFilter: 'All' })

        // Record in search history
        const prevHistory = get().searchHistory.filter(h => h !== trimmed)
        set({ searchHistory: [trimmed, ...prevHistory].slice(0, 30) })

        try {
          // Use override if provided (avoids stale-closure on fetchCount when changed via UI)
          const fetchTargetCount = fetchCountOverride ?? get().fetchCount ?? 16
          const rawResults = await serverlessYTRecommenderEngine.getRecommendations(trimmed, fetchTargetCount, reasoningMode)

          // topicReasoning is only set by the engine in 'deep' mode.
          // In 'quick' mode we explicitly clear it so the reasoning card does not appear.
          const topicReasoning = reasoningMode === 'quick'
            ? null
            : serverlessYTRecommenderEngine.getTopicReasoning(trimmed)

          // Strict deduplication
          const results = dedupeVideos(rawResults)

          // Accumulate all recommendations into persistent JSON history across searches
          const accumulatedHistory = dedupeVideos([...results, ...get().recommendationHistory])
          saveHistoryToJSONFile(accumulatedHistory)

          set({
            recommendations: results,
            recommendationHistory: accumulatedHistory,
            topicReasoning: topicReasoning,
            isSearching: false,
            currentPage: 1
          })

          if (reasoningMode === 'quick') {
            showToast(`🔍 Found ${results.length} keyword-matched recommendation${results.length !== 1 ? 's' : ''}`, 'success')
          } else {
            showToast(`🧠 AI Reasoned ${results.length} recommendations across topic pillars`, 'success')
          }
        } catch {
          set({ isSearching: false })
          showToast('Failed to fetch recommendations', 'error')
        }
      },

      openVideoAnalysis: (video) => {
        // Always generate a fresh key so the modal's useEffect fires even for same video ID
        set({ selectedVideo: video, selectedVideoKey: Date.now(), isAnalyzing: false, videoAnalysis: null })
      },

      triggerVideoAnalysis: async (video, filePath) => {
        const target = video || get().selectedVideo
        if (!target && !filePath) return
        set({ isAnalyzing: true, videoAnalysis: null })
        try {
          let analysis: VideoAnalysis | null = null
          if (filePath) {
            analysis = await serverlessYTRecommenderEngine.analyzeLocalVideoFile(filePath)
          } else if (target) {
            analysis = await serverlessYTRecommenderEngine.analyzeVideo(target.id, target.title)
          }
          set({ videoAnalysis: analysis, isAnalyzing: false })
          showToast('AI Transcript & Takeaways Generated ✨', 'success')
        } catch {
          set({ isAnalyzing: false })
          showToast('Failed to generate AI analysis', 'error')
        }
      },

      closeVideoAnalysis: () => set({ selectedVideo: null, videoAnalysis: null, isAnalyzing: false }),

      generateQuiz: async (topic) => {
        showToast('Generating AI Quiz...', 'info')
        const questions = await serverlessYTRecommenderEngine.generateQuiz(topic)
        set({ activeQuiz: questions, quizScore: null, activeTab: 'education' })
      },

      submitQuiz: (answers) => {
        const quiz = get().activeQuiz
        if (!quiz) return
        let correct = 0
        quiz.forEach(q => {
          if (answers[q.id] === q.correct_index) correct++
        })
        const scorePct = Math.round((correct / quiz.length) * 100)
        set({ quizScore: scorePct })
        showToast(`Quiz completed: ${scorePct}% (${correct}/${quiz.length} correct)`, 'success')
      },

      openDownloadModal: (video) => set({ downloadModalOpen: true, pendingDownloadVideo: video }),
      closeDownloadModal: () => set({ downloadModalOpen: false, pendingDownloadVideo: null }),

      addDownloadTask: (video, format, quality, formatId, mergeMode = false) => {
        const newTask = serverlessYTRecommenderEngine.createDownloadTask(video, format, quality, formatId, mergeMode)
        set(state => ({
          downloadQueue: [newTask, ...state.downloadQueue],
          downloadModalOpen: false,
          pendingDownloadVideo: null
        }))

        const label = mergeMode
          ? `🔀 Merging → ${format.toUpperCase()} ${quality}`
          : `${format.toUpperCase()} • ${quality}`
        showToast(`⬇ Queued "${video.title}" [${label}]`, 'success')

        // ── Real yt-dlp Tauri Sidecar Download ──────────────────────────────
        const eApi = (window as any).electronAPI
        if (eApi?.ytdlp?.download) {
          // Resolve the yt-dlp format string
          const fmtStr = formatId ||
            (['mp3', 'm4a', 'wav'].includes(format)
              ? 'bestaudio/best'
              : `bestvideo[height<=${quality.replace('p', '')}]+bestaudio/best[ext=mp4]/best`)

          // Fire and forget — progress streams via the global listener below
          eApi.ytdlp.download({
            taskId:      newTask.id,
            videoId:     video.id,
            formatStr:   fmtStr,
            mergeFormat: mergeMode ? (format === 'mp4' || !['mp3','m4a','wav','webm'].includes(format) ? 'mp4' : format) : undefined,
          }).catch((err: any) => {
            // Surface IPC-level errors immediately
            set(st => ({
              downloadQueue: st.downloadQueue.map(t =>
                t.id === newTask.id
                  ? { ...t, status: 'failed', error: String(err) }
                  : t
              )
            }))
            showToast(`Download failed: ${String(err)}`, 'error')
          })
          return
        }

        // ── Fallback: animated progress simulation (web / non-Tauri dev) ────
        let progress = 0
        const interval = setInterval(() => {
          progress += Math.floor(Math.random() * 18) + 8
          if (progress >= 100) {
            progress = 100
            clearInterval(interval)
            set(st => ({
              downloadQueue: st.downloadQueue.map(t =>
                t.id === newTask.id
                  ? { ...t, progress: 100, status: 'completed', completed_at: new Date().toISOString() }
                  : t
              )
            }))
            showToast(`✅ Download complete: ${video.title}`, 'success')
          } else {
            set(st => ({
              downloadQueue: st.downloadQueue.map(t =>
                t.id === newTask.id ? { ...t, progress, status: 'downloading' } : t
              )
            }))
          }
        }, 500)
      },

      clearCompletedDownloads: () => set(st => ({
        downloadQueue: st.downloadQueue.filter(t => t.status !== 'completed')
      })),

      clearVectorCache: () => {
        serverlessYTRecommenderEngine.clearVectorCache()
        showToast('Vector Cache cleared', 'info')
      },

      generateLearningPath: async (goal: string) => {
        set({ isGeneratingPath: true, learningPath: [] })
        showToast('🗺 Generating Learning Path...', 'info')
        try {
          const aiModel = useAIStore.getState().model
          const settings = useSettingsStore.getState()
          const modelName = aiModel || settings.openrouterBaseUrl || 'gpt-4o-mini'
          const apiKey = settings.apiKeys.openrouter || settings.apiKeys.openai || ''
          const llm = getClientModel(modelName, undefined, apiKey)

          const prompt = `You are an expert learning path architect. Given the user goal: "${goal}", generate a structured learning path of 5-7 sequential videos/courses.

Return ONLY a JSON array like:
[
  {
    "id": "step1",
    "title": "Video title here",
    "description": "One sentence on what this covers",
    "skill_level": "Beginner",
    "duration": "18 min"
  }
]

Steps should progress logically from foundational concepts to advanced topics. Use real, believable titles.`

          const result = await llm.invoke(prompt)
          const text = typeof result.content === 'string' ? result.content : ''
          const match = text.match(/\[.*\]/s)
          if (match) {
            const steps: LearningPathStep[] = JSON.parse(match[0])
            set({ learningPath: steps, isGeneratingPath: false })
            showToast(`Learning path ready: ${steps.length} steps`, 'success')
          } else {
            throw new Error('No JSON array found')
          }
        } catch (err) {
          console.error('Learning path generation failed', err)
          set({
            learningPath: [
              { id: 'step1', title: `Introduction to ${goal}`, description: 'Core fundamentals and concept overview', skill_level: 'Beginner', duration: '12 min' },
              { id: 'step2', title: `${goal} — Hands-on Workshop`, description: 'Practical implementation with real examples', skill_level: 'Beginner', duration: '28 min' },
              { id: 'step3', title: `Building Your First Project`, description: 'End-to-end project from scratch', skill_level: 'Intermediate', duration: '45 min' },
              { id: 'step4', title: `Advanced Patterns & Best Practices`, description: 'Production-level techniques and architecture', skill_level: 'Advanced', duration: '35 min' },
              { id: 'step5', title: `Testing, Optimization & Deployment`, description: 'Testing strategies, performance tuning, CI/CD', skill_level: 'Advanced', duration: '22 min' },
            ],
            isGeneratingPath: false
          })
          showToast('Generated example learning path', 'info')
        }
      },
    }),
    {
      name: 'annt-yt-recommender-store-v3',
      partialize: (state) => ({
        searchQuery: state.searchQuery,
        searchHistory: state.searchHistory,
        recommendationHistory: state.recommendationHistory,
        watchLater: state.watchLater,
        downloadQueue: state.downloadQueue,
        sortBy: state.sortBy,
        skillFilter: state.skillFilter,
        durationFilter: state.durationFilter,
        itemsPerPage: state.itemsPerPage,
        fetchCount: state.fetchCount,
        reasoningMode: state.reasoningMode
      })
    }
  )
)

// ─────────────────────────────────────────────────────────────────────────────
// 🎬 Global yt-dlp Progress Listener
// Registered once when the store module loads.
// Routes all ytdlp:progress Tauri events to the correct download task.
// ─────────────────────────────────────────────────────────────────────────────

;(function registerYtDlpProgressListener() {
  const eApi = (window as any).electronAPI
  if (!eApi?.ytdlp?.onProgress) return

  eApi.ytdlp.onProgress((evt: {
    taskId: string
    status: 'downloading' | 'merging' | 'completed' | 'failed'
    progress: number
    speed?: string
    eta?: string
    size?: string
    error?: string
  }) => {
    useYTRecommenderStore.setState(st => ({
      downloadQueue: st.downloadQueue.map(t => {
        if (t.id !== evt.taskId) return t
        return {
          ...t,
          progress:     Math.round(evt.progress ?? t.progress),
          speed:        evt.speed  ?? t.speed,
          eta:          evt.eta    ?? t.eta,
          size:         evt.size   ?? t.size,
          error:        evt.error  ?? t.error,
          status:       evt.status === 'completed' ? 'completed'
                      : evt.status === 'failed'    ? 'failed'
                      : 'downloading',
          ...(evt.status === 'completed' ? { completed_at: new Date().toISOString() } : {}),
        }
      })
    }))

    // Toast notifications for terminal states
    if (evt.status === 'completed') {
      const task = useYTRecommenderStore.getState().downloadQueue.find(t => t.id === evt.taskId)
      showToast(`✅ Downloaded: ${task?.title ?? 'Video'}`, 'success')
    } else if (evt.status === 'failed') {
      showToast(`❌ Download failed: ${evt.error ?? 'Unknown error'}`, 'error')
    }
  })
})()

