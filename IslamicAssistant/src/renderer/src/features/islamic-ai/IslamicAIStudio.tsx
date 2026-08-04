/**
 * 🕌 Islamic AI Studio — Full-Screen 3-Panel Studio (v2)
 * Fixed: Map-based deduplication, externalStarter tick prop.
 * New: ChatSessionManager in topic nav, QiblaCompass in refs panel,
 *      save-to-workspace button, session title display.
 */

import { useState, useCallback } from 'react'
import { BookOpen, X, Moon, ChevronLeft, ChevronRight, Save, FolderOpen } from 'lucide-react'
import { TopicNavigator } from './TopicNavigator'
import { IslamicAIChat } from './IslamicAIChat'
import { ReferenceCard } from './ReferenceCard'
import { ChatSessionManager } from './ChatSessionManager'
import { QiblaCompass } from './QiblaCompass'
import { useIslamicAIStore, deduplicateRefs, saveSessionToWorkspace } from './islamicAIStore'
import type { IslamicReference } from './islamicAIStore'
import { showToast } from '../../utils/toast'
import './islamic-ai.css'

type LeftTab = 'topics' | 'sessions'

export function IslamicAIStudio() {
  const {
    chatHistory, topicCategory, madhab, prayerTimes,
    activeSessionId, sessions, createSession,
  } = useIslamicAIStore()

  const [selectedRef,   setSelectedRef]   = useState<IslamicReference | null>(null)
  const [navCollapsed,  setNavCollapsed]  = useState(false)
  const [refCollapsed,  setRefCollapsed]  = useState(false)
  const [leftTab,       setLeftTab]       = useState<LeftTab>('topics')
  const [starterQuery,  setStarterQuery]  = useState('')
  const [starterTick,   setStarterTick]   = useState(0)

  // ── Fixed deduplication using Map ─────────────────────────────────────────
  const uniqueRefs = deduplicateRefs(chatHistory.flatMap(m => m.references).filter(Boolean))

  const handleStarterClick = useCallback((text: string) => {
    setStarterQuery(text)
    setStarterTick(t => t + 1)
    setLeftTab('topics') // keep topics open so chat gets focus
  }, [])

  const handleSaveToWorkspace = useCallback(async () => {
    try {
      const { useFileStore } = await import('../../stores/fileStore')
      const wp = useFileStore.getState().workspacePath
      if (!wp) { showToast('Open a workspace folder first', 'warning'); return }

      let sess = sessions.find(s => s.id === activeSessionId)
      if (!sess) sess = createSession()

      const filePath = await saveSessionToWorkspace(wp, sess, chatHistory)
      if (filePath) showToast(`Saved → ${filePath.split(/[\\/]/).pop()}`, 'success')
      else showToast('Save failed — check workspace permissions', 'error')
    } catch { showToast('Could not access workspace', 'error') }
  }, [sessions, activeSessionId, chatHistory, createSession])

  const activeSession = sessions.find(s => s.id === activeSessionId)

  return (
    <div className="islamic-studio">

      {/* ── Left: Topic Navigator + Session Manager ───────────────────────── */}
      {!navCollapsed && (
        <div className="islamic-studio__nav">
          {/* Tab switcher */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
            {(['topics', 'sessions'] as LeftTab[]).map(tab => (
              <button
                key={tab}
                onClick={() => setLeftTab(tab)}
                style={{
                  flex: 1, padding: '8px 0', fontSize: 10, fontWeight: 700,
                  textTransform: 'uppercase', letterSpacing: 0.6,
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: leftTab === tab ? 'var(--islamic-green)' : 'var(--text-tertiary)',
                  borderBottom: leftTab === tab ? '2px solid var(--islamic-green)' : '2px solid transparent',
                  transition: 'color 0.15s',
                }}
              >
                {tab === 'topics' ? '☪️ Topics' : '💬 Sessions'}
              </button>
            ))}
          </div>

          {leftTab === 'topics' ? (
            <TopicNavigator onStarterClick={handleStarterClick} />
          ) : (
            <ChatSessionManager />
          )}
        </div>
      )}

      {/* Nav collapse toggle */}
      <button
        onClick={() => setNavCollapsed(c => !c)}
        title={navCollapsed ? 'Expand panel' : 'Collapse panel'}
        style={collapseButtonStyle('left')}
      >
        {navCollapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      {/* ── Centre: Chat ──────────────────────────────────────────────────── */}
      <div className="islamic-studio__chat">
        {/* Session title bar */}
        {activeSession && (
          <div style={{
            padding: '6px 16px', fontSize: 11, fontWeight: 600,
            color: 'var(--text-secondary)', background: 'var(--bg-secondary)',
            borderBottom: '1px solid var(--border)', display: 'flex',
            alignItems: 'center', gap: 8, flexShrink: 0,
          }}>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeSession.title}
            </span>
            <button onClick={handleSaveToWorkspace} title="Save session to workspace JSON" style={headerBtnStyle}>
              <Save size={12} />
            </button>
          </div>
        )}

        <IslamicAIChat
          onReferenceSelect={(ref) => setSelectedRef(ref)}
          externalStarter={starterTick > 0 ? { query: starterQuery, tick: starterTick } : undefined}
        />
      </div>

      {/* Ref panel collapse toggle */}
      <button
        onClick={() => setRefCollapsed(c => !c)}
        title={refCollapsed ? 'Expand references' : 'Collapse references'}
        style={collapseButtonStyle('right')}
      >
        {refCollapsed ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
      </button>

      {/* ── Right: References Panel ───────────────────────────────────────── */}
      {!refCollapsed && (
        <div className="islamic-studio__refs">
          <div className="ref-panel__header">
            <BookOpen size={12} style={{ color: 'var(--islamic-green)' }} />
            <span>References</span>
            <span style={{ marginLeft: 'auto', fontSize: 10, background: 'var(--islamic-green-muted)', color: 'var(--islamic-green)', padding: '1px 7px', borderRadius: 10, fontWeight: 700 }}>
              {uniqueRefs.length}
            </span>
          </div>

          <div className="ref-panel__body">
            {/* Selected reference — expanded detail */}
            {selectedRef && (
              <div style={{ marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Selected
                  </span>
                  <button onClick={() => setSelectedRef(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center' }}>
                    <X size={11} />
                  </button>
                </div>
                <ReferenceCard reference={selectedRef} compact={false} />
                <div style={{ height: 1, background: 'var(--border)', margin: '10px 0' }} />
              </div>
            )}

            {uniqueRefs.length === 0 ? (
              <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 12 }}>
                <div style={{ fontSize: 28, marginBottom: 8, opacity: 0.5 }}>📚</div>
                References will appear here as you ask questions.
              </div>
            ) : (
              <>
                {/* Quran */}
                {uniqueRefs.filter(r => r.type === 'quran').length > 0 && (
                  <>
                    <RefGroupHeader color="var(--islamic-green)" label="📖 Quran Verses" />
                    {uniqueRefs.filter(r => r.type === 'quran').map((ref, i) => (
                      <div key={i} onClick={() => setSelectedRef(ref)} style={{ cursor: 'pointer' }}>
                        <ReferenceCard reference={ref} compact={true} />
                      </div>
                    ))}
                  </>
                )}
                {/* Hadith */}
                {uniqueRefs.filter(r => r.type === 'hadith').length > 0 && (
                  <>
                    <RefGroupHeader color="var(--islamic-gold)" label="📚 Hadith" mt />
                    {uniqueRefs.filter(r => r.type === 'hadith').map((ref, i) => (
                      <div key={i} onClick={() => setSelectedRef(ref)} style={{ cursor: 'pointer' }}>
                        <ReferenceCard reference={ref} compact={true} />
                      </div>
                    ))}
                  </>
                )}
                {/* Scholar */}
                {uniqueRefs.filter(r => r.type === 'scholar').length > 0 && (
                  <>
                    <RefGroupHeader color="var(--islamic-teal)" label="🎓 Scholars" mt />
                    {uniqueRefs.filter(r => r.type === 'scholar').map((ref, i) => (
                      <div key={i} onClick={() => setSelectedRef(ref)} style={{ cursor: 'pointer' }}>
                        <ReferenceCard reference={ref} compact={true} />
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </div>

          {/* Qibla compass */}
          {prayerTimes?.qiblaDirection != null && prayerTimes.qiblaDirection > 0 && (
            <div style={{ borderTop: '1px solid var(--border)', padding: '12px', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                🧭 Qibla Direction
              </div>
              <QiblaCompass size={110} />
            </div>
          )}

          {/* Prayer times quick view */}
          {prayerTimes && (
            <div style={{ borderTop: '1px solid var(--border)', padding: '10px 12px', flexShrink: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
                🕐 {prayerTimes.city}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 8px', fontSize: 11 }}>
                {(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).map(name => (
                  <div key={name} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{name}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                      {((prayerTimes as any)[name.toLowerCase()] || '—').replace(/\s*\(.*\)/, '')}
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 5, fontSize: 10, color: 'var(--islamic-gold)', fontWeight: 600 }}>
                {prayerTimes.hijriDate}
              </div>
            </div>
          )}

          {/* Footer */}
          <div style={{ borderTop: '1px solid var(--border)', padding: '7px 12px', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Moon size={11} style={{ color: 'var(--islamic-green)' }} />
            <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
              {topicCategory.charAt(0).toUpperCase() + topicCategory.slice(1)}
              {madhab !== 'all' ? ` · ${madhab.charAt(0).toUpperCase() + madhab.slice(1)}` : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

function RefGroupHeader({ color, label, mt }: { color: string; label: string; mt?: boolean }) {
  return (
    <div style={{ fontSize: 10, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, marginTop: mt ? 10 : 0 }}>
      {label}
    </div>
  )
}

function collapseButtonStyle(side: 'left' | 'right'): React.CSSProperties {
  return {
    width: 12, flexShrink: 0, background: 'var(--bg-secondary)', border: 'none',
    borderLeft:  side === 'right' ? '1px solid var(--border)' : 'none',
    borderRight: side === 'left'  ? '1px solid var(--border)' : 'none',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: 'var(--text-tertiary)', padding: 0, height: '100%',
  }
}

const headerBtnStyle: React.CSSProperties = {
  background: 'none', border: 'none', cursor: 'pointer',
  color: 'var(--text-tertiary)', padding: '3px 5px',
  borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center',
}
