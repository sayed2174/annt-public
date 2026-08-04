/**
 * 🕌 Reference Card — Quran Verse / Hadith / Scholar Display Card
 * Includes audio playback for Quran verses (alquran.cloud recitation API).
 */

import { ExternalLink, Copy, ChevronDown, ChevronRight, Play, Pause, Volume2 } from 'lucide-react'
import { useState, useRef } from 'react'
import type { IslamicReference, QuranReference, HadithReference, ScholarReference } from './islamicAIStore'
import { useIslamicAIStore } from './islamicAIStore'
import { RECITERS } from './islamicAIApi'
import { showToast } from '../../utils/toast'

// ── Quran Audio Player ─────────────────────────────────────────────────────────

function QuranAudioButton({ surah, ayah }: { surah: number; ayah: number }) {
  const { selectedReciter } = useIslamicAIStore()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)

  const QURAN_API_BASE = 'https://api.alquran.cloud/v1'

  const toggle = async () => {
    if (playing) {
      audioRef.current?.pause()
      setPlaying(false)
      return
    }
    setLoading(true)
    try {
      // Fetch the audio URL from alquran.cloud
      const res  = await fetch(`${QURAN_API_BASE}/ayah/${surah}:${ayah}/${selectedReciter}`)
      const data = await res.json()
      const url  = data?.data?.audio
      if (!url) { showToast('Audio not available for this verse', 'warning'); setLoading(false); return }

      if (!audioRef.current) audioRef.current = new Audio()
      audioRef.current.src = url
      audioRef.current.onended = () => setPlaying(false)
      audioRef.current.onerror = () => { setPlaying(false); setLoading(false) }
      await audioRef.current.play()
      setPlaying(true)
    } catch {
      showToast('Could not load audio', 'error')
    }
    setLoading(false)
  }

  return (
    <button
      onClick={toggle}
      title={playing ? 'Pause recitation' : `Play verse (${RECITERS.find(r => r.id === selectedReciter)?.name || selectedReciter})`}
      style={{
        background: playing ? 'var(--islamic-green-muted)' : 'none',
        border: 'none', cursor: 'pointer', padding: 2,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        borderRadius: 3, color: playing ? 'var(--islamic-green)' : 'var(--text-tertiary)',
        transition: 'color 0.1s, background 0.1s',
      }}
    >
      {loading ? <Volume2 size={11} style={{ opacity: 0.5 }} /> : playing ? <Pause size={11} /> : <Play size={11} />}
    </button>
  )
}

interface ReferenceCardProps {
  reference: IslamicReference
  compact?: boolean
}

export function ReferenceCard({ reference, compact = false }: ReferenceCardProps) {
  const [expanded, setExpanded] = useState(!compact)

  if (reference.type === 'quran') return <QuranCard ref_={reference} compact={compact} expanded={expanded} setExpanded={setExpanded} />
  if (reference.type === 'hadith') return <HadithCard ref_={reference} compact={compact} expanded={expanded} setExpanded={setExpanded} />
  return <ScholarCard ref_={reference} compact={compact} expanded={expanded} setExpanded={setExpanded} />
}

// ── Quran Card ───────────────────────────────────────────────────────────────

function QuranCard({ ref_, compact, expanded, setExpanded }: {
  ref_: QuranReference; compact: boolean; expanded: boolean; setExpanded: (v: boolean) => void
}) {
  const copyText = () => {
    navigator.clipboard.writeText(`${ref_.arabicText}\n\n"${ref_.translation}"\n— Quran ${ref_.surah}:${ref_.ayah} (${ref_.surahName})`)
    showToast('Verse copied!', 'success')
  }

  return (
    <div className="ref-card ref-card--quran">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="ref-card__type">📖 Quran • {ref_.surahName} ({ref_.surah}:{ref_.ayah})</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <QuranAudioButton surah={ref_.surah} ayah={ref_.ayah} />
          <button onClick={copyText} title="Copy verse" style={iconBtnStyle}>
            <Copy size={11} />
          </button>
          {compact && (
            <button onClick={() => setExpanded(!expanded)} style={iconBtnStyle}>
              {expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <>
          {ref_.arabicText && (
            <div className="ref-card__arabic">{ref_.arabicText}</div>
          )}
          {ref_.transliteration && (
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontStyle: 'italic', lineHeight: 1.6 }}>
              {ref_.transliteration}
            </div>
          )}
          <div className="ref-card__translation">"{ref_.translation}"</div>
        </>
      )}

      <div className="ref-card__source">
        <span className="ref-card__source-name">{ref_.surahNameArabic} — {ref_.surahName} {ref_.surah}:{ref_.ayah}</span>
        <a
          href={`https://quran.com/${ref_.surah}/${ref_.ayah}`}
          target="_blank"
          rel="noopener noreferrer"
          className="ref-card__link"
        >
          <ExternalLink size={10} /> quran.com
        </a>
      </div>
    </div>
  )
}

// ── Hadith Card ──────────────────────────────────────────────────────────────

function HadithCard({ ref_, compact, expanded, setExpanded }: {
  ref_: HadithReference; compact: boolean; expanded: boolean; setExpanded: (v: boolean) => void
}) {
  const gradeClass =
    ref_.grade === 'Sahih' ? 'ref-card__grade--sahih' :
    ref_.grade === 'Hasan' ? 'ref-card__grade--hasan' : 'ref-card__grade--daif'

  const copyText = () => {
    navigator.clipboard.writeText(`${ref_.englishText || ''}\n— ${ref_.collection} ${ref_.hadithNumber}`)
    showToast('Hadith copied!', 'success')
  }

  return (
    <div className="ref-card ref-card--hadith">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="ref-card__type">📚 Hadith • {ref_.collection}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button onClick={copyText} title="Copy hadith" style={iconBtnStyle}>
            <Copy size={11} />
          </button>
          {compact && (
            <button onClick={() => setExpanded(!expanded)} style={iconBtnStyle}>
              {expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
            </button>
          )}
        </div>
      </div>

      {ref_.grade && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={`ref-card__grade ${gradeClass}`}>{ref_.grade}</span>
          {ref_.narrator && (
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
              Narrated by {ref_.narrator}
            </span>
          )}
        </div>
      )}

      {expanded && (
        <>
          {ref_.arabicText && (
            <div className="ref-card__arabic">{ref_.arabicText}</div>
          )}
          {ref_.englishText && (
            <div className="ref-card__translation">"{ref_.englishText}"</div>
          )}
        </>
      )}

      <div className="ref-card__source">
        <span className="ref-card__source-name">{ref_.collection} #{ref_.hadithNumber}</span>
        {ref_.link && (
          <a href={ref_.link} target="_blank" rel="noopener noreferrer" className="ref-card__link">
            <ExternalLink size={10} /> sunnah.com
          </a>
        )}
      </div>
    </div>
  )
}

// ── Scholar Card ─────────────────────────────────────────────────────────────

function ScholarCard({ ref_, compact, expanded, setExpanded }: {
  ref_: ScholarReference; compact: boolean; expanded: boolean; setExpanded: (v: boolean) => void
}) {
  return (
    <div className="ref-card ref-card--scholar">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="ref-card__type">🎓 Scholar • {ref_.scholarName}</span>
        {compact && (
          <button onClick={() => setExpanded(!expanded)} style={iconBtnStyle}>
            {expanded ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
          </button>
        )}
      </div>

      {expanded && (
        <div className="ref-card__translation">"{ref_.quote}"</div>
      )}

      <div className="ref-card__source">
        <div>
          <span className="ref-card__source-name">{ref_.scholarName}</span>
          <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginLeft: 6 }}>
            {ref_.scholarEra}{ref_.madhab ? ` · ${ref_.madhab}` : ''}
          </span>
        </div>
        {ref_.link && (
          <a href={ref_.link} target="_blank" rel="noopener noreferrer" className="ref-card__link">
            <ExternalLink size={10} /> source
          </a>
        )}
      </div>
      {ref_.sourceBook && (
        <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
          Source: {ref_.sourceBook}
        </span>
      )}
    </div>
  )
}

// ── Shared ────────────────────────────────────────────────────────────────────

const iconBtnStyle: React.CSSProperties = {
  background: 'none', border: 'none', cursor: 'pointer',
  color: 'var(--text-tertiary)', padding: 2,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 3, transition: 'color 0.1s',
}
