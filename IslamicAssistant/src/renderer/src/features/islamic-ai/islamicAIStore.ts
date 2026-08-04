/**
 * 🕌 Islamic AI Assistant Store — Zustand State Management
 * v2 additions:
 *   - Chat Sessions (named, persistent, with file-system JSON storage)
 *   - fetchedAt timestamp on prayer times for stale-revalidation
 *   - Stable deduplication helper (Map-based)
 *   - qiblaDirection properly stored per prayer entry
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ── Types ─────────────────────────────────────────────────────────────────────

export type TopicCategory =
  | 'general' | 'aqeedah' | 'fiqh' | 'seerah'
  | 'tafseer' | 'hadith'  | 'ethics' | 'dua' | 'history'

export type Madhab       = 'all' | 'hanafi' | 'maliki' | 'shafii' | 'hanbali'
export type CitationMode = 'inline' | 'footnotes' | 'card'
export type ReferenceType = 'quran' | 'hadith' | 'scholar'

export interface QuranReference {
  type: 'quran'
  surah: number
  ayah: number
  surahName: string
  surahNameArabic: string
  arabicText: string
  transliteration: string
  translation: string
  translator: string
}

export interface HadithReference {
  type: 'hadith'
  collection: string
  bookNumber?: number
  hadithNumber: number
  arabicText: string
  englishText: string
  grade: "Sahih" | "Hasan" | "Da'if" | "Mawdu'" | 'Unknown'
  narrator: string
  source: string
  link?: string
}

export interface ScholarReference {
  type: 'scholar'
  scholarName: string
  scholarEra: string
  madhab?: string
  quote: string
  sourceBook: string
  link?: string
}

export type IslamicReference = QuranReference | HadithReference | ScholarReference

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  references: IslamicReference[]
  topicCategory: TopicCategory
  timestamp: string
  isStreaming?: boolean
}

export interface ChatSession {
  id: string
  title: string
  topicCategory: TopicCategory
  madhab: Madhab
  createdAt: string
  updatedAt: string
  messageCount: number
  filePath?: string  // .awms/islamic-ai/<id>.json in workspace
}

export interface PrayerTime {
  fajr: string
  sunrise: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
  date: string
  hijriDate: string
  city: string
  qiblaDirection: number
  fetchedAt: string   // ISO timestamp for stale-revalidation
}

// ── Helper: stable Map-based deduplication ────────────────────────────────────

export function deduplicateRefs(refs: IslamicReference[]): IslamicReference[] {
  const seen = new Map<string, IslamicReference>()
  for (const r of refs) {
    let key: string
    if (r.type === 'quran')   key = `q:${r.surah}:${r.ayah}`
    else if (r.type === 'hadith') key = `h:${r.collection}:${r.hadithNumber}`
    else key = `s:${r.scholarName}`
    if (!seen.has(key)) seen.set(key, r)
  }
  return Array.from(seen.values())
}

// ── Workspace JSON persistence helpers ────────────────────────────────────────

const ISLAMIC_AI_DIR = '.awms/islamic-ai'

async function ensureDir(workspacePath: string): Promise<boolean> {
  const fs = window.electronAPI?.fs
  if (!fs) return false
  const dir = `${workspacePath}/${ISLAMIC_AI_DIR}`
  try { await fs.createDir(dir) } catch {}
  return true
}

export async function saveSessionToWorkspace(
  workspacePath: string,
  session: ChatSession,
  messages: ChatMessage[]
): Promise<string | null> {
  const fs = window.electronAPI?.fs
  if (!fs) return null
  await ensureDir(workspacePath)
  const filePath = `${workspacePath}/${ISLAMIC_AI_DIR}/${session.id}.json`
  const payload = JSON.stringify({ session, messages }, null, 2)
  const result  = await fs.writeFile(filePath, payload)
  return result?.success ? filePath : null
}

export async function loadSessionFromWorkspace(
  workspacePath: string,
  sessionId: string
): Promise<{ session: ChatSession; messages: ChatMessage[] } | null> {
  const fs = window.electronAPI?.fs
  if (!fs) return null
  const filePath = `${workspacePath}/${ISLAMIC_AI_DIR}/${sessionId}.json`
  try {
    const result = await fs.readFile(filePath)
    if (result?.error || !result?.content) return null
    return JSON.parse(result.content)
  } catch { return null }
}

export async function listWorkspaceSessions(
  workspacePath: string
): Promise<ChatSession[]> {
  const fs = window.electronAPI?.fs
  if (!fs) return []
  const dir = `${workspacePath}/${ISLAMIC_AI_DIR}`
  try {
    const entries: any[] = await fs.readDir(dir)
    const sessions: ChatSession[] = []
    for (const entry of entries) {
      if (!entry.name?.endsWith('.json')) continue
      try {
        const res = await fs.readFile(entry.path || `${dir}/${entry.name}`)
        if (res?.content) {
          const parsed = JSON.parse(res.content)
          if (parsed?.session) sessions.push(parsed.session)
        }
      } catch {}
    }
    return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  } catch { return [] }
}

export async function deleteSessionFromWorkspace(
  workspacePath: string,
  sessionId: string
): Promise<boolean> {
  const fs = window.electronAPI?.fs
  if (!fs) return false
  const filePath = `${workspacePath}/${ISLAMIC_AI_DIR}/${sessionId}.json`
  try {
    const result = await fs.delete(filePath)
    return !!result?.success
  } catch { return false }
}

// ── Store State Interface ─────────────────────────────────────────────────────

interface IslamicAIState {
  // Query
  query: string
  topicCategory: TopicCategory
  madhab: Madhab
  citationMode: CitationMode
  selectedModel: string

  // Streaming
  isStreaming: boolean
  streamingContent: string
  streamingReferences: IslamicReference[]

  // Session management
  activeSessionId: string | null
  sessions: ChatSession[]           // lightweight index (no messages)
  chatHistory: ChatMessage[]        // messages for active session

  // Prayer times
  prayerTimes: PrayerTime | null
  prayerCity: string
  prayerCalcMethod: string

  // Preferences
  quranTranslator: string
  selectedReciter: string
  activeTopicPath: string[]

  // Actions — query
  setQuery:         (q: string) => void
  setTopicCategory: (t: TopicCategory) => void
  setMadhab:        (m: Madhab) => void
  setCitationMode:  (c: CitationMode) => void
  setSelectedModel: (m: string) => void

  // Actions — streaming
  setIsStreaming:          (v: boolean) => void
  appendStreamingContent:  (chunk: string) => void
  addStreamingReference:   (ref: IslamicReference) => void
  resetStreaming:           () => void
  commitStreamingMessage:  () => void
  addUserMessage:          (content: string) => void

  // Actions — sessions
  createSession:   (title?: string) => ChatSession
  switchSession:   (id: string, messages: ChatMessage[]) => void
  updateSession:   (id: string, partial: Partial<ChatSession>) => void
  deleteSession:   (id: string) => void
  clearHistory:    () => void
  setSessionTitle: (id: string, title: string) => void

  // Actions — prayer
  setPrayerTimes:      (p: PrayerTime | null) => void
  setPrayerCity:       (c: string) => void
  setPrayerCalcMethod: (m: string) => void

  // Actions — preferences
  setQuranTranslator: (t: string) => void
  setSelectedReciter: (r: string) => void
  setActiveTopicPath: (p: string[]) => void
}

// ── Store ─────────────────────────────────────────────────────────────────────

function makeSessionId() { return `islamic-session-${Date.now()}` }

function newSession(title?: string, category: TopicCategory = 'general', madhab: Madhab = 'all'): ChatSession {
  const now = new Date().toISOString()
  return {
    id:            makeSessionId(),
    title:         title || `New Session — ${new Date().toLocaleString()}`,
    topicCategory: category,
    madhab,
    createdAt:     now,
    updatedAt:     now,
    messageCount:  0,
  }
}

export const useIslamicAIStore = create<IslamicAIState>()(
  persist(
    (set, get) => ({
      query:         '',
      topicCategory: 'general',
      madhab:        'all',
      citationMode:  'card',
      selectedModel: 'gemini-1.5-flash',

      isStreaming:          false,
      streamingContent:     '',
      streamingReferences:  [],

      activeSessionId: null,
      sessions:        [],
      chatHistory:     [],

      prayerTimes:       null,
      prayerCity:        '',
      prayerCalcMethod:  'MWL',

      quranTranslator:  'en.sahih',
      selectedReciter:  'ar.alafasy',
      activeTopicPath:  [],

      // ── Query ──────────────────────────────────────────────────────────────
      setQuery:         (q) => set({ query: q }),
      setTopicCategory: (t) => set({ topicCategory: t }),
      setMadhab:        (m) => set({ madhab: m }),
      setCitationMode:  (c) => set({ citationMode: c }),
      setSelectedModel: (m) => set({ selectedModel: m }),

      // ── Streaming ──────────────────────────────────────────────────────────
      setIsStreaming: (v) => set({ isStreaming: v }),

      appendStreamingContent: (chunk) =>
        set((s) => ({ streamingContent: s.streamingContent + chunk })),

      addStreamingReference: (ref) =>
        set((s) => ({ streamingReferences: [...s.streamingReferences, ref] })),

      resetStreaming: () =>
        set({ streamingContent: '', streamingReferences: [], isStreaming: false }),

      commitStreamingMessage: () => {
        const s = get()
        if (!s.streamingContent.trim()) return
        const assistantMsg: ChatMessage = {
          id:            `assistant-${Date.now()}`,
          role:          'assistant',
          content:       s.streamingContent,
          references:    s.streamingReferences,
          topicCategory: s.topicCategory,
          timestamp:     new Date().toISOString(),
        }
        const updatedHistory = [...s.chatHistory, assistantMsg]

        // Update session index metadata
        const updSessions = s.sessions.map(sess =>
          sess.id === s.activeSessionId
            ? { ...sess, messageCount: updatedHistory.length, updatedAt: new Date().toISOString() }
            : sess
        )

        set({
          chatHistory:         updatedHistory,
          streamingContent:    '',
          streamingReferences: [],
          isStreaming:         false,
          sessions:            updSessions,
        })
      },

      addUserMessage: (content) => {
        const s = get()
        const userMsg: ChatMessage = {
          id:            `user-${Date.now()}`,
          role:          'user',
          content,
          references:    [],
          topicCategory: s.topicCategory,
          timestamp:     new Date().toISOString(),
        }
        const updatedHistory = [...s.chatHistory, userMsg]
        const updSessions    = s.sessions.map(sess =>
          sess.id === s.activeSessionId
            ? { ...sess, messageCount: updatedHistory.length, updatedAt: new Date().toISOString() }
            : sess
        )
        set({ chatHistory: updatedHistory, query: '', sessions: updSessions })
      },

      // ── Sessions ───────────────────────────────────────────────────────────
      createSession: (title?) => {
        const s   = get()
        const sess = newSession(title, s.topicCategory, s.madhab)
        set((prev) => ({
          sessions:        [sess, ...prev.sessions],
          activeSessionId: sess.id,
          chatHistory:     [],
        }))
        return sess
      },

      switchSession: (id, messages) => {
        set({ activeSessionId: id, chatHistory: messages })
      },

      updateSession: (id, partial) => {
        set((s) => ({
          sessions: s.sessions.map(sess =>
            sess.id === id ? { ...sess, ...partial, updatedAt: new Date().toISOString() } : sess
          ),
        }))
      },

      deleteSession: (id) => {
        set((s) => {
          const remaining = s.sessions.filter(sess => sess.id !== id)
          const isActive  = s.activeSessionId === id
          return {
            sessions:        remaining,
            activeSessionId: isActive ? (remaining[0]?.id ?? null) : s.activeSessionId,
            chatHistory:     isActive ? [] : s.chatHistory,
          }
        })
      },

      clearHistory: () => {
        set((s) => ({
          chatHistory: [],
          sessions: s.sessions.map(sess =>
            sess.id === s.activeSessionId
              ? { ...sess, messageCount: 0, updatedAt: new Date().toISOString() }
              : sess
          ),
        }))
      },

      setSessionTitle: (id, title) => {
        set((s) => ({
          sessions: s.sessions.map(sess =>
            sess.id === id ? { ...sess, title, updatedAt: new Date().toISOString() } : sess
          ),
        }))
      },

      // ── Prayer ─────────────────────────────────────────────────────────────
      setPrayerTimes:      (p) => set({ prayerTimes: p }),
      setPrayerCity:       (c) => set({ prayerCity: c }),
      setPrayerCalcMethod: (m) => set({ prayerCalcMethod: m }),

      // ── Preferences ────────────────────────────────────────────────────────
      setQuranTranslator: (t) => set({ quranTranslator: t }),
      setSelectedReciter: (r) => set({ selectedReciter: r }),
      setActiveTopicPath: (p) => set({ activeTopicPath: p }),
    }),
    {
      name: 'annt-islamic-ai-state',
      partialize: (s) => ({
        topicCategory:   s.topicCategory,
        madhab:          s.madhab,
        citationMode:    s.citationMode,
        selectedModel:   s.selectedModel,
        activeSessionId: s.activeSessionId,
        sessions:        s.sessions.slice(0, 50),
        chatHistory:     s.chatHistory.slice(-50),
        prayerCity:      s.prayerCity,
        prayerCalcMethod:s.prayerCalcMethod,
        quranTranslator: s.quranTranslator,
        selectedReciter: s.selectedReciter,
        // Persist prayer times only if fresh (< 8 hours old)
        prayerTimes: (() => {
          const p = s.prayerTimes
          if (!p?.fetchedAt) return null
          const ageMs = Date.now() - new Date(p.fetchedAt).getTime()
          return ageMs < 8 * 3600 * 1000 ? p : null
        })(),
      }),
    }
  )
)
