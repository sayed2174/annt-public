/**
 * 🕌 Islamic AI API Service — 100% Client-Side Serverless Engine
 * Fixes applied:
 *   - AbortController properly wired into LLM stream
 *   - Multi-turn chat context (last 6 turns sent to model)
 *   - Quran fetch queue (sequential, rate-limited, cached)
 *   - LangChain modules cached after first import
 */

import type {
  IslamicReference,
  QuranReference,
  HadithReference,
  TopicCategory,
  Madhab,
  ChatMessage,
} from './islamicAIStore'

// ── API base URLs ─────────────────────────────────────────────────────────────

const QURAN_API_BASE  = 'https://api.alquran.cloud/v1'
const PRAYER_API_BASE = 'https://api.aladhan.com/v1'

// ── Module-level cache to avoid repeated dynamic imports ─────────────────────

let _langchainModule: { getClientModel: (id: string) => any } | null = null
let _messagesModule: { HumanMessage: any; SystemMessage: any; AIMessage: any } | null = null

async function getLangchain() {
  if (!_langchainModule) {
    _langchainModule = await import('../../services/langchainWordAgent')
  }
  if (!_messagesModule) {
    _messagesModule = await import('@langchain/core/messages')
  }
  return { ..._langchainModule, ..._messagesModule }
}

// ── Quran verse in-memory cache ───────────────────────────────────────────────

const _quranCache = new Map<string, QuranReference>()

// Persistent session-storage cache
const QURAN_SESSION_KEY = 'annt-quran-verse-cache'
function hydrateQuranCache() {
  try {
    const raw = sessionStorage.getItem(QURAN_SESSION_KEY)
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, QuranReference>
      Object.entries(obj).forEach(([k, v]) => _quranCache.set(k, v))
    }
  } catch {}
}
function persistQuranCache() {
  try {
    const obj: Record<string, QuranReference> = {}
    _quranCache.forEach((v, k) => { obj[k] = v })
    sessionStorage.setItem(QURAN_SESSION_KEY, JSON.stringify(obj))
  } catch {}
}
hydrateQuranCache()

// ── Sequential Quran fetch queue (prevents API rate-limit 429s) ───────────────

let _fetchQueue: Promise<void> = Promise.resolve()
const _MIN_FETCH_GAP_MS = 250

function enqueueQuranFetch(
  surah: number,
  ayah: number,
  translator: string,
  onResult: (ref: QuranReference | null) => void
): void {
  _fetchQueue = _fetchQueue.then(async () => {
    const key = `${surah}:${ayah}:${translator}`
    if (_quranCache.has(key)) {
      onResult(_quranCache.get(key)!)
      return
    }
    await new Promise(r => setTimeout(r, _MIN_FETCH_GAP_MS))
    const ref = await _fetchQuranVerseRaw(surah, ayah, translator)
    if (ref) {
      _quranCache.set(key, ref)
      persistQuranCache()
      onResult(ref)
    } else {
      onResult(null)
    }
  })
}

async function _fetchQuranVerseRaw(
  surah: number,
  ayah: number,
  translator: string
): Promise<QuranReference | null> {
  try {
    const [arabicRes, transRes] = await Promise.all([
      fetch(`${QURAN_API_BASE}/ayah/${surah}:${ayah}`),
      fetch(`${QURAN_API_BASE}/ayah/${surah}:${ayah}/${translator}`),
    ])
    if (!arabicRes.ok || !transRes.ok) return null
    const [arabicData, transData] = await Promise.all([arabicRes.json(), transRes.json()])
    if (arabicData.code !== 200 || transData.code !== 200) return null
    const arabic = arabicData.data
    const trans  = transData.data
    return {
      type: 'quran',
      surah,
      ayah,
      surahName: arabic.surah.englishName,
      surahNameArabic: arabic.surah.name,
      arabicText: arabic.text,
      transliteration: '',
      translation: trans.text,
      translator: trans.edition?.englishName || translator,
    }
  } catch {
    return null
  }
}

// Public API — uses the cache path
export async function fetchQuranVerse(
  surah: number,
  ayah: number,
  translator = 'en.sahih'
): Promise<QuranReference | null> {
  const key = `${surah}:${ayah}:${translator}`
  if (_quranCache.has(key)) return _quranCache.get(key)!
  const ref = await _fetchQuranVerseRaw(surah, ayah, translator)
  if (ref) { _quranCache.set(key, ref); persistQuranCache() }
  return ref
}

export async function searchQuran(keyword: string, translator = 'en.sahih'): Promise<QuranReference[]> {
  try {
    const res = await fetch(`${QURAN_API_BASE}/search/${encodeURIComponent(keyword)}/all/${translator}`)
    const data = await res.json()
    if (data.code !== 200) return []
    return (data.data?.matches || []).slice(0, 5).map((m: any) => ({
      type: 'quran' as const,
      surah: m.surah?.number || 0,
      ayah: m.numberInSurah || 0,
      surahName: m.surah?.englishName || '',
      surahNameArabic: m.surah?.name || '',
      arabicText: '',
      transliteration: '',
      translation: m.text || '',
      translator,
    }))
  } catch {
    return []
  }
}

// ── Prayer Times API ──────────────────────────────────────────────────────────

export const PRAYER_CALC_METHODS: Record<string, { id: number; name: string }> = {
  MWL:    { id: 3, name: 'Muslim World League' },
  ISNA:   { id: 2, name: 'Islamic Society of North America' },
  Egypt:  { id: 5, name: 'Egyptian General Authority of Survey' },
  Makkah: { id: 4, name: 'Umm Al-Qura University, Makkah' },
  Karachi:{ id: 1, name: 'University of Islamic Sciences, Karachi' },
  Tehran: { id: 7, name: 'Institute of Geophysics, University of Tehran' },
  Jafari: { id: 0, name: 'Shia Ithna-Ashari, Leva Institute' },
}

type PrayerAPIResponse = {
  timings: Record<string, string>
  date: { readable: string; hijri: { date: string; month: { en: string }; year: string } }
} | null

export async function fetchPrayerTimesByCity(
  city: string,
  country = '',
  method  = 'MWL'
): Promise<PrayerAPIResponse> {
  try {
    const methodId = PRAYER_CALC_METHODS[method]?.id ?? 3
    const q = country
      ? `${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`
      : encodeURIComponent(city)
    const res  = await fetch(`${PRAYER_API_BASE}/timingsByCity?city=${q}&method=${methodId}`)
    const data = await res.json()
    return data.code === 200 ? data.data : null
  } catch { return null }
}

export async function fetchPrayerTimesByCoords(
  lat: number,
  lng: number,
  method = 'MWL'
): Promise<PrayerAPIResponse> {
  try {
    const methodId = PRAYER_CALC_METHODS[method]?.id ?? 3
    const res  = await fetch(`${PRAYER_API_BASE}/timings?latitude=${lat}&longitude=${lng}&method=${methodId}`)
    const data = await res.json()
    return data.code === 200 ? data.data : null
  } catch { return null }
}

// Qibla bearing from Aladhan API
export async function fetchQiblaDirection(lat: number, lng: number): Promise<number | null> {
  try {
    const res  = await fetch(`${PRAYER_API_BASE}/qibla/${lat}/${lng}`)
    const data = await res.json()
    if (data.code === 200 && typeof data.data?.direction === 'number') {
      return Math.round(data.data.direction * 10) / 10
    }
    return null
  } catch { return null }
}

// ── Constants ─────────────────────────────────────────────────────────────────

export const QURAN_TRANSLATORS = [
  { id: 'en.sahih',    name: 'Sahih International' },
  { id: 'en.yusufali', name: 'Yusuf Ali' },
  { id: 'en.pickthall',name: 'Pickthall' },
  { id: 'en.asad',     name: 'Muhammad Asad' },
  { id: 'en.maududi',  name: 'Maududi (Tafhim)' },
]

export const HADITH_COLLECTIONS = [
  { id: 'bukhari',  name: 'Sahih al-Bukhari' },
  { id: 'muslim',   name: 'Sahih Muslim' },
  { id: 'abudawud', name: 'Sunan Abu Dawud' },
  { id: 'tirmidhi', name: 'Jami al-Tirmidhi' },
  { id: 'nasai',    name: "Sunan an-Nasa'i" },
  { id: 'ibnmajah', name: 'Sunan Ibn Majah' },
]

// ── Quran audio URL ───────────────────────────────────────────────────────────

export const RECITERS = [
  { id: 'ar.alafasy',    name: 'Mishary Al-Afasy' },
  { id: 'ar.husary',     name: 'Mahmoud Khalil Al-Husary' },
  { id: 'ar.minshawi',   name: 'Mohamed Siddiq El-Minshawi' },
  { id: 'ar.abdulbasit', name: 'Abdul Basit Abdul Samad' },
]

export function getQuranAudioUrl(surah: number, ayah: number, reciterId = 'ar.alafasy'): string {
  return `${QURAN_API_BASE}/ayah/${surah}:${ayah}/${reciterId}`
}

// ── System Prompt Builder ─────────────────────────────────────────────────────

function buildSystemPrompt(category: TopicCategory, madhab: Madhab): string {
  const madhabStr = madhab === 'all'
    ? "across all four major Sunni madhabs (Hanafi, Maliki, Shafi'i, Hanbali)"
    : `according to the ${madhab.charAt(0).toUpperCase() + madhab.slice(1)} madhab`

  const categoryContext: Record<TopicCategory, string> = {
    general: 'general Islamic knowledge',
    aqeedah: 'Islamic creed and theology (Aqeedah)',
    fiqh:    `Islamic jurisprudence (Fiqh) ${madhabStr}`,
    seerah:  'the life of Prophet Muhammad ﷺ (Seerah)',
    tafseer: 'Quranic exegesis (Tafseer)',
    hadith:  'Prophetic traditions (Hadith)',
    ethics:  'Islamic ethics and character (Akhlaq)',
    dua:     "supplication and remembrance of Allah (Du'a and Dhikr)",
    history: 'Islamic history and civilization',
  }

  return `You are an authentic Islamic knowledge assistant specializing in ${categoryContext[category]}.

RULES YOU MUST FOLLOW:
1. Every factual claim MUST be supported by a specific Quran verse (cite as [Quran Surah:Ayah]) or an authenticated Hadith (cite as [Hadith: Collection, Number]).
2. NEVER speculate or fabricate Islamic rulings. If you are unsure, clearly say so.
3. Clearly distinguish between: (a) Quran verses, (b) Sahih Hadith, (c) scholarly opinion.
4. For Fiqh questions, note if rulings differ between schools and specify which madhab holds each view.
5. Always show respect and use ﷺ after mentioning the Prophet Muhammad.
6. Provide answers in clear, accessible English while preserving key Arabic terms with their meanings.
7. Structure your answer clearly with an opening summary, then detailed explanation with citations.
8. End with a brief reminder/conclusion.

When you cite a Quran verse, format it exactly as: [Quran SURAH_NUMBER:AYAH_NUMBER]
When you cite a Hadith, format it exactly as: [Hadith: COLLECTION_NAME, NUMBER]

Your goal is authentic, beneficial, and well-referenced Islamic knowledge.`
}

// ── Citation parser ───────────────────────────────────────────────────────────

function parseCitations(text: string): {
  quranRefs: Array<{ surah: number; ayah: number }>
  hadithRefs: Array<{ collection: string; number: number }>
} {
  const quranRefs: Array<{ surah: number; ayah: number }> = []
  const hadithRefs: Array<{ collection: string; number: number }> = []

  const qPat = /\[Quran\s+(\d+):(\d+)\]/g
  const hPat = /\[Hadith:\s*([^,\]]+),\s*(\d+)\]/g
  let m: RegExpExecArray | null

  while ((m = qPat.exec(text)) !== null)
    quranRefs.push({ surah: parseInt(m[1]), ayah: parseInt(m[2]) })
  while ((m = hPat.exec(text)) !== null)
    hadithRefs.push({ collection: m[1].trim(), number: parseInt(m[2]) })

  return { quranRefs, hadithRefs }
}

// ── LLM Stream Interface ──────────────────────────────────────────────────────

export interface IslamicAIStreamCallbacks {
  onToken:     (token: string) => void
  onReference: (ref: IslamicReference) => void
  onDone:      () => void
  onError:     (err: string) => void
}

/**
 * Stream an authenticated Islamic AI answer.
 *
 * @param query        Current user question
 * @param history      Previous ChatMessages for multi-turn context (last 6 turns used)
 * @param category     Topic category (affects system prompt)
 * @param madhab       Madhab filter
 * @param modelId      LLM model identifier
 * @param translator   Quran translation edition
 * @param callbacks    Stream event callbacks
 * @param abortSignal  AbortController signal — stops the stream immediately on abort
 */
export async function streamIslamicAnswer(
  query:       string,
  history:     ChatMessage[],
  category:    TopicCategory,
  madhab:      Madhab,
  modelId:     string,
  translator:  string,
  callbacks:   IslamicAIStreamCallbacks,
  abortSignal: AbortSignal
): Promise<void> {
  try {
    const { getClientModel, HumanMessage, SystemMessage, AIMessage } = await getLangchain()

    const model = getClientModel(modelId)
    if (!model) {
      callbacks.onError('No AI model configured. Please add an API key in Settings → Models.')
      return
    }

    const systemPrompt = buildSystemPrompt(category, madhab)

    // ── Multi-turn context: last 6 turns (12 messages) ──────────────────────
    const contextMessages = history.slice(-12)
    const messageArray: any[] = [new SystemMessage(systemPrompt)]

    for (const msg of contextMessages) {
      if (msg.role === 'user')      messageArray.push(new HumanMessage(msg.content))
      else if (msg.role === 'assistant') messageArray.push(new AIMessage(msg.content))
    }
    messageArray.push(new HumanMessage(query))

    // ── Stream with abort support ─────────────────────────────────────────────
    const stream = await model.stream(messageArray, { signal: abortSignal })

    let fullContent = ''
    const resolvedRefs = new Set<string>()

    for await (const chunk of stream) {
      // Check abort on every chunk
      if (abortSignal.aborted) break

      const token = typeof chunk.content === 'string' ? chunk.content : ''
      fullContent += token
      callbacks.onToken(token)

      // Parse accumulated content for new citations
      const { quranRefs, hadithRefs } = parseCitations(fullContent)

      // Enqueue Quran verse lookups (sequential queue, cached)
      for (const r of quranRefs) {
        const key = `quran-${r.surah}-${r.ayah}`
        if (!resolvedRefs.has(key)) {
          resolvedRefs.add(key)
          enqueueQuranFetch(r.surah, r.ayah, translator, (ref) => {
            if (ref && !abortSignal.aborted) callbacks.onReference(ref)
          })
        }
      }

      // Build Hadith reference cards
      for (const h of hadithRefs) {
        const key = `hadith-${h.collection}-${h.number}`
        if (!resolvedRefs.has(key)) {
          resolvedRefs.add(key)
          const collObj = HADITH_COLLECTIONS.find(
            c => c.id.toLowerCase() === h.collection.toLowerCase()
              || c.name.toLowerCase().includes(h.collection.toLowerCase())
          )
          const hadithRef: HadithReference = {
            type:         'hadith',
            collection:   collObj?.name || h.collection,
            hadithNumber: h.number,
            arabicText:   '',
            englishText:  '',
            grade:        'Sahih',
            narrator:     '',
            source:       collObj?.name || h.collection,
            link:         `https://sunnah.com/${(collObj?.id || h.collection).toLowerCase()}:${h.number}`,
          }
          if (!abortSignal.aborted) callbacks.onReference(hadithRef)
        }
      }
    }

    if (!abortSignal.aborted) callbacks.onDone()
  } catch (err: any) {
    if (abortSignal.aborted) return // Clean abort — not an error
    callbacks.onError(err?.message || 'Failed to get Islamic AI response')
  }
}

// ── Predefined Topic Starters ─────────────────────────────────────────────────

export const TOPIC_STARTERS: Record<TopicCategory, string[]> = {
  general: [
    'What are the five pillars of Islam?',
    'How does Islam define the purpose of life?',
    'What is the meaning of Tawakkul (reliance on Allah)?',
  ],
  aqeedah: [
    'Explain the concept of Tawhid (Oneness of Allah)',
    'What are the six pillars of Iman (faith)?',
    'What is the difference between Shirk and Kufr?',
  ],
  fiqh: [
    'What are the conditions for a valid Salah?',
    'What makes a transaction halal or haram?',
    'What are the rulings on zakat and nisab?',
  ],
  seerah: [
    'Describe the early life of Prophet Muhammad ﷺ',
    'What were the key events of the Hijra?',
    'How did the Prophet ﷺ treat non-Muslims in Madinah?',
  ],
  tafseer: [
    'Explain the Tafseer of Ayat al-Kursi (2:255)',
    'What is the meaning of Surah Al-Fatiha?',
    'What does Surah Al-Ikhlas (112) teach about Tawhid?',
  ],
  hadith: [
    'What are the most important hadiths about intentions (niyyah)?',
    'What hadiths deal with kindness to parents?',
    'What are the hadiths about seeking knowledge?',
  ],
  ethics: [
    'What does Islam say about honesty and truthfulness?',
    'How does Islam guide us in dealing with anger?',
    'What are the Islamic principles of justice?',
  ],
  dua: [
    'What are the morning and evening adhkar from the Sunnah?',
    'What are the best duas for seeking forgiveness?',
    'What dua should be recited in times of difficulty?',
  ],
  history: [
    'What were the major achievements of the Islamic Golden Age?',
    'How did Islam spread throughout the world?',
    'Who were the Khulafa al-Rashidun (Rightly-Guided Caliphs)?',
  ],
}
