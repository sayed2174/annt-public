/**
 * 🎬 Content Recommendation AI Universal Video Player Studio
 * Plays YouTube recommendations AND local video files (.mp4, .webm, .mkv, .mov, .avi)
 * Includes custom player controls, playback speed selector (0.5x–2x), timestamp jump, and AI transcript analysis.
 */

import React, { useState, useRef, useEffect } from 'react'
import {
  Play, Pause, Volume2, VolumeX, Maximize, RotateCcw,
  Sparkles, CheckCircle2, BookOpen, Clock, HelpCircle, Film,
  FileVideo, List, FastForward, Sliders, Cpu
} from 'lucide-react'
import {
  serverlessYTRecommenderEngine,
  VideoRecommendation,
  VideoAnalysis
} from '../../../services/serverlessYTRecommenderEngine'
import { useYTRecommenderStore } from '../ytRecommenderStore'
import { ModelSelector } from '../../../components/common/ModelSelector'
import { useAIStore } from '../../../stores/aiStore'

interface Props {
  filePath?: string
  video?: VideoRecommendation | null
}

export const ANNTVideoPlayerStudio: React.FC<Props> = ({ filePath, video: propVideo }) => {
  const { selectedVideo, videoAnalysis: storeAnalysis, generateQuiz } = useYTRecommenderStore()
  const { model: activeModel } = useAIStore()

  const video = propVideo || selectedVideo
  const isLocal = Boolean(filePath || video?.localFilePath || video?.platform === 'local')

  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Player State
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Analysis State
  const [analysis, setAnalysis] = useState<VideoAnalysis | null>(storeAnalysis)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Resolve file URL for local video playback
  const getLocalFileSrc = (pathStr: string) => {
    if (!pathStr) return ''
    if (pathStr.startsWith('http://') || pathStr.startsWith('https://') || pathStr.startsWith('file://')) {
      return pathStr
    }
    // Convert Windows backslashes to forward slashes for file:// URL
    const normalized = pathStr.replace(/\\/g, '/')
    return `file:///${normalized}`
  }

  const getEmbedYoutubeUrl = (url?: string, videoId?: string) => {
    const target = `${url || ''} ${videoId || ''}`
    const match = target.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/)
    const id = match && match[1] && !match[1].includes('_') ? match[1] : (videoId && videoId.length === 11 && !videoId.includes('_') ? videoId : 'bMknfKXIFA8')
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`
  }

  // Manual Trigger for AI Analysis
  const handleGenerateSummary = async () => {
    setIsAnalyzing(true)
    let data: VideoAnalysis | null = null
    if (filePath) {
      data = await serverlessYTRecommenderEngine.analyzeLocalVideoFile(filePath)
    } else if (video) {
      data = await serverlessYTRecommenderEngine.analyzeVideo(video.id, video.title)
    }
    setAnalysis(data)
    setIsAnalyzing(false)
  }

  // Media Player Handlers
  const togglePlay = () => {
    if (!videoRef.current) return
    if (isPlaying) {
      videoRef.current.pause()
      setIsPlaying(false)
    } else {
      videoRef.current.play()
      setIsPlaying(true)
    }
  }

  const handleTimeUpdate = () => {
    if (!videoRef.current) return
    setCurrentTime(videoRef.current.currentTime)
  }

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return
    setDuration(videoRef.current.duration)
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    setCurrentTime(time)
    if (videoRef.current) {
      videoRef.current.currentTime = time
    }
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    setVolume(val)
    setIsMuted(val === 0)
    if (videoRef.current) {
      videoRef.current.volume = val
      videoRef.current.muted = val === 0
    }
  }

  const toggleMute = () => {
    if (!videoRef.current) return
    const next = !isMuted
    setIsMuted(next)
    videoRef.current.muted = next
  }

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed)
    if (videoRef.current) {
      videoRef.current.playbackRate = speed
    }
  }

  const jumpToTimestamp = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = seconds
      videoRef.current.play()
      setIsPlaying(true)
    }
  }

  const toggleFullscreen = () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {})
      setIsFullscreen(true)
    } else {
      document.exitFullscreen().catch(() => {})
      setIsFullscreen(false)
    }
  }

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00'
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    const h = Math.floor(m / 60)
    const remM = m % 60
    if (h > 0) {
      return `${h}:${remM.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const videoTitle = filePath
    ? filePath.split(/[/\\]/).pop() || 'Local Video File'
    : video?.title || 'Content Recommendation AI Video Player'

  return (
    <div style={{ display: 'flex', height: '100%', width: '100%', background: 'var(--bg-primary)', color: 'var(--text-primary)', overflow: 'hidden' }}>
      
      {/* Left / Main Player Column */}
      <div className="custom-scrollbar" style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', minWidth: 0, overflowY: 'auto' }}>
        
        {/* Header Title Bar */}
        <div style={{ padding: '10px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={{ width: 30, height: 30, borderRadius: 6, background: isLocal ? 'linear-gradient(135deg, #3b82f6, #06b6d4)' : 'linear-gradient(135deg, #ef4444, #f97316)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {isLocal ? <FileVideo size={16} color="#fff" /> : <Film size={16} color="#fff" />}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {videoTitle}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                {isLocal ? `Local Media File • ${filePath}` : `YouTube Online Video • ${video?.creator || 'Web Stream'}`}
              </div>
            </div>
          </div>
          <ModelSelector compact />
        </div>

        {/* Video Canvas Container */}
        <div ref={containerRef} style={{ position: 'relative', width: '100%', background: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          
          {isLocal ? (
            <video
              ref={videoRef}
              src={getLocalFileSrc(filePath || video?.localFilePath || '')}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => setIsPlaying(false)}
              onClick={togglePlay}
              style={{ width: '100%', maxHeight: '60vh', objectFit: 'contain', cursor: 'pointer' }}
            />
          ) : (
            <div style={{ width: '100%', aspectRatio: '16/9', maxHeight: '60vh' }}>
              <iframe
                src={getEmbedYoutubeUrl(video?.url, video?.id)}
                title={videoTitle}
                style={{ width: '100%', height: '100%', border: 'none' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Custom Controls for Local Video */}
          {isLocal && (
            <div style={{ width: '100%', background: 'rgba(13, 13, 20, 0.95)', borderTop: '1px solid var(--border)', padding: '8px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              
              {/* Seekbar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{formatTime(currentTime)}</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer', height: 4 }}
                />
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-tertiary)' }}>{formatTime(duration)}</span>
              </div>

              {/* Control Buttons Bar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button onClick={togglePlay} style={{ background: 'var(--accent)', border: 'none', width: 32, height: 32, borderRadius: '50%', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button onClick={toggleMute} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}>
                      {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      style={{ width: 60, accentColor: 'var(--accent)', cursor: 'pointer' }}
                    />
                  </div>
                </div>

                {/* Speed & Fullscreen */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg-elevated)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border)' }}>
                    <FastForward size={12} color="var(--text-tertiary)" />
                    {[0.5, 1, 1.25, 1.5, 2].map(spd => (
                      <button
                        key={spd}
                        onClick={() => changeSpeed(spd)}
                        style={{
                          background: playbackSpeed === spd ? 'var(--accent)' : 'transparent',
                          color: playbackSpeed === spd ? '#fff' : 'var(--text-secondary)',
                          border: 'none', borderRadius: 3, padding: '2px 5px', fontSize: 10, fontWeight: 600, cursor: 'pointer'
                        }}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <button onClick={toggleFullscreen} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}>
                    <Maximize size={16} />
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Video Information Body */}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {videoTitle}
            </h2>
            <button
              onClick={() => generateQuiz(videoTitle)}
              style={{
                padding: '6px 14px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-sm)',
                background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
              }}
            >
              <HelpCircle size={13} /> Generate AI Knowledge Quiz
            </button>
          </div>

          <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
            {video?.description || `Playback of local media recording from ${filePath}.`}
          </p>
        </div>

      </div>

      {/* Right AI Analysis Sidebar */}
      <div style={{ width: 340, borderLeft: '1px solid var(--border)', background: 'var(--bg-elevated)', display: 'flex', flexDirection: 'column', height: '100%', flexShrink: 0 }}>
        
        <div style={{ padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={15} color="var(--accent)" />
            <span style={{ fontSize: 12, fontWeight: 700 }}>AI Transcript & Takeaways</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 9, color: 'var(--text-tertiary)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-full)', padding: '2px 7px' }}>
            <Cpu size={9} color="var(--accent)" />
            {activeModel ? activeModel.split('-').slice(0, 2).join('-') : 'AI Model'}
          </div>
        </div>

        <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
          
          {isAnalyzing ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <Sparkles size={24} style={{ animation: 'spin 1s linear infinite' }} color="var(--accent)" />
              <span style={{ fontSize: 12 }}>Analyzing video transcript & building timestamp highlights...</span>
            </div>
          ) : analysis ? (
            <>
              {/* Summary */}
              <div style={{ background: 'var(--bg-primary)', padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 6 }}>
                  📝 Summary
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {analysis.summary}
                </div>
              </div>

              {/* Key Takeaways */}
              <div style={{ background: 'var(--bg-primary)', padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#34d399', textTransform: 'uppercase', marginBottom: 8 }}>
                  💡 Key Learning Points
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {analysis.key_takeaways.map((point, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 11, color: 'var(--text-primary)' }}>
                      <CheckCircle2 size={13} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
                      <span>{point}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Timestamp Markers */}
              <div style={{ background: 'var(--bg-primary)', padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#22d3ee', textTransform: 'uppercase', marginBottom: 8 }}>
                  ⏱️ Section Timestamps
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {analysis.timestamp_highlights.map((ts, idx) => (
                    <div
                      key={idx}
                      onClick={() => isLocal && jumpToTimestamp(ts.timestamp)}
                      style={{
                        padding: 8, background: 'var(--bg-secondary)', borderRadius: 6, cursor: isLocal ? 'pointer' : 'default',
                        transition: 'background 0.2s', border: '1px solid var(--border-subtle)'
                      }}
                      onMouseEnter={e => isLocal && (e.currentTarget.style.background = 'var(--hover)')}
                      onMouseLeave={e => isLocal && (e.currentTarget.style.background = 'var(--bg-secondary)')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>{ts.label}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent)', fontFamily: 'monospace', background: 'rgba(99,102,241,0.15)', padding: '1px 5px', borderRadius: 4 }}>
                          {formatTime(ts.timestamp)}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{ts.explanation}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ padding: 20, background: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <Sparkles size={24} color="var(--accent)" />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>AI Transcript & Takeaways</div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>Click below to generate executive summary, key takeaways, and timestamp highlights using AI.</div>
              </div>
              <button
                onClick={handleGenerateSummary}
                style={{
                  padding: '8px 16px', fontSize: 11, fontWeight: 700, borderRadius: 'var(--radius-md)',
                  background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                <Sparkles size={13} /> Generate AI Summary
              </button>
            </div>
          )}

        </div>
      </div>

    </div>
  )
}

export default ANNTVideoPlayerStudio
