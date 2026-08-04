/**
 * 📺 VideoPlayerModal Component
 * Video analysis player with interactive key takeaways, timestamp notes, and quiz generation.
 *
 * Fix: Tauri WebView2 does NOT reliably fire onLoad for cross-origin iframes.
 * Solution: Always show the iframe (no opacity trick), use a timer-based loading
 * state that auto-clears after 2s so the player is always visible.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { X, Sparkles, HelpCircle, CheckCircle2, RefreshCw, WifiOff, ExternalLink, Play } from 'lucide-react'
import { useYTRecommenderStore } from '../ytRecommenderStore'
import { resolveRealYouTubeVideoId } from '../../../services/serverlessYTRecommenderEngine'

// ── Build a robust YouTube nocookie embed URL ─────────────────────────────────
const buildEmbedUrl = (url: string, videoId: string, attempt: number): string => {
  let id = videoId

  // 1. Try to extract 11-char ID from the URL first
  if (url) {
    const m = url.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/)
    if (m && m[1] && !m[1].startsWith('vid_') && m[1].length === 11) {
      id = m[1]
    }
  }

  // 2. If videoId is also real (non-fake), use it
  if ((!id || id.startsWith('vid_') || id.length !== 11) && videoId && !videoId.startsWith('vid_') && videoId.length === 11) {
    id = videoId
  }

  // 3. Last fallback: known working video
  if (!id || id.startsWith('vid_') || id.length !== 11) {
    id = 'bMknfKXIFA8'
  }

  const params = new URLSearchParams({
    autoplay:        '1',
    rel:             '0',
    modestbranding:  '1',
    playsinline:     '1',
    enablejsapi:     '0',  // Disables JS API — reduces cross-origin probe errors
  })

  // Force fresh load on retry by busting cache
  if (attempt > 0) params.set('_t', String(Date.now()))

  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`
}

export const VideoPlayerModal: React.FC = () => {
  const {
    selectedVideo, selectedVideoKey, videoAnalysis, isAnalyzing,
    closeVideoAnalysis, generateQuiz, triggerVideoAnalysis
  } = useYTRecommenderStore()

  const [retryCount, setRetryCount]   = useState(0)
  const [isLoading, setIsLoading]     = useState(true)
  const [iframeKey, setIframeKey]     = useState(0)
  const [embedUrl, setEmbedUrl]       = useState('')
  const [hasError, setHasError]       = useState(false)
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const MAX_RETRIES = 3

  // Reset whenever a NEW video is opened (keyed by selectedVideoKey)
  useEffect(() => {
    if (!selectedVideo) return
    setIsLoading(true)
    setHasError(false)
    setRetryCount(0)

    const url = buildEmbedUrl(selectedVideo.url, selectedVideo.id, 0)
    setEmbedUrl(url)
    setIframeKey(k => k + 1)

    if (loadTimerRef.current) clearTimeout(loadTimerRef.current)
    loadTimerRef.current = setTimeout(() => setIsLoading(false), 2500)

    return () => {
      if (loadTimerRef.current) clearTimeout(loadTimerRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVideoKey])

  const handleIframeLoad = useCallback(() => {
    if (loadTimerRef.current) clearTimeout(loadTimerRef.current)
    setIsLoading(false)
    setHasError(false)
  }, [])

  const handleRetry = useCallback(() => {
    if (!selectedVideo) return
    const next = retryCount + 1
    setRetryCount(next)
    setHasError(false)
    setIsLoading(true)
    setEmbedUrl(buildEmbedUrl(selectedVideo.url, selectedVideo.id, next))
    setIframeKey(k => k + 1)

    if (loadTimerRef.current) clearTimeout(loadTimerRef.current)
    loadTimerRef.current = setTimeout(() => setIsLoading(false), 2500)
  }, [selectedVideo, retryCount])

  const handleOpenExternal = useCallback(() => {
    if (!selectedVideo) return
    const url = selectedVideo.url?.startsWith('http') ? selectedVideo.url : `https://www.youtube.com/watch?v=${selectedVideo.id}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }, [selectedVideo])

  if (!selectedVideo) return null

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(0,0,0,0.88)', backdropFilter: 'blur(10px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
      }}
      onClick={e => { if (e.target === e.currentTarget) closeVideoAnalysis() }}
    >
      <div style={{
        width: '100%', maxWidth: 960, maxHeight: '90vh',
        background: 'var(--bg-primary)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)', overflow: 'hidden',
        display: 'flex', flexDirection: 'column', boxShadow: 'var(--shadow-xl)'
      }}>

        {/* ─── Header ─── */}
        <div style={{
          padding: '12px 20px', background: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border)', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Play size={16} color="var(--accent)" />
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              AI Video Analyzer &amp; Player
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              onClick={handleOpenExternal}
              title="Open in browser"
              style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 4, borderRadius: 4 }}
            >
              <ExternalLink size={15} />
            </button>
            <button
              onClick={closeVideoAnalysis}
              style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 4, borderRadius: 4 }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ─── Scrollable Body ─── */}
        <div
          className="custom-scrollbar"
          style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 20 }}
        >

          {/* ─── Video Player ─── */}
          <div style={{
            width: '100%', aspectRatio: '16/9',
            borderRadius: 'var(--radius-md)', overflow: 'hidden',
            background: '#000', border: '1px solid var(--border)',
            position: 'relative', minHeight: 200
          }}>

            {/* Loading shimmer overlay — sits on TOP of iframe, removed after timer */}
            {isLoading && (
              <div style={{
                position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 12, background: 'linear-gradient(135deg, #0d1117 0%, #161b22 100%)'
              }}>
                <RefreshCw size={28} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Loading player...</span>
              </div>
            )}

            {/* Network error overlay — shown after max retries */}
            {hasError && retryCount >= MAX_RETRIES && (
              <div style={{
                position: 'absolute', inset: 0, zIndex: 3,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: 14, background: 'linear-gradient(135deg, #0d1117 0%, #161b22 100%)',
                borderRadius: 'var(--radius-md)'
              }}>
                <WifiOff size={32} color="#f87171" />
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>Player Unavailable</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4, maxWidth: 280 }}>
                    Could not load the YouTube embed. Try opening in browser.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => { setRetryCount(0); setHasError(false); handleRetry() }}
                    style={{
                      padding: '8px 16px', fontSize: 12, fontWeight: 600, borderRadius: 'var(--radius-sm)',
                      background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: 6
                    }}
                  >
                    <RefreshCw size={13} /> Retry
                  </button>
                  <button
                    onClick={handleOpenExternal}
                    style={{
                      padding: '8px 16px', fontSize: 12, fontWeight: 600, borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                      color: 'var(--text-primary)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: 6
                    }}
                  >
                    <ExternalLink size={13} /> Open in Browser
                  </button>
                </div>
              </div>
            )}

            {/* ── The Iframe ──
                CRITICAL: The iframe is ALWAYS rendered and ALWAYS opacity:1.
                Tauri WebView2 cross-origin iframes do NOT reliably fire onLoad.
                We use a 2.5s timer to hide the loading overlay instead.
                Do NOT use opacity:0 to hide the iframe — that's what caused the blank screen. */}
            {embedUrl && (
              <iframe
                key={`yt-embed-${iframeKey}`}
                src={embedUrl}
                title={selectedVideo.title}
                width="100%"
                height="100%"
                style={{ border: 'none', display: 'block', width: '100%', height: '100%' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen; compute-pressure"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                onLoad={handleIframeLoad}
                onError={() => {
                  if (retryCount < MAX_RETRIES) {
                    setTimeout(handleRetry, 1000)
                  } else {
                    setIsLoading(false)
                    setHasError(true)
                  }
                }}
              />
            )}
          </div>

          {/* ─── Video Title ─── */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', margin: 0, flex: 1 }}>
              {selectedVideo.title}
            </h2>
            <button
              onClick={handleOpenExternal}
              style={{
                flexShrink: 0, padding: '6px 12px', fontSize: 11, fontWeight: 600,
                borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)',
                border: '1px solid var(--border)', color: 'var(--text-secondary)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5
              }}
            >
              <ExternalLink size={11} /> YouTube
            </button>
          </div>

          {/* ─── AI Analysis ─── */}
          {isAnalyzing ? (
            <div style={{
              padding: 30, textAlign: 'center', color: 'var(--text-tertiary)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
              background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)'
            }}>
              <Sparkles size={24} style={{ animation: 'spin 1s linear infinite' }} color="var(--accent)" />
              <span style={{ fontSize: 12 }}>Analyzing transcript &amp; building timestamp highlights...</span>
            </div>
          ) : videoAnalysis ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Summary */}
              <div style={{ background: 'var(--bg-elevated)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    📝 Executive Summary
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: 'rgba(99,102,241,0.2)', color: '#818cf8' }}>
                    {videoAnalysis.difficulty} Level
                  </span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                  {videoAnalysis.summary}
                </p>
              </div>

              {/* Key Takeaways */}
              <div style={{ background: 'var(--bg-elevated)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#34d399', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 10 }}>
                  💡 Key Learning Takeaways
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {videoAnalysis.key_takeaways.map((t, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'var(--text-primary)' }}>
                      <CheckCircle2 size={14} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
                      <span>{t}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Timestamps */}
              <div style={{ background: 'var(--bg-elevated)', padding: 16, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#22d3ee', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 10 }}>
                  ⏱️ Section Timestamps &amp; Topics
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {videoAnalysis.timestamp_highlights.map((ts, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 8, background: 'var(--bg-secondary)', borderRadius: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', fontFamily: 'monospace', background: 'rgba(99,102,241,0.15)', padding: '2px 6px', borderRadius: 4 }}>
                        {Math.floor(ts.timestamp / 60)}:{(ts.timestamp % 60).toString().padStart(2, '0')}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{ts.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{ts.explanation}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Generate Quiz */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8 }}>
                <button
                  onClick={() => { closeVideoAnalysis(); generateQuiz(selectedVideo.title) }}
                  style={{
                    padding: '8px 16px', fontSize: 12, fontWeight: 600, borderRadius: 'var(--radius-sm)',
                    background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 8
                  }}
                >
                  <HelpCircle size={14} /> Generate AI Knowledge Quiz
                </button>
              </div>
            </div>
          ) : (
            <div style={{
              padding: 24, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border)', textAlign: 'center',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12
            }}>
              <Sparkles size={28} color="var(--accent)" />
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>AI Transcript &amp; Key Takeaways</div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  Click below to generate executive summary, key learning points, and timestamp markers using AI.
                </div>
              </div>
              <button
                onClick={() => triggerVideoAnalysis(selectedVideo)}
                style={{
                  padding: '9px 18px', fontSize: 12, fontWeight: 700, borderRadius: 'var(--radius-md)',
                  background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 7
                }}
              >
                <Sparkles size={14} /> Generate AI Summary &amp; Takeaways
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
