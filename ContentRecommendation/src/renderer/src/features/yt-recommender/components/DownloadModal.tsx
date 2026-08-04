/**
 * 📥 DownloadModal – Rich Format Selector & Download Queue
 * Ported & enhanced from yt-recommander-5/FormatSelectorModal
 *
 * Features:
 *  • Preset options: 1080p / 720p / 480p / 360p MP4, MP3 / M4A / WAV audio, WebM video-only
 *  • Custom format tab: fetches real yt-dlp stream descriptors via Electron IPC
 *  • Multi-select: pick exactly 1 video-only + 1 audio-only → auto-merges with ffmpeg
 *  • Live progress badge per queued task
 *  • Full dark-glass premium styling (no Tailwind)
 */

import React, { useState, useEffect, useCallback } from 'react'
import {
  X,
  Download,
  Video,
  Music,
  Film,
  CheckCircle,
  Loader2,
  AlertTriangle,
  Sparkles,
  Merge,
  ChevronRight,
  Clock,
  HardDrive
} from 'lucide-react'
import { useYTRecommenderStore } from '../ytRecommenderStore'
import { VideoRecommendation } from '../../../services/serverlessYTRecommenderEngine'
import { showToast } from '../../../utils/toast'

// ─── Types ────────────────────────────────────────────────────────────────────

interface FormatOption {
  id: string
  label: string
  extension: string
  resolution: string
  fileSize?: string
  type: 'video' | 'audio' | 'video-only'
  formatId?: string
  fps?: number
  note?: string
  bitrate?: string
}

// ─── Static Presets ───────────────────────────────────────────────────────────

const PRESETS: FormatOption[] = [
  // Video (Audio + Video merged)
  { id: 'p_video_1080p', label: 'MP4 1080p Full HD', extension: 'mp4', resolution: '1080p', type: 'video', note: 'Best Quality' },
  { id: 'p_video_720p',  label: 'MP4 720p HD',       extension: 'mp4', resolution: '720p',  type: 'video', note: 'Recommended' },
  { id: 'p_video_480p',  label: 'MP4 480p SD',        extension: 'mp4', resolution: '480p',  type: 'video' },
  { id: 'p_video_360p',  label: 'MP4 360p Low',       extension: 'mp4', resolution: '360p',  type: 'video' },
  // Audio only
  { id: 'p_audio_mp3',   label: 'MP3 High Quality',   extension: 'mp3', resolution: 'audio', type: 'audio', note: '320 kbps' },
  { id: 'p_audio_m4a',   label: 'M4A AAC Audio',      extension: 'm4a', resolution: 'audio', type: 'audio', note: '128 kbps' },
  { id: 'p_audio_wav',   label: 'WAV Lossless Audio', extension: 'wav', resolution: 'audio', type: 'audio', note: 'Lossless' },
  // Video only (muted)
  { id: 'p_vo_1080p',    label: 'WebM 1080p (Muted)', extension: 'webm', resolution: '1080p', type: 'video-only', note: 'No Audio' },
  { id: 'p_vo_720p',     label: 'WebM 720p  (Muted)', extension: 'webm', resolution: '720p',  type: 'video-only', note: 'No Audio' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildFormatString(preset: FormatOption): string {
  if (preset.type === 'audio') {
    if (preset.id === 'p_audio_mp3') return 'bestaudio[ext=mp3]/bestaudio'
    if (preset.id === 'p_audio_m4a') return '140/bestaudio'
    return 'bestaudio'
  }
  if (preset.type === 'video-only') {
    const h = preset.resolution.replace('p', '')
    return `bestvideo[height<=${h}]`
  }
  // Full video
  const h = preset.resolution.replace('p', '')
  return `bestvideo[height<=${h}]+bestaudio/best[ext=mp4]/best`
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = {
  overlay: {
    position: 'fixed' as const,
    inset: 0,
    zIndex: 9999,
    background: 'rgba(0,0,0,0.82)',
    backdropFilter: 'blur(10px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  panel: {
    width: '100%',
    maxWidth: 640,
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column' as const,
    background: 'linear-gradient(145deg, #0d0d1a 0%, #0a0a16 100%)',
    border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0 32px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(99,102,241,0.08)',
  },
  header: {
    padding: '16px 20px',
    background: 'rgba(255,255,255,0.02)',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexShrink: 0,
  },
  thumb: {
    width: 56,
    height: 40,
    borderRadius: 6,
    objectFit: 'cover' as const,
    border: '1px solid rgba(255,255,255,0.08)',
  },
  tabRow: {
    display: 'flex',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    background: 'rgba(0,0,0,0.2)',
    flexShrink: 0,
  },
  body: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '20px',
    scrollbarWidth: 'thin' as const,
    scrollbarColor: 'rgba(99,102,241,0.4) transparent',
  },
  footer: {
    padding: '14px 20px',
    background: 'rgba(0,0,0,0.25)',
    borderTop: '1px solid rgba(255,255,255,0.06)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexShrink: 0,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.12em',
    textTransform: 'uppercase' as const,
    color: 'rgba(255,255,255,0.35)',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  formatGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
    gap: 8,
    marginBottom: 20,
  },
  formatCard: (selected: boolean, type: 'video' | 'audio' | 'video-only') => {
    const colors = {
      video: { bg: 'rgba(99,102,241,0.12)', border: 'rgba(99,102,241,0.4)', icon: 'rgba(99,102,241,0.25)' },
      audio: { bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.4)', icon: 'rgba(16,185,129,0.25)' },
      'video-only': { bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.35)', icon: 'rgba(239,68,68,0.2)' },
    }
    const c = colors[type]
    return {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      padding: '10px 12px',
      borderRadius: 10,
      border: selected ? `1px solid ${c.border}` : '1px solid rgba(255,255,255,0.06)',
      background: selected ? c.bg : 'rgba(255,255,255,0.015)',
      cursor: 'pointer' as const,
      transition: 'all 0.15s ease',
    }
  },
  iconBox: (selected: boolean, type: 'video' | 'audio' | 'video-only') => {
    const bg = selected
      ? type === 'video' ? 'rgba(99,102,241,0.25)'
        : type === 'audio' ? 'rgba(16,185,129,0.25)'
        : 'rgba(239,68,68,0.22)'
      : 'rgba(255,255,255,0.05)'
    return { padding: 7, borderRadius: 7, background: bg, display: 'flex', alignItems: 'center' }
  },
  checkbox: (selected: boolean, type: 'video' | 'audio' | 'video-only') => {
    const bg = selected
      ? type === 'video' ? '#6366f1'
        : type === 'audio' ? '#10b981'
        : '#ef4444'
      : 'transparent'
    const border = selected ? bg : 'rgba(255,255,255,0.2)'
    return {
      width: 18,
      height: 18,
      borderRadius: 5,
      border: `1.5px solid ${border}`,
      background: bg,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      transition: 'all 0.15s',
    }
  },
  mergeHint: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 14px',
    borderRadius: 8,
    background: 'rgba(99,102,241,0.08)',
    border: '1px solid rgba(99,102,241,0.2)',
    fontSize: 11,
    color: '#a5b4fc',
    marginBottom: 16,
  },
}

// ─── Component ────────────────────────────────────────────────────────────────

export const DownloadModal: React.FC = () => {
  const {
    downloadModalOpen,
    pendingDownloadVideo,
    closeDownloadModal,
    addDownloadTask,
  } = useYTRecommenderStore()

  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // Custom formats from yt-dlp
  const [isFetching, setIsFetching] = useState(false)
  const [customFormats, setCustomFormats] = useState<FormatOption[]>([])
  const [fetchError, setFetchError] = useState<string | null>(null)

  const video = pendingDownloadVideo

  // Reset on new video
  useEffect(() => {
    setSelectedIds([])
    setCustomFormats([])
    setFetchError(null)
    setActiveTab('presets')
    setIsFetching(false)
  }, [video?.id])

  // ── Fetch custom yt-dlp formats via Electron IPC ──────────────────────────
  const isTauri = typeof (window as any).__TAURI_INTERNALS__ !== 'undefined'

  const fetchCustomFormats = useCallback(async () => {
    if (!video) return
    setIsFetching(true)
    setFetchError(null)
    try {
      const eApi = (window as any).electronAPI

      if (eApi?.ytdlp?.getFormats) {
        const raw = await eApi.ytdlp.getFormats(video.id)
        const formats: FormatOption[] = raw.map((f: any) => {
          let type: FormatOption['type'] = 'video'
          if (f.hasVideo && !f.hasAudio) type = 'video-only'
          else if (!f.hasVideo && f.hasAudio) type = 'audio'
          return {
            id: `c_${f.formatId}`,
            label: `${(f.extension || '').toUpperCase()} ${f.resolution || ''} ${f.note || ''}`.trim(),
            extension: f.extension || '',
            resolution: f.resolution || (type === 'audio' ? 'audio' : 'video'),
            fileSize: f.fileSize || undefined,
            type,
            formatId: f.formatId,
            fps: f.fps || undefined,
            note: f.note || undefined,
          }
        })
        setCustomFormats(formats)
      } else {
        throw new Error(
          isTauri
            ? 'yt-dlp sidecar not found. Make sure the binary is in src-tauri/binaries/ and rebuild.'
            : 'Live format fetching requires the desktop app. Use Preset Options instead.'
        )
      }
    } catch (e: any) {
      setFetchError(e.message || 'Failed to fetch formats via yt-dlp')
    } finally {
      setIsFetching(false)
    }
  }, [video, isTauri])

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const currentOptions = activeTab === 'presets' ? PRESETS : customFormats
  const videos     = currentOptions.filter(f => f.type === 'video')
  const audios     = currentOptions.filter(f => f.type === 'audio')
  const videoOnly  = currentOptions.filter(f => f.type === 'video-only')

  // Detect auto-merge scenario
  const selectedItems = currentOptions.filter(f => selectedIds.includes(f.id))
  const hasVideoOnly  = selectedItems.some(f => f.type === 'video-only')
  const hasAudioOnly  = selectedItems.some(f => f.type === 'audio')
  const willMerge     = selectedItems.length === 2 && hasVideoOnly && hasAudioOnly

  const handleDownload = () => {
    if (!video) return
    if (selectedIds.length === 0) {
      showToast('Select at least one format', 'error')
      return
    }

    if (willMerge) {
      const vItem = selectedItems.find(f => f.type === 'video-only')!
      const aItem = selectedItems.find(f => f.type === 'audio')!
      const h = vItem.resolution.replace('p', '')
      const vCode = activeTab === 'presets'
        ? `bestvideo[height<=${h}]`
        : (vItem.formatId || `bestvideo[height<=${h}]`)
      const aCode = activeTab === 'presets'
        ? (aItem.id === 'p_audio_mp3' ? 'bestaudio[ext=mp3]/bestaudio' : aItem.id === 'p_audio_m4a' ? '140/bestaudio' : 'bestaudio')
        : (aItem.formatId || 'bestaudio')

      const mergedFormatId = `${vCode}+${aCode}`
      addDownloadTask(video, 'mp4', vItem.resolution, mergedFormatId, true)
      showToast(`🔀 Merging Video + Audio → MP4 ${vItem.resolution}`, 'success')
    } else {
      for (const item of selectedItems) {
        let fmt: 'mp4' | 'mp3' | 'm4a' | 'wav' | 'webm' = 'mp4'
        if (['mp3', 'm4a', 'wav'].includes(item.extension)) {
          fmt = item.extension as 'mp3' | 'm4a' | 'wav'
        } else if (item.extension === 'webm') {
          fmt = 'webm'
        }
        const fmtId = activeTab === 'custom' ? item.formatId : buildFormatString(item)
        addDownloadTask(video, fmt as any, item.resolution, fmtId, false)
        showToast(`⬇ Queued: ${item.label}`, 'success')
      }
    }

    closeDownloadModal()
  }

  if (!downloadModalOpen || !video) return null

  const iconColor = (type: FormatOption['type']) =>
    type === 'video' ? '#818cf8' : type === 'audio' ? '#34d399' : '#f87171'

  const FormatIcon = ({ type }: { type: FormatOption['type'] }) =>
    type === 'video' ? <Video size={15} color={iconColor(type)} /> :
    type === 'audio' ? <Music size={15} color={iconColor(type)} /> :
                       <Film size={15} color={iconColor(type)} />

  const renderSection = (title: string, icon: React.ReactNode, list: FormatOption[]) => {
    if (list.length === 0) return null
    return (
      <div style={{ marginBottom: 20 }}>
        <div style={S.sectionTitle}>
          {icon}
          {title}
        </div>
        <div style={S.formatGrid}>
          {list.map(f => {
            const sel = selectedIds.includes(f.id)
            return (
              <div key={f.id} style={S.formatCard(sel, f.type)} onClick={() => toggleSelect(f.id)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  <div style={S.iconBox(sel, f.type)}>
                    <FormatIcon type={f.type} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {f.label}
                    </div>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {f.extension}
                      {f.resolution && f.resolution !== 'audio' && ` • ${f.resolution}`}
                      {f.fps ? ` • ${f.fps}fps` : ''}
                      {f.note ? ` • ${f.note}` : ''}
                      {f.fileSize ? ` • ${f.fileSize}` : ''}
                    </div>
                  </div>
                </div>
                <div style={S.checkbox(sel, f.type)}>
                  {sel && <CheckCircle size={11} color="#fff" />}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div style={S.overlay} onClick={(e) => e.target === e.currentTarget && closeDownloadModal()}>
      <div style={S.panel}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={S.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
            <img src={video.thumbnail} alt="" style={S.thumb} onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {video.title}
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
                {video.creator} · Choose format to download
              </div>
            </div>
          </div>
          <button
            onClick={closeDownloadModal}
            style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', padding: 6, borderRadius: 6, lineHeight: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Tab Row ─────────────────────────────────────────────────────── */}
        <div style={S.tabRow}>
          {(['presets', 'custom'] as const).map(tab => {
            const active = activeTab === tab
            return (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab)
                  if (tab === 'custom' && customFormats.length === 0 && !isFetching) {
                    fetchCustomFormats()
                  }
                }}
                style={{
                  flex: 1,
                  padding: '11px 0',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  background: 'none',
                  border: 'none',
                  borderBottom: active ? '2px solid #6366f1' : '2px solid transparent',
                  color: active ? '#a5b4fc' : 'rgba(255,255,255,0.3)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  transition: 'all 0.15s',
                }}
              >
                {tab === 'custom' && <Sparkles size={12} color={active ? '#818cf8' : 'rgba(255,255,255,0.3)'} />}
                {tab === 'presets' ? 'Preset Options' : 'Live Stream Formats'}
              </button>
            )
          })}
        </div>

        {/* ── Body ─────────────────────────────────────────────────────────── */}
        <div style={S.body} className="custom-scrollbar">
          
          {/* Auto-merge hint */}
          {willMerge && (
            <div style={S.mergeHint}>
              <Merge size={14} color="#818cf8" />
              <span>
                <strong>Auto-Merge selected:</strong> Video-only + Audio-only will be merged to MP4 via ffmpeg.
              </span>
            </div>
          )}

          {/* Merge tip */}
          {!willMerge && activeTab === 'presets' && (
            <div style={{ ...S.mergeHint, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.3)', marginBottom: 16 }}>
              <ChevronRight size={12} />
              <span>Tip: select one <strong style={{ color: '#f87171' }}>Video-Only</strong> + one <strong style={{ color: '#34d399' }}>Audio-Only</strong> stream to auto-merge with ffmpeg.</span>
            </div>
          )}

          {/* ── Custom tab states ── */}
          {activeTab === 'custom' && (
            <>
              {isFetching && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 0', gap: 14 }}>
                  <Loader2 size={28} color="#6366f1" style={{ animation: 'spin 1s linear infinite' }} />
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#cbd5e1' }}>Querying yt-dlp stream descriptors...</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>Connecting to YouTube and extracting all format templates</div>
                </div>
              )}

              {!isFetching && fetchError && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 20px', gap: 12, textAlign: 'center' }}>
                  <div style={{ padding: 12, borderRadius: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <AlertTriangle size={22} color="#f87171" />
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#fca5a5' }}>{fetchError}</div>
                  <button
                    onClick={fetchCustomFormats}
                    style={{ padding: '7px 16px', fontSize: 11, fontWeight: 600, background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', borderRadius: 7, cursor: 'pointer' }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {!isFetching && !fetchError && customFormats.length === 0 && (
                <div style={{ textAlign: 'center', padding: '48px 0' }}>
                  <button
                    onClick={fetchCustomFormats}
                    style={{ padding: '9px 20px', fontSize: 12, fontWeight: 700, background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', borderRadius: 8, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 7 }}
                  >
                    <Sparkles size={13} /> Fetch Stream Formats via yt-dlp
                  </button>
                </div>
              )}
            </>
          )}

          {/* ── Format Sections ── */}
          {(activeTab === 'presets' || (!isFetching && !fetchError && customFormats.length > 0)) && (
            <>
              {renderSection('Video Streams (Audio + Video)', <Video size={12} color="#818cf8" />, videos)}
              {renderSection('Audio Only Streams', <Music size={12} color="#34d399" />, audios)}
              {renderSection('Video Only Streams (Muted)', <Film size={12} color="#f87171" />, videoOnly)}
            </>
          )}
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <div style={S.footer}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {selectedIds.length > 0 ? (
              <>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1' }} />
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>
                  {willMerge
                    ? '2 streams selected → will merge'
                    : `${selectedIds.length} format${selectedIds.length > 1 ? 's' : ''} selected`}
                </span>
              </>
            ) : (
              <>
                <HardDrive size={12} color="rgba(255,255,255,0.25)" />
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>Select one or more formats</span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={closeDownloadModal}
              style={{ padding: '8px 16px', fontSize: 12, fontWeight: 600, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', borderRadius: 8, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              onClick={handleDownload}
              disabled={selectedIds.length === 0}
              style={{
                padding: '8px 18px',
                fontSize: 12,
                fontWeight: 700,
                background: selectedIds.length > 0 ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(99,102,241,0.15)',
                border: 'none',
                color: selectedIds.length > 0 ? '#fff' : 'rgba(255,255,255,0.2)',
                borderRadius: 8,
                cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                boxShadow: selectedIds.length > 0 ? '0 4px 20px rgba(99,102,241,0.35)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {willMerge ? <Merge size={14} /> : <Download size={14} />}
              {willMerge ? 'Merge & Download' : 'Download Selected'}
            </button>
          </div>
        </div>
      </div>

      {/* Spin keyframe (injected inline) */}
      <style>{`
        @keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
      `}</style>
    </div>
  )
}
