/**
 * 🕌 Topic Navigator — Left panel topic tree for Islamic AI Studio
 */

import { useState } from 'react'
import { ChevronRight, ChevronDown } from 'lucide-react'
import { useIslamicAIStore, TopicCategory } from './islamicAIStore'
import { TOPIC_STARTERS } from './islamicAIApi'

interface TopicEntry {
  value: TopicCategory
  label: string
  emoji: string
  description: string
}

const TOPICS: TopicEntry[] = [
  { value: 'general',  emoji: '☪️',  label: 'General Islam',           description: 'Core beliefs and practices' },
  { value: 'aqeedah', emoji: '🌟',  label: 'Aqeedah',                 description: 'Islamic creed and theology' },
  { value: 'fiqh',    emoji: '⚖️',  label: 'Fiqh',                    description: 'Islamic jurisprudence' },
  { value: 'seerah',  emoji: '📜',  label: 'Seerah',                   description: 'Life of the Prophet ﷺ' },
  { value: 'tafseer', emoji: '📖',  label: 'Tafseer',                  description: 'Quranic exegesis' },
  { value: 'hadith',  emoji: '📚',  label: 'Hadith',                   description: 'Prophetic traditions' },
  { value: 'ethics',  emoji: '🌸',  label: 'Ethics (Akhlaq)',           description: 'Islamic character' },
  { value: 'dua',     emoji: '🤲',  label: "Du'a & Dhikr",             description: 'Supplication & remembrance' },
  { value: 'history', emoji: '🏛️',  label: 'Islamic History',          description: 'Civilisation & scholars' },
]

interface TopicNavigatorProps {
  onStarterClick: (text: string) => void
}

export function TopicNavigator({ onStarterClick }: TopicNavigatorProps) {
  const { topicCategory, setTopicCategory, setActiveTopicPath } = useIslamicAIStore()
  const [expandedTopic, setExpandedTopic] = useState<TopicCategory | null>(topicCategory)

  const handleTopicClick = (t: TopicEntry) => {
    setTopicCategory(t.value)
    setActiveTopicPath([t.label])
    setExpandedTopic(expandedTopic === t.value ? null : t.value)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="topic-nav__header">Topics</div>

      <div className="topic-nav__body">
        {/* Bismillah */}
        <div className="bismillah-header" style={{ fontSize: 16, padding: '10px 8px 8px', borderBottom: '1px solid var(--border)' }}>
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>

        {TOPICS.map(t => {
          const isActive = topicCategory === t.value
          const isExpanded = expandedTopic === t.value
          const starters = TOPIC_STARTERS[t.value] || []

          return (
            <div key={t.value}>
              <div
                className={`topic-nav__item ${isActive ? 'topic-nav__item--active' : ''}`}
                onClick={() => handleTopicClick(t)}
                title={t.description}
              >
                <span className="topic-nav__icon">{t.emoji}</span>
                <span style={{ flex: 1, fontSize: 12 }}>{t.label}</span>
                {starters.length > 0 && (
                  isExpanded
                    ? <ChevronDown size={11} style={{ opacity: 0.5, flexShrink: 0 }} />
                    : <ChevronRight size={11} style={{ opacity: 0.5, flexShrink: 0 }} />
                )}
              </div>

              {isExpanded && starters.length > 0 && (
                <div className="topic-nav__starters">
                  {starters.map((s, i) => (
                    <div
                      key={i}
                      className="topic-nav__starter"
                      onClick={() => onStarterClick(s)}
                      title={s}
                    >
                      {s}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
