/**
 * 🎴 RecommendationCard — PREMIUM UPGRADE
 * Hover overlay with AI summary, skill badge, watch-later toggle, match score pill.
 */

import React, { useState } from 'react'
import { Play, Download, Star, Eye, Clock, Sparkles, ShieldCheck, Heart, BookOpen, Zap } from 'lucide-react'
import { VideoRecommendation } from '../../../services/serverlessYTRecommenderEngine'
import { useYTRecommenderStore } from '../ytRecommenderStore'

interface Props {
  video: VideoRecommendation
}

const SKILL_COLORS: Record<string, { bg: string; color: string }> = {
  Beginner: { bg: 'rgba(16,185,129,0.15)', color: '#34d399' },
  Intermediate: { bg: 'rgba(245,158,11,0.15)', color: '#fbbf24' },
  Advanced: { bg: 'rgba(239,68,68,0.15)', color: '#f87171' },
}

export const RecommendationCard: React.FC<Props> = ({ video }) => {
  const { openVideoAnalysis, openDownloadModal, watchLater, toggleWatchLater } = useYTRecommenderStore()
  const [hovered, setHovered] = useState(false)

  const normalAnalysis = video.agent_analysis?.normal_agent
  const masterAnalysis = video.agent_analysis?.master_agent
  const criticAnalysis = video.agent_analysis?.critic_agent
  const matchScore = masterAnalysis?.relevance_score ? Math.round(masterAnalysis.relevance_score * 100) : null
  const skillLevel = (masterAnalysis as any)?.difficulty_level as string | undefined
  const skillColors = skillLevel && SKILL_COLORS[skillLevel] ? SKILL_COLORS[skillLevel] : null
  const isSaved = watchLater.some(v => v.id === video.id)

  return (
    <div
      style={{
        background: 'var(--bg-elevated)',
        border: `1px solid ${hovered ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        transition: 'transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease',
        position: 'relative',
        transform: hovered ? 'translateY(-3px)' : 'none',
        boxShadow: hovered ? '0 12px 32px rgba(0,0,0,0.25)' : 'none',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Thumbnail Container */}
      <div style={{ position: 'relative', width: '100%', height: 160, overflow: 'hidden', background: '#000', flexShrink: 0 }}>
        <img
          src={video.thumbnail || `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
          alt={video.title}
          onError={(e) => {
            const target = e.currentTarget
            const step = Number(target.dataset.fallback || 0)
            const fallbacks = [
              `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
              `https://i.ytimg.com/vi/${video.id}/sddefault.jpg`,
              `https://i.ytimg.com/vi/${video.id}/default.jpg`,
            ]
            if (step < fallbacks.length) {
              target.dataset.fallback = String(step + 1)
              target.src = fallbacks[step]
            } else {
              // All CDN sizes failed — show a neutral placeholder
              target.style.display = 'none'
            }
          }}
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: hovered ? 0.6 : 0.9, transition: 'opacity 0.2s' }}
        />

        {/* Duration Badge */}
        <div style={{ position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.8)', padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 3 }}>
          <Clock size={9} /> {video.duration}
        </div>

        {/* Top-rated Badge */}
        {video.rating >= 4.8 && (
          <div style={{ position: 'absolute', top: 8, left: 8, background: 'linear-gradient(135deg, #f59e0b, #d97706)', padding: '2px 8px', borderRadius: 12, fontSize: 10, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 3 }}>
            <Star size={9} fill="#fff" /> TOP RATED {video.rating}
          </div>
        )}

        {/* Match Score Badge */}
        {matchScore !== null && (
          <div style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(99,102,241,0.85)', backdropFilter: 'blur(4px)', padding: '2px 8px', borderRadius: 12, fontSize: 10, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: 3 }}>
            <Sparkles size={9} /> {matchScore}%
          </div>
        )}

        {/* Watch Later Heart Button */}
        <button
          onClick={e => { e.stopPropagation(); toggleWatchLater(video) }}
          style={{
            position: 'absolute', top: 8, right: matchScore !== null ? 64 : 8,
            width: 28, height: 28, borderRadius: '50%',
            background: isSaved ? 'rgba(239,68,68,0.9)' : 'rgba(0,0,0,0.6)',
            border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all 0.15s', backdropFilter: 'blur(4px)'
          }}
          title={isSaved ? 'Remove from Watch Later' : 'Add to Watch Later'}
        >
          <Heart size={13} fill={isSaved ? '#fff' : 'none'} />
        </button>

        {/* Play Button (shown on hover) */}
        <button
          onClick={() => openVideoAnalysis(video)}
          style={{
            position: 'absolute', inset: 0, margin: 'auto', width: 48, height: 48, borderRadius: '50%',
            background: 'var(--accent)', border: '3px solid rgba(255,255,255,0.3)', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            opacity: hovered ? 1 : 0, transform: hovered ? 'scale(1)' : 'scale(0.8)',
            transition: 'all 0.2s ease'
          }}
        >
          <Play size={22} fill="#fff" style={{ marginLeft: 3 }} />
        </button>

        {/* Hover Info Overlay */}
        {hovered && masterAnalysis?.summary && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'linear-gradient(0deg, rgba(0,0,0,0.92) 0%, transparent 100%)',
            padding: '20px 12px 8px', fontSize: 11, color: 'rgba(255,255,255,0.85)',
            lineHeight: 1.4
          }}>
            💡 {masterAnalysis.summary.slice(0, 100)}...
          </div>
        )}
      </div>

      {/* Card Content */}
      <div style={{ padding: 12, display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }}>
        <h3 style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {video.title}
        </h3>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10.5, color: 'var(--text-tertiary)' }}>
          <span>{video.creator}</span>
          <span>•</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 2 }}><Eye size={10} /> {video.views}</span>
          {video.rating >= 4.0 && (
            <>
              <span>•</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 2, color: '#fbbf24' }}><Star size={10} fill="#fbbf24" /> {video.rating}</span>
            </>
          )}
        </div>

        {/* AI Agent Badges Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
          {video.sub_topic && (
            <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(236,72,153,0.15)', color: '#f472b6', border: '1px solid rgba(236,72,153,0.25)' }}>
              📂 {video.sub_topic}
            </span>
          )}
          {normalAnalysis?.domain && !video.sub_topic && (
            <span style={{ fontSize: 9, fontWeight: 600, padding: '2px 6px', borderRadius: 4, background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.25)' }}>
              🎯 {normalAnalysis.domain}
            </span>
          )}
          {skillLevel && skillColors && (
            <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: skillColors.bg, color: skillColors.color }}>
              {skillLevel === 'Beginner' ? '🟢' : skillLevel === 'Intermediate' ? '🟡' : '🔴'} {skillLevel}
            </span>
          )}
          {criticAnalysis?.passes_quality && (
            <span style={{ fontSize: 9, fontWeight: 600, padding: '2px 6px', borderRadius: 4, background: 'rgba(6,182,212,0.15)', color: '#22d3ee', border: '1px solid rgba(6,182,212,0.25)', display: 'flex', alignItems: 'center', gap: 2 }}>
              <ShieldCheck size={8} /> Quality ✓
            </span>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 7, paddingTop: 8, borderTop: '1px solid var(--border-subtle)', marginTop: 'auto' }}>
          <button
            onClick={() => openVideoAnalysis(video)}
            style={{
              flex: 1, padding: '7px 8px', fontSize: 11, fontWeight: 700, borderRadius: 'var(--radius-sm)',
              background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5
            }}
          >
            <Sparkles size={11} /> Watch & Analyze
          </button>
          <button
            onClick={() => openDownloadModal(video)}
            style={{
              padding: '7px 10px', fontSize: 11, borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-primary)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
            title="Download Video"
          >
            <Download size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
