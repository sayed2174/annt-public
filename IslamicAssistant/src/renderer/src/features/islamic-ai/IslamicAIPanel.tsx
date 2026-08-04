/**
 * 🕌 Islamic AI Panel — Sidebar Control Panel
 * Styled exactly like ResumeForgerPanel and AgentPrepPanel.
 * Opens the Islamic AI Studio as a full-screen editor tab.
 */

import { useState, useEffect } from 'react'
import { Sparkles, Sliders, BookOpen, RefreshCw, Moon } from 'lucide-react'
import { ModelManagerModal } from '../ai-chat/ModelManagerModal'
import { useIslamicAIStore, TopicCategory, Madhab } from './islamicAIStore'
import { useAIStore } from '../../stores/aiStore'
import { useEditorStore } from '../../stores/editorStore'
import { showToast } from '../../utils/toast'
import { PrayerTimesWidget } from './PrayerTimesWidget'
import './islamic-ai.css'

const TOPIC_OPTIONS: { value: TopicCategory; label: string; emoji: string }[] = [
  { value: 'general',  label: 'General Islam',    emoji: '☪️' },
  { value: 'aqeedah', label: 'Aqeedah (Creed)',   emoji: '🌟' },
  { value: 'fiqh',    label: 'Fiqh (Jurisprudence)', emoji: '⚖️' },
  { value: 'seerah',  label: 'Seerah (Prophet\'s Life)', emoji: '📜' },
  { value: 'tafseer', label: 'Tafseer (Quranic Exegesis)', emoji: '📖' },
  { value: 'hadith',  label: 'Hadith Sciences',   emoji: '📚' },
  { value: 'ethics',  label: 'Ethics (Akhlaq)',    emoji: '🌸' },
  { value: 'dua',     label: 'Du\'a & Dhikr',      emoji: '🤲' },
  { value: 'history', label: 'Islamic History',    emoji: '🏛️' },
]

const MADHAB_OPTIONS: { value: Madhab; label: string }[] = [
  { value: 'all',     label: 'All Schools (Comparative)' },
  { value: 'hanafi',  label: 'Hanafi' },
  { value: 'maliki',  label: 'Maliki' },
  { value: 'shafii',  label: 'Shafi\'i' },
  { value: 'hanbali', label: 'Hanbali' },
]

export function IslamicAIPanel() {
  const [showModelManager, setShowModelManager] = useState(false)

  const {
    topicCategory, madhab, selectedModel,
    chatHistory, quranTranslator,
    setTopicCategory, setMadhab, setSelectedModel, setQuranTranslator, clearHistory,
  } = useIslamicAIStore()

  const { availableModels: liveModels } = useAIStore()
  const { addTab } = useEditorStore()

  // Default to first available model on mount
  useEffect(() => {
    if (liveModels.length > 0 && !liveModels.find(m => m.id === selectedModel)) {
      setSelectedModel(liveModels[0].id)
    }
  }, [liveModels, selectedModel, setSelectedModel])

  const handleLaunchStudio = () => {
    addTab({
      path: 'islamic-ai-studio',
      name: 'Islamic AI Assistant',
      extension: 'islamicai',
      content: '',
      language: 'plaintext',
    })
    showToast('Islamic AI Assistant opened!', 'success')
  }

  const handleClearHistory = () => {
    if (!window.confirm('Clear all chat history?')) return
    clearHistory()
    showToast('Chat history cleared', 'info')
  }

  const modelsToUse = liveModels.length > 0 ? liveModels : [{ id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', provider: 'Google' }]

  return (
    <div className="islamic-ai-panel">
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}

      {/* Header */}
      <div className="islamic-ai-panel__header">
        <div className="islamic-ai-panel__icon">
          <Moon size={14} />
        </div>
        <span className="islamic-ai-panel__title">Islamic AI Assistant</span>
      </div>

      {/* Body */}
      <div className="islamic-ai-panel__body">

        {/* Launch Studio Button */}
        <button className="islamic-launch-btn" onClick={handleLaunchStudio}>
          <Sparkles size={14} />
          <span>LAUNCH ISLAMIC AI STUDIO</span>
        </button>

        {/* Topic Category */}
        <div style={{ flexShrink: 0 }}>
          <label className="islamic-label">TOPIC CATEGORY</label>
          <select
            className="islamic-select"
            value={topicCategory}
            onChange={e => setTopicCategory(e.target.value as TopicCategory)}
          >
            {TOPIC_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.emoji} {o.label}</option>
            ))}
          </select>
        </div>

        {/* Madhab Selection */}
        <div style={{ flexShrink: 0 }}>
          <label className="islamic-label">MADHAB (SCHOOL OF JURISPRUDENCE)</label>
          <select
            className="islamic-select"
            value={madhab}
            onChange={e => setMadhab(e.target.value as Madhab)}
          >
            {MADHAB_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* AI Model */}
        <div style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
            <label className="islamic-label" style={{ marginBottom: 0 }}>AI MODEL</label>
            <button
              onClick={() => setShowModelManager(true)}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Sliders size={11} /> Manage
            </button>
          </div>
          <select
            className="islamic-select"
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
          >
            {modelsToUse.map(m => (
              <option key={m.id} value={m.id}>{m.name || m.id}</option>
            ))}
          </select>
        </div>

        {/* Quran Translator */}
        <div style={{ flexShrink: 0 }}>
          <label className="islamic-label">QURAN TRANSLATION</label>
          <select
            className="islamic-select"
            value={quranTranslator}
            onChange={e => setQuranTranslator(e.target.value)}
          >
            <option value="en.sahih">Sahih International</option>
            <option value="en.yusufali">Yusuf Ali</option>
            <option value="en.pickthall">Pickthall</option>
            <option value="en.asad">Muhammad Asad</option>
            <option value="en.maududi">Maududi (Tafhim)</option>
          </select>
        </div>

        {/* Stats */}
        <div className="islamic-info-card">
          <div className="islamic-info-card__title">Session Summary</div>
          <div className="islamic-info-card__row">
            <span>Messages:</span>
            <span className="islamic-info-card__value">{chatHistory.length}</span>
          </div>
          <div className="islamic-info-card__row">
            <span>Active Topic:</span>
            <span className="islamic-info-card__value">
              {TOPIC_OPTIONS.find(o => o.value === topicCategory)?.label || 'General'}
            </span>
          </div>
          <div className="islamic-info-card__row">
            <span>Madhab:</span>
            <span className="islamic-info-card__value">
              {MADHAB_OPTIONS.find(o => o.value === madhab)?.label || 'All'}
            </span>
          </div>
        </div>

        {/* Quick Actions */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            onClick={handleLaunchStudio}
            style={{
              flex: 1, padding: '7px 10px',
              background: 'var(--islamic-green-muted)', border: '1px solid rgba(21,128,61,0.3)',
              borderRadius: 'var(--radius-md)', fontSize: 11, color: 'var(--islamic-green)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontWeight: 600
            }}
          >
            <BookOpen size={12} /> Open Studio
          </button>
          <button
            onClick={handleClearHistory}
            disabled={chatHistory.length === 0}
            style={{
              flex: 1, padding: '7px 10px',
              background: 'transparent', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', fontSize: 11, color: 'var(--error)',
              cursor: chatHistory.length > 0 ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontWeight: 600,
              opacity: chatHistory.length === 0 ? 0.4 : 1
            }}
          >
            <RefreshCw size={12} /> Clear
          </button>
        </div>

        {/* Prayer Times */}
        <PrayerTimesWidget />

        {/* Authenticity disclaimer */}
        <div style={{
          background: 'var(--islamic-green-muted)',
          border: '1px solid rgba(21,128,61,0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '10px 12px',
          flexShrink: 0,
        }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--islamic-green)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            ✓ Authenticity Guarantee
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
            Every answer is grounded in Quran verses and authenticated Hadith. 
            Speculative rulings are clearly labelled. Scholarly opinions are attributed to their source.
          </p>
        </div>

      </div>
    </div>
  )
}
