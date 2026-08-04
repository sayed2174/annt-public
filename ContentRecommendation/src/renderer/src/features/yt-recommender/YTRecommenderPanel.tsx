/**
 * 🎬 YTRecommenderPanel — AI YouTube Video Recommender, Educational Studio & Downloader
 * PREMIUM UPGRADE: Glassmorphism hero search, filter chips, watch-later queue,
 * persistent recommendation history, pagination, search history, learning path tab,
 * trending suggestions, enhanced card grid.
 */

import React, { useState, useRef, useEffect } from 'react'
import {
  Sparkles, Search, Download, BookOpen, Clock, Database, Play, CheckCircle2,
  Trash2, RefreshCw, Layers, Compass, HelpCircle, FileText, ArrowRight, FileVideo,
  Heart, HeartOff, Filter, SortAsc, Zap, TrendingUp, BookMarked, Map, ChevronDown,
  FolderOpen, History, Flame, Award, Target, ListVideo, X, BarChart3, Brain, Star, ChevronLeft, ChevronRight, History as HistoryIcon
} from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { showToast } from '../../utils/toast'
import { useYTRecommenderStore, dedupeVideos, loadHistoryFromJSONFile } from './ytRecommenderStore'
import { RecommendationCard } from './components/RecommendationCard'
import { VideoPlayerModal } from './components/VideoPlayerModal'
import { DownloadModal } from './components/DownloadModal'
import { serverlessYTRecommenderEngine } from '../../services/serverlessYTRecommenderEngine'
import { useEditorStore } from '../../stores/editorStore'
import { ModelSelector } from '../../components/common/ModelSelector'

// ──── Trending Seed Queries ────────────────────────────────────────────
const TRENDING_QUERIES = [
  '🔥 React 19 Deep Dive', '⚡ Rust Systems Programming', '🤖 Fine-tune LLMs locally',
  '📦 Docker Kubernetes 2025', '🎨 Tailwind CSS Mastery', '🧠 Neural Networks from Scratch',
  '🔐 Zero Trust Security', '📊 Data Engineering', '🚀 Next.js 15 Full Stack', '🦀 Rust async await'
]

const SKILL_LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced']
const SORT_OPTIONS = [
  { value: 'default', label: '✨ Recommended' },
  { value: 'rating-desc', label: '⭐ Top Rated' },
  { value: 'views-desc', label: '👁 Most Viewed' },
  { value: 'match-desc', label: '🎯 Best Match' }
]

const TABS = [
  { id: 'recommendations', label: '✨ Discover', icon: Sparkles },
  { id: 'history', label: '📜 Rec History', icon: HistoryIcon },
  { id: 'watchlater', label: '🕐 Watch Later', icon: Clock },
  { id: 'learning-path', label: '🗺 Learning Path', icon: Map },
  { id: 'education', label: '📚 AI Quiz', icon: BookOpen },
  { id: 'downloader', label: '📥 Downloads', icon: Download },
  { id: 'vector-history', label: '⚡ Cache', icon: Database },
]

export const YTRecommenderPanel: React.FC = () => {
  const {
    activeTab, setActiveTab, searchQuery, setSearchQuery, isSearching,
    recommendations, executeSearch, activeQuiz, submitQuiz, quizScore,
    downloadQueue, clearCompletedDownloads, clearVectorCache,
    watchLater, toggleWatchLater,
    searchHistory, clearSearchHistory,
    recommendationHistory, clearRecommendationHistory, exportHistoryToJSON, importHistoryFromJSON, deleteHistoryItem,
    sortBy, setSortBy,
    skillFilter, setSkillFilter,
    durationFilter, setDurationFilter,
    subTopicFilter, setSubTopicFilter,
    topicReasoning,
    reasoningMode, setReasoningMode,
    fetchCount, setFetchCount,
    currentPage, setCurrentPage, itemsPerPage, setItemsPerPage,
    learningPath, generateLearningPath, isGeneratingPath,
    openVideoAnalysis, openDownloadModal
  } = useYTRecommenderStore()

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({})
  const [historySearch, setHistorySearch] = useState('')
  const [learningGoal, setLearningGoal] = useState('')
  const vectorStats = serverlessYTRecommenderEngine.getVectorStats()
  const inputRef = useRef<HTMLInputElement>(null)

  // 📂 Hydrate recommendation history from persisted JSON on first mount
  useEffect(() => {
    loadHistoryFromJSONFile().then(history => {
      if (history && history.length > 0) {
        // Only hydrate if store has no history yet (e.g. fresh launch / zustand didn't restore it)
        const current = useYTRecommenderStore.getState().recommendationHistory
        if (current.length === 0) {
          useYTRecommenderStore.setState({ recommendationHistory: history })
        }
      }
    })
  }, [])

  const handleOpenLocalVideo = async () => {
    if (!window.electronAPI?.dialog) return
    const path = await window.electronAPI.dialog.openFile()
    if (path) {
      const name = path.split(/[/\\]/).pop() || 'Local Video'
      useEditorStore.getState().addTab({
        path, name,
        extension: path.split('.').pop() || 'mp4',
        content: '', language: 'plaintext'
      })
    }
  }

  // Filter + sort recommendations (with strict deduplication)
  const uniqueRecs = dedupeVideos(recommendations)
  const filteredRecs = uniqueRecs.filter(v => {
    if (skillFilter !== 'All') {
      const level = v.agent_analysis?.master_agent?.difficulty_level || ''
      if (level && level.toLowerCase() !== skillFilter.toLowerCase()) return false
    }
    if (subTopicFilter !== 'All') {
      if (!v.sub_topic || v.sub_topic.toLowerCase() !== subTopicFilter.toLowerCase()) return false
    }
    return true
  }).sort((a, b) => {
    if (sortBy === 'rating-desc') return b.rating - a.rating
    if (sortBy === 'views-desc') {
      const av = parseInt(a.views.replace(/\D/g, '')) || 0
      const bv = parseInt(b.views.replace(/\D/g, '')) || 0
      return bv - av
    }
    if (sortBy === 'match-desc') {
      return (b.agent_analysis?.master_agent?.relevance_score || 0) - (a.agent_analysis?.master_agent?.relevance_score || 0)
    }
    return 0
  })

  // Pagination Slice
  const totalPages = Math.ceil(filteredRecs.length / itemsPerPage) || 1
  const validPage = Math.min(Math.max(currentPage, 1), totalPages)
  const paginatedRecs = filteredRecs.slice((validPage - 1) * itemsPerPage, validPage * itemsPerPage)

  // Filtered History
  const filteredHistory = dedupeVideos(recommendationHistory).filter(v => {
    if (!historySearch.trim()) return true
    const q = historySearch.toLowerCase()
    return v.title.toLowerCase().includes(q) || v.creator.toLowerCase().includes(q) || v.tags.some(t => t.toLowerCase().includes(q))
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-primary)', color: 'var(--text-primary)', overflow: 'hidden' }}>

      {/* ─── Top Header Bar ─── */}
      <div style={{
        padding: '10px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, gap: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: 'linear-gradient(135deg, #ef4444, #f97316)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(239,68,68,0.35)'
          }}>
            <Sparkles size={17} color="#fff" />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: -0.3 }}>AI YouTube Recommender Studio</div>
            <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>Multi-agent · Web Research · Recommendation Storage</div>
          </div>
        </div>

        {/* Header Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ModelSelector compact />

          <button onClick={handleOpenLocalVideo} style={headerBtnStyle} title="Open Local Video File">
            <FileVideo size={13} color="#38bdf8" /> Open Video
          </button>

          {/* Tab Navigation */}
          <div style={{ display: 'flex', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 2, gap: 1 }}>
            {TABS.map(tab => (
              <button key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                style={{
                  padding: '4px 9px', fontSize: 10.5, fontWeight: 600, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                  background: activeTab === tab.id ? 'var(--accent)' : 'transparent',
                  color: activeTab === tab.id ? '#fff' : 'var(--text-secondary)', transition: 'all 0.18s',
                  position: 'relative', whiteSpace: 'nowrap'
                }}
              >
                {tab.label}
                {tab.id === 'watchlater' && watchLater.length > 0 && (
                  <span style={{ position: 'absolute', top: 1, right: 2, width: 13, height: 13, borderRadius: '50%', background: '#ef4444', fontSize: 8, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {watchLater.length}
                  </span>
                )}
                {tab.id === 'history' && recommendationHistory.length > 0 && (
                  <span style={{ position: 'absolute', top: 1, right: 2, width: 13, height: 13, borderRadius: '50%', background: '#3b82f6', fontSize: 8, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {recommendationHistory.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Main Content ─── */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

        {/* ══════ TAB 1: DISCOVER ══════ */}
        {activeTab === 'recommendations' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>

            {/* Hero Search Section */}
            <div style={{
              padding: '24px 20px 18px',
              background: 'linear-gradient(180deg, rgba(99,102,241,0.08) 0%, transparent 100%)',
              borderBottom: '1px solid var(--border-subtle)'
            }}>
              {/* Big Search Bar + Config Toggle */}
              <div style={{
                display: 'flex', gap: 0, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-lg)',
                border: '2px solid var(--border)', boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
                transition: 'border-color 0.2s, box-shadow 0.2s', overflow: 'hidden', maxWidth: 860, margin: '0 auto'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, padding: '12px 16px' }}>
                  <Brain size={18} color="var(--accent)" />
                  <input
                    ref={inputRef}
                    type="text"
                    placeholder="Enter any topic e.g. 'Full Stack', 'Machine Learning', 'DevOps', 'System Design'..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && executeSearch()}
                    style={{ width: '100%', background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: 14, outline: 'none', fontFamily: 'inherit' }}
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2, display: 'flex', alignItems: 'center' }}>
                      <X size={14} />
                    </button>
                  )}
                </div>

                <button
                  onClick={() => executeSearch()}
                  disabled={isSearching}
                  style={{
                    padding: '12px 22px', fontSize: 13, fontWeight: 700, background: 'var(--accent)', border: 'none', color: '#fff',
                    cursor: isSearching ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0,
                    transition: 'opacity 0.2s'
                  }}
                >
                  {isSearching ? <RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> : reasoningMode === 'quick' ? <Search size={15} /> : <Sparkles size={15} />}
                  {isSearching
                    ? (reasoningMode === 'quick' ? 'Searching...' : 'Reasoning Topic...')
                    : (reasoningMode === 'quick' ? 'Keyword Search' : 'Deep AI Search')
                  }
                </button>
              </div>

              {/* Engine Configuration Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 12, fontSize: 11, color: 'var(--text-tertiary)', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={12} color="var(--accent)" />
                  <span>Fetch Pool:</span>
                  <select
                    value={fetchCount}
                    onChange={e => {
                      const count = Number(e.target.value)
                      setFetchCount(count)
                      if (searchQuery.trim()) {
                        executeSearch(searchQuery.trim(), count)
                      }
                    }}
                    style={{ padding: '3px 8px', fontSize: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', outline: 'none', cursor: 'pointer' }}
                  >
                    {[8, 12, 16, 24, 32, 50, 100, 200].map(n => (
                      <option key={n} value={n}>
                        {n} recommendations
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ width: 1, height: 14, background: 'var(--border)' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={12} color="#34d399" />
                  <span>Reasoning Mode:</span>
                  <select
                    value={reasoningMode}
                    onChange={e => setReasoningMode(e.target.value as any)}
                    style={{ padding: '3px 8px', fontSize: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', outline: 'none', cursor: 'pointer' }}
                  >
                    <option value="deep">🧠 Deep Topic Expansion (Full Spectrum)</option>
                    <option value="quick">⚡ Direct Keyword Search</option>
                  </select>
                </div>

                <div style={{ width: 1, height: 14, background: 'var(--border)' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>Per Page:</span>
                  <select
                    value={itemsPerPage}
                    onChange={e => setItemsPerPage(Number(e.target.value))}
                    style={{ padding: '3px 8px', fontSize: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', outline: 'none', cursor: 'pointer' }}
                  >
                    {[6, 8, 12, 16, 24].map(n => <option key={n} value={n}>{n} per page</option>)}
                  </select>
                </div>
              </div>

              {/* Trending Chips */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
                {TRENDING_QUERIES.map(q => (
                  <button key={q}
                    onClick={() => { setSearchQuery(q.replace(/^[^\s]+\s/, '')); executeSearch(q.replace(/^[^\s]+\s/, '')) }}
                    style={{
                      padding: '5px 12px', fontSize: 11, fontWeight: 500, borderRadius: 'var(--radius-full)',
                      background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-secondary)',
                      cursor: 'pointer', transition: 'all 0.15s', whiteSpace: 'nowrap'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--accent-muted)'; e.currentTarget.style.color = 'var(--accent)'; e.currentTarget.style.borderColor = 'var(--accent)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg-elevated)'; e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border)' }}
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Search History */}
              {searchHistory.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <History size={11} /> Recent Searches:
                  </span>
                  {searchHistory.slice(0, 5).map((q, i) => (
                    <button key={i}
                      onClick={() => { setSearchQuery(q); executeSearch(q) }}
                      style={{ padding: '3px 8px', fontSize: 10, borderRadius: 4, background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', cursor: 'pointer' }}
                    >
                      {q}
                    </button>
                  ))}
                  <button onClick={clearSearchHistory} style={{ padding: '3px 6px', fontSize: 10, background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
                    <X size={10} />
                  </button>
                </div>
              )}
            </div>

            {/* 🧠 AI TOPIC REASONING BREAKDOWN CARD */}
            {topicReasoning && (
              <div style={{
                margin: '16px 20px 0', padding: '16px 20px', borderRadius: 'var(--radius-lg)',
                background: 'linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(168,85,247,0.08) 100%)',
                border: '1px solid rgba(99,102,241,0.25)', boxShadow: '0 8px 32px rgba(0,0,0,0.15)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Brain size={18} color="var(--accent)" />
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      AI Topic Reasoning Breakdown: "{topicReasoning.query}"
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 12, background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)' }}>
                      {topicReasoning.domain}
                    </span>
                  </div>
                </div>

                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                  {topicReasoning.overall_summary}
                </p>

                {/* Reasoning Chain Steps */}
                {topicReasoning.reasoning_steps && topicReasoning.reasoning_steps.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12, padding: '8px 12px', background: 'rgba(0,0,0,0.2)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, display: 'flex', alignItems: 'center', gap: 4, width: '100%', marginBottom: 4 }}>
                      <Zap size={10} color="var(--accent)" /> AI Reasoning Chain:
                    </span>
                    {topicReasoning.reasoning_steps.map((step, idx) => (
                      <span key={idx} style={{ fontSize: 10.5, color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{idx + 1}.</span> {step}
                        {idx < topicReasoning.reasoning_steps.length - 1 && <span style={{ color: 'var(--text-tertiary)', marginLeft: 2 }}>➔</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Topic Pillar Filter Chips */}
            {topicReasoning?.pillars && topicReasoning.pillars.length > 0 && (
              <div style={{ padding: '12px 20px 0', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Layers size={12} color="#ec4899" /> Reasoned Pillars:
                </span>
                <button
                  onClick={() => setSubTopicFilter('All')}
                  style={{
                    padding: '4px 12px', fontSize: 11, fontWeight: 700, borderRadius: 'var(--radius-full)', cursor: 'pointer', transition: 'all 0.15s',
                    background: subTopicFilter === 'All' ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: subTopicFilter === 'All' ? '#fff' : 'var(--text-secondary)',
                    border: `1px solid ${subTopicFilter === 'All' ? 'var(--accent)' : 'var(--border)'}`
                  }}
                >
                  All Topics ({uniqueRecs.length})
                </button>
                {topicReasoning.pillars.map(pillar => {
                  const count = uniqueRecs.filter(r => r.sub_topic === pillar.name).length
                  const active = subTopicFilter.toLowerCase() === pillar.name.toLowerCase()
                  return (
                    <button
                      key={pillar.name}
                      onClick={() => setSubTopicFilter(pillar.name)}
                      style={{
                        padding: '4px 12px', fontSize: 11, fontWeight: 700, borderRadius: 'var(--radius-full)', cursor: 'pointer', transition: 'all 0.15s',
                        background: active ? 'linear-gradient(135deg, #ec4899, #d946ef)' : 'var(--bg-elevated)',
                        color: active ? '#fff' : 'var(--text-secondary)',
                        border: `1px solid ${active ? '#ec4899' : 'var(--border)'}`
                      }}
                    >
                      📂 {pillar.name} {count > 0 ? `(${count})` : ''}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Filters & Sort Bar */}
            {filteredRecs.length > 0 && (
              <div style={{ padding: '10px 20px', margin: '12px 0 0', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flexShrink: 0 }}>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Filter size={12} /> Skill:
                </span>
                {SKILL_LEVELS.map(level => (
                  <button key={level}
                    onClick={() => setSkillFilter(level as any)}
                    style={{
                      padding: '3px 10px', fontSize: 11, fontWeight: 500, borderRadius: 'var(--radius-full)', cursor: 'pointer', transition: 'all 0.15s',
                      background: skillFilter === level ? 'var(--accent)' : 'var(--bg-elevated)',
                      color: skillFilter === level ? '#fff' : 'var(--text-secondary)',
                      border: `1px solid ${skillFilter === level ? 'var(--accent)' : 'var(--border)'}`
                    }}
                  >
                    {level}
                  </button>
                ))}

                <div style={{ width: 1, height: 16, background: 'var(--border)', flexShrink: 0 }} />

                <span style={{ fontSize: 11, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <SortAsc size={12} /> Sort:
                </span>
                {SORT_OPTIONS.map(opt => (
                  <button key={opt.value}
                    onClick={() => setSortBy(opt.value as any)}
                    style={{
                      padding: '3px 10px', fontSize: 11, fontWeight: 500, borderRadius: 'var(--radius-full)', cursor: 'pointer', transition: 'all 0.15s',
                      background: sortBy === opt.value ? 'var(--bg-tertiary)' : 'transparent',
                      color: sortBy === opt.value ? 'var(--text-primary)' : 'var(--text-tertiary)',
                      border: `1px solid ${sortBy === opt.value ? 'var(--border)' : 'transparent'}`
                    }}
                  >
                    {opt.label}
                  </button>
                ))}

                <div style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-tertiary)' }}>
                  {filteredRecs.length} unique videos
                </div>
              </div>
            )}

            {/* Video Grid */}
            <div style={{ flex: 1, padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
              {paginatedRecs.length > 0 ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16, flex: 1 }}>
                    {paginatedRecs.map(video => (
                      <RecommendationCard key={video.id} video={video} />
                    ))}
                  </div>

                  {/* 📄 PAGINATION CONTROLS */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                      Showing {((validPage - 1) * itemsPerPage) + 1}–{Math.min(validPage * itemsPerPage, filteredRecs.length)} of {filteredRecs.length} items (Page {validPage} of {totalPages})
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        onClick={() => setCurrentPage(validPage - 1)}
                        disabled={validPage <= 1}
                        style={{
                          padding: '6px 12px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
                          background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)',
                          cursor: validPage <= 1 ? 'not-allowed' : 'pointer', opacity: validPage <= 1 ? 0.5 : 1,
                          display: 'flex', alignItems: 'center', gap: 4
                        }}
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>

                      <div style={{ display: 'flex', gap: 4 }}>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                          <button
                            key={p}
                            onClick={() => setCurrentPage(p)}
                            style={{
                              width: 30, height: 30, borderRadius: 'var(--radius-md)', fontSize: 11, fontWeight: 700,
                              background: validPage === p ? 'var(--accent)' : 'var(--bg-elevated)',
                              color: validPage === p ? '#fff' : 'var(--text-secondary)',
                              border: `1px solid ${validPage === p ? 'var(--accent)' : 'var(--border)'}`,
                              cursor: 'pointer'
                            }}
                          >
                            {p}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => setCurrentPage(validPage + 1)}
                        disabled={validPage >= totalPages}
                        style={{
                          padding: '6px 12px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
                          background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)',
                          cursor: validPage >= totalPages ? 'not-allowed' : 'pointer', opacity: validPage >= totalPages ? 0.5 : 1,
                          display: 'flex', alignItems: 'center', gap: 4
                        }}
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <EmptyPlaceholder icon={<Search size={40} />} title="No Results Found" desc="Try adjusting your filters or search query to find more content." />
              )}
            </div>
          </div>
        )}

        {/* ══════ TAB 2: HISTORY STORAGE ══════ */}
        {activeTab === 'history' && (
          <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column' }}>
            {/* Header Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 700 }}>📁 Recommendation History</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={async () => {
                    try {
                      const eApi = (window as any).electronAPI
                      if (eApi?.dialog?.openFolder) {
                        const selected = await eApi.dialog.openFolder()
                        if (selected) {
                          useSettingsStore.getState().setSavePath(selected)
                          showToast(`Save path updated: ${selected}`, 'success')
                        }
                      } else {
                        showToast('Custom folder picker is available in Desktop build', 'info')
                      }
                    } catch (e) {
                      console.warn('Folder selection failed', e)
                    }
                  }}
                  style={{
                    padding: '7px 13px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-secondary)',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.18s'
                  }}
                  title={useSettingsStore.getState().savePath ? `Current Save Path: ${useSettingsStore.getState().savePath}` : 'Set custom save & export directory'}
                >
                  <FolderOpen size={13} color="#22d3ee" /> {useSettingsStore.getState().savePath ? 'Save Path Set' : 'Save Path'}
                </button>

                <button
                  onClick={exportHistoryToJSON}
                  disabled={recommendationHistory.length === 0}
                  style={{
                    padding: '7px 13px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)',
                    cursor: recommendationHistory.length === 0 ? 'not-allowed' : 'pointer', opacity: recommendationHistory.length === 0 ? 0.5 : 1,
                    display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.18s'
                  }}
                  title="Export recommendation history to JSON file"
                >
                  <Download size={13} color="var(--accent)" /> Export JSON
                </button>

                <label style={{
                  padding: '7px 13px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-secondary)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
                }}>
                  <FileText size={13} color="#34d399" /> Import JSON
                  <input
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={e => {
                      const file = e.target.files?.[0]
                      if (file) {
                        const reader = new FileReader()
                        reader.onload = ev => {
                          const content = ev.target?.result as string
                          if (content) importHistoryFromJSON(content)
                        }
                        reader.readAsText(file)
                      }
                      e.target.value = ''
                    }}
                  />
                </label>

                <button
                  onClick={clearRecommendationHistory}
                  disabled={recommendationHistory.length === 0}
                  style={{
                    padding: '7px 13px', fontSize: 11, fontWeight: 600, background: 'rgba(239,68,68,0.12)',
                    border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 'var(--radius-md)',
                    cursor: recommendationHistory.length === 0 ? 'not-allowed' : 'pointer', opacity: recommendationHistory.length === 0 ? 0.5 : 1,
                    display: 'flex', alignItems: 'center', gap: 5
                  }}
                >
                  <Trash2 size={13} /> Clear All
                </button>
              </div>
            </div>

            {/* Sub-Header Controls & Search */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Showing <strong style={{ color: 'var(--text-primary)' }}>{filteredHistory.length}</strong> of <strong style={{ color: 'var(--text-primary)' }}>{recommendationHistory.length}</strong> stored recommendations
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '5px 10px', width: 260 }}>
                <Search size={14} color="var(--text-tertiary)" />
                <input
                  type="text"
                  placeholder="Filter history by topic, title or creator..."
                  value={historySearch}
                  onChange={e => setHistorySearch(e.target.value)}
                  style={{ width: '100%', background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: 11, outline: 'none' }}
                />
                {historySearch && (
                  <button onClick={() => setHistorySearch('')} style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 0 }}>
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* Grid display of accumulated persistent history */}
            {filteredHistory.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16, flex: 1 }}>
                {filteredHistory.map(video => (
                  <div key={video.id} style={{ position: 'relative' }}>
                    <RecommendationCard video={video} />
                    {/* Individual Delete Button on Top-Right Corner */}
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteHistoryItem(video.id) }}
                      style={{
                        position: 'absolute', top: 8, left: 8, zIndex: 10,
                        width: 26, height: 26, borderRadius: '50%', background: 'rgba(0,0,0,0.75)',
                        border: '1px solid rgba(239,68,68,0.5)', color: '#f87171',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.4)', transition: 'transform 0.15s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.15)'}
                      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                      title="Delete this item from history storage"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyPlaceholder
                icon={<HistoryIcon size={40} />}
                title="Recommendation History Storage is Empty"
                desc="Every AI recommendation search automatically persists video content into JSON storage. Search for topics above to build your permanent educational library!"
              />
            )}
          </div>
        )}

        {/* ══════ TAB 3: WATCH LATER ══════ */}
        {activeTab === 'watchlater' && (
          <div style={{ padding: 20, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>🕐 Watch Later Queue</div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{watchLater.length} video{watchLater.length !== 1 ? 's' : ''} saved</div>
              </div>
            </div>
            {watchLater.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16 }}>
                {watchLater.map(video => <RecommendationCard key={video.id} video={video} />)}
              </div>
            ) : (
              <EmptyPlaceholder icon={<Clock size={40} />} title="Watch Later is Empty" desc="Click the 🤍 heart icon on any recommendation card to save it here." />
            )}
          </div>
        )}

        {/* ══════ TAB 4: LEARNING PATH ══════ */}
        {activeTab === 'learning-path' && (
          <div style={{ padding: 20, flex: 1, maxWidth: 860, margin: '0 auto', width: '100%' }}>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>🗺 AI Learning Path Generator</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 20 }}>
              Describe your learning goal and the AI will curate a structured multi-video curriculum with sequenced topics.
            </div>

            {/* Goal Input */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
              <input
                type="text"
                value={learningGoal}
                onChange={e => setLearningGoal(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && learningGoal.trim() && generateLearningPath(learningGoal)}
                placeholder="e.g. 'Build a full-stack app with React and Node.js in 6 hours'"
                style={{
                  flex: 1, padding: '10px 14px', fontSize: 13, borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  color: 'var(--text-primary)', outline: 'none', fontFamily: 'inherit'
                }}
              />
              <button
                onClick={() => learningGoal.trim() && generateLearningPath(learningGoal)}
                disabled={isGeneratingPath || !learningGoal.trim()}
                style={{
                  padding: '10px 18px', fontSize: 12, fontWeight: 700, borderRadius: 'var(--radius-md)',
                  background: 'var(--accent)', border: 'none', color: '#fff', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6, opacity: isGeneratingPath ? 0.7 : 1
                }}
              >
                {isGeneratingPath ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Zap size={14} />}
                {isGeneratingPath ? 'Generating...' : 'Generate Path'}
              </button>
            </div>

            {/* Learning Path Steps */}
            {learningPath.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {learningPath.map((step, idx) => (
                  <div key={step.id} style={{
                    background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)', padding: 16, display: 'flex', gap: 14, alignItems: 'flex-start',
                    transition: 'border-color 0.15s', cursor: 'default'
                  }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                  >
                    {/* Step Number */}
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%', background: 'var(--accent)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 14, fontWeight: 800, color: '#fff', flexShrink: 0
                    }}>
                      {idx + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{step.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 8 }}>{step.description}</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span style={badgeStyle('#6366f1', 'rgba(99,102,241,0.15)')}>{step.skill_level}</span>
                        <span style={badgeStyle('#f59e0b', 'rgba(245,158,11,0.15)')}><Clock size={10} style={{ display: 'inline', marginRight: 3 }} />{step.duration}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <ArrowRight size={16} color="var(--text-tertiary)" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyPlaceholder icon={<Map size={40} />} title="No Learning Path Yet" desc="Enter a goal above and let AI generate a structured curriculum sequence for you." />
            )}
          </div>
        )}

        {/* ══════ TAB 5: EDUCATIONAL QUIZ ══════ */}
        {activeTab === 'education' && (
          <div style={{ flex: 1, padding: 20 }}>
            <div style={{ maxWidth: 800, margin: '0 auto' }}>
              {activeQuiz ? (
                <div style={{ background: 'var(--bg-elevated)', padding: 24, borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)' }}>🧪 AI Knowledge Verification Quiz</span>
                    {quizScore !== null && (
                      <span style={{ fontSize: 13, fontWeight: 700, padding: '6px 14px', borderRadius: 12, background: quizScore >= 70 ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)', color: quizScore >= 70 ? '#34d399' : '#f87171' }}>
                        Score: {quizScore}%
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {activeQuiz.map((q, qIdx) => (
                      <div key={q.id} style={{ background: 'var(--bg-secondary)', padding: 18, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 14 }}>{qIdx + 1}. {q.question}</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {q.options.map((opt, oIdx) => {
                            const isSelected = quizAnswers[q.id] === oIdx
                            const isCorrect = quizScore !== null && oIdx === q.correct_index
                            return (
                              <button key={oIdx} onClick={() => setQuizAnswers({ ...quizAnswers, [q.id]: oIdx })}
                                style={{
                                  padding: '9px 14px', fontSize: 12, borderRadius: 'var(--radius-sm)', textAlign: 'left',
                                  border: `1px solid ${isCorrect && quizScore !== null ? '#34d399' : isSelected ? 'var(--accent)' : 'var(--border)'}`,
                                  background: isCorrect && quizScore !== null ? 'rgba(16,185,129,0.15)' : isSelected ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                                  color: isCorrect && quizScore !== null ? '#34d399' : isSelected ? 'var(--accent)' : 'var(--text-secondary)', cursor: 'pointer'
                                }}
                              >{opt}</button>
                            )
                          })}
                        </div>
                        {quizScore !== null && (
                          <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>💡 {q.explanation}</div>
                        )}
                      </div>
                    ))}
                   
                  </div>
                  <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
                    <button onClick={() => submitQuiz(quizAnswers)}
                      style={{ padding: '10px 22px', fontSize: 13, fontWeight: 700, background: 'var(--accent)', border: 'none', color: '#fff', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                      Submit Answers
                    </button>
                  </div>
                </div>
              ) : (
                <EmptyPlaceholder icon={<BookOpen size={40} />} title="No Active AI Quiz" desc="Watch any video in the Discover tab and click 'Generate AI Knowledge Quiz' to start." />
              )}
            </div>
          </div>
        )}

        {/* ══════ TAB 6: DOWNLOADER ══════ */}
        {activeTab === 'downloader' && (
          <div style={{ flex: 1, padding: 20 }}>
            <div style={{ maxWidth: 800, margin: '0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>📥 Media Downloader Engine</div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{downloadQueue.length} tasks · {downloadQueue.filter(t => t.status === 'completed').length} completed</div>
                </div>
                <button onClick={clearCompletedDownloads} style={{ padding: '6px 14px', fontSize: 11, background: 'none', border: '1px solid var(--border)', color: 'var(--text-tertiary)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Trash2 size={11} /> Clear Completed
                </button>
              </div>
              {downloadQueue.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {downloadQueue.map(task => {
                    const isCompleted   = task.status === 'completed'
                    const isDownloading = task.status === 'downloading'
                    const isFailed      = task.status === 'failed'
                    const isMerge       = (task as any).mergeMode === true
                    const statusColor   = isCompleted ? '#34d399' : isFailed ? '#f87171' : isDownloading ? '#818cf8' : 'rgba(255,255,255,0.4)'
                    const barBg         = isCompleted
                      ? '#34d399'
                      : isFailed
                        ? '#f87171'
                        : 'linear-gradient(90deg, #6366f1, #818cf8)'

                    return (
                      <div key={task.id} style={{
                        background: 'linear-gradient(135deg, rgba(13,13,26,0.98) 0%, rgba(10,10,22,0.95) 100%)',
                        padding: '14px 16px',
                        borderRadius: 12,
                        border: `1px solid ${isCompleted ? 'rgba(52,211,153,0.2)' : isFailed ? 'rgba(248,113,113,0.2)' : 'rgba(255,255,255,0.06)'}`,
                        display: 'flex',
                        gap: 14,
                        alignItems: 'center',
                        boxShadow: isCompleted ? '0 0 0 1px rgba(52,211,153,0.08)' : 'none',
                      }}>
                        {/* Thumbnail */}
                        <img
                          src={task.thumbnail}
                          alt=""
                          style={{ width: 68, height: 48, borderRadius: 7, objectFit: 'cover', flexShrink: 0, border: '1px solid rgba(255,255,255,0.07)' }}
                          onError={e => { (e.target as HTMLImageElement).style.opacity = '0' }}
                        />

                        {/* Details */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {/* Title + badges row */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5, flexWrap: 'wrap' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1, minWidth: 0 }}>
                              {task.title}
                            </div>
                            <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', padding: '2px 7px', borderRadius: 4, background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc', flexShrink: 0 }}>
                              {task.format.toUpperCase()}
                            </span>
                            {task.quality && task.quality !== 'audio' && (
                              <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)', flexShrink: 0 }}>
                                {task.quality}
                              </span>
                            )}
                            {isMerge && (
                              <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)', color: '#34d399', flexShrink: 0 }}>
                                🔀 MERGE
                              </span>
                            )}
                          </div>

                          {/* Meta info row */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: 'rgba(255,255,255,0.3)', marginBottom: 8, flexWrap: 'wrap' }}>
                            <span style={{ color: statusColor, fontWeight: 700 }}>{task.status.toUpperCase()}</span>
                            {(task as any).size  && <span>· {(task as any).size}</span>}
                            {(task as any).speed && isDownloading && <span>· ⚡ {(task as any).speed}</span>}
                            {(task as any).eta   && isDownloading && <span>· ⏱ ETA {(task as any).eta}</span>}
                            {(task as any).formatId && (
                              <span style={{ fontFamily: 'monospace', fontSize: 9, color: 'rgba(255,255,255,0.2)' }}>
                                · {String((task as any).formatId).slice(0, 32)}{String((task as any).formatId).length > 32 ? '…' : ''}
                              </span>
                            )}
                            {(task as any).error && <span style={{ color: '#f87171' }}>· {(task as any).error}</span>}
                          </div>

                          {/* Progress bar */}
                          <div style={{ width: '100%', height: 5, background: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{
                              width: `${task.progress}%`,
                              height: '100%',
                              background: barBg,
                              borderRadius: 3,
                              transition: 'width 0.4s ease',
                              boxShadow: isDownloading ? '0 0 8px rgba(99,102,241,0.5)' : 'none',
                            }} />
                          </div>
                        </div>

                        {/* Progress percent */}
                        <div style={{ fontSize: 13, fontWeight: 800, color: statusColor, flexShrink: 0, minWidth: 38, textAlign: 'right' }}>
                          {task.progress}%
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <EmptyPlaceholder icon={<Download size={40} />} title="Download Queue Empty" desc="Click the download icon on any recommendation card to queue a video or audio file." />
              )}
            </div>
          </div>
        )}

        {/* ══════ TAB 7: VECTOR CACHE ══════ */}
        {activeTab === 'vector-history' && (
          <div style={{ flex: 1, padding: 20 }}>
            <div style={{ maxWidth: 800, margin: '0 auto' }}>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>⚡ Vector Store & AI Cache</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 20 }}>Local embedding cache powering instant re-querying without LLM calls.</div>

              {/* Stats Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
                {[
                  { label: 'Queries Cached', value: vectorStats.total_queries, color: 'var(--accent)', icon: <Brain size={20} /> },
                  { label: 'Indexed Documents', value: vectorStats.total_documents, color: '#34d399', icon: <FileText size={20} /> },
                  { label: 'Embedding Dims', value: `${vectorStats.dimension}d`, color: '#22d3ee', icon: <BarChart3 size={20} /> }
                ].map((stat, i) => (
                  <div key={i} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color }}>
                      {stat.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 22, fontWeight: 800, color: stat.color }}>{stat.value}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{stat.label}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={clearVectorCache}
                  style={{ padding: '8px 14px', fontSize: 11, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', borderRadius: 'var(--radius-md)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Trash2 size={12} /> Clear Vector Cache
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── Modals ─── */}
      <VideoPlayerModal />
      <DownloadModal />
    </div>
  )
}

// ──── Reusable sub-components ─────────────────────────────────────────
function EmptyDiscoverState({ onSearch }: { onSearch: (q: string) => void }) {
  const suggestions = ['React 19 hooks', 'Kubernetes deep dive', 'LLM fine-tuning', 'System design interviews', 'Rust for beginners']
  return (
    <div style={{ padding: 60, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'linear-gradient(135deg, rgba(239,68,68,0.2), rgba(249,115,22,0.2))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Sparkles size={32} color="var(--accent)" />
      </div>
      <div>
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Discover AI-Curated Videos</div>
        <div style={{ fontSize: 13, color: 'var(--text-tertiary)', maxWidth: 420 }}>
          Type a topic or goal in the search bar above, or click a suggestion below to get AI recommendations.
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {suggestions.map(s => (
          <button key={s} onClick={() => onSearch(s)}
            style={{ padding: '7px 14px', fontSize: 12, borderRadius: 'var(--radius-full)', background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)', cursor: 'pointer' }}>
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function EmptyPlaceholder({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-tertiary)', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12, opacity: 0.5 }}>{icon}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 12 }}>{desc}</div>
    </div>
  )
}

const headerBtnStyle: React.CSSProperties = {
  padding: '5px 10px', fontSize: 11, fontWeight: 600, borderRadius: 'var(--radius-md)',
  background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-primary)',
  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap'
}

function badgeStyle(color: string, bg: string): React.CSSProperties {
  return { fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: bg, color, display: 'inline-flex', alignItems: 'center' }
}
