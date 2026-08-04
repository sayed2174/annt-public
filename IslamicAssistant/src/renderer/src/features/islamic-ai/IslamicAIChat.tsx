/**
 * 🕌 Islamic AI Chat — Fixed & Enhanced
 * Fixes: AbortController wired, double-commit guard, RAF-debounced streaming,
 *        starter tick prop, multi-turn history passed to API.
 */

import { useState, useRef, useEffect, useCallback, useMemo, KeyboardEvent } from 'react'
import { Send, Copy, Download, RefreshCw, BookOpen, Square } from 'lucide-react'
import { useIslamicAIStore } from './islamicAIStore'
import { streamIslamicAnswer } from './islamicAIApi'
import { ReferenceCard } from './ReferenceCard'
import { showToast } from '../../utils/toast'
import type { IslamicReference } from './islamicAIStore'

// ── Citation chip renderer ─────────────────────────────────────────────────────

function CitationChips({ text }: { text: string }) {
  const parts = useMemo(() => {
    const result: React.ReactNode[] = []
    const regex = /(\[Quran\s+\d+:\d+\]|\[Hadith:\s*[^\]]+\])/g
    let last = 0, match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      if (match.index > last) result.push(<span key={`t-${match.index}`}>{text.slice(last, match.index)}</span>)
      const chip = match[0]
      const isQ  = chip.startsWith('[Quran')
      result.push(
        <span key={`c-${match.index}`} className={`islamic-cite-chip${isQ ? ' islamic-cite-chip--quran' : ''}`} title={chip}>
          {isQ ? '📖' : '📚'} {chip.slice(1, -1)}
        </span>
      )
      last = match.index + chip.length
    }
    if (last < text.length) result.push(<span key="t-end">{text.slice(last)}</span>)
    return result
  }, [text])
  return <>{parts}</>
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface IslamicAIChatProps {
  onReferenceSelect?: (ref: IslamicReference) => void
  /** Pass { query, tick } instead of bare string so same query can be repeated */
  externalStarter?: { query: string; tick: number }
}

export function IslamicAIChat({ onReferenceSelect, externalStarter }: IslamicAIChatProps) {
  const {
    chatHistory, query, topicCategory, madhab, selectedModel, quranTranslator,
    isStreaming, streamingContent, streamingReferences,
    setQuery, setIsStreaming, appendStreamingContent, addStreamingReference,
    resetStreaming, commitStreamingMessage, addUserMessage,
  } = useIslamicAIStore()

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef       = useRef<HTMLTextAreaElement>(null)

  // Abort controller for the current stream
  const abortCtrlRef   = useRef<AbortController | null>(null)
  // Guard against double-commit race (onDone fires after handleStop)
  const committingRef  = useRef(false)
  // RAF buffer: accumulate tokens between animation frames
  const tokenBufRef    = useRef('')
  const rafRef         = useRef<number | null>(null)

  // Scroll to bottom on new messages or streaming
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory.length, streamingContent.length])

  // Handle external starter (tick ensures same query string re-fires)
  const lastStarterTick = useRef(0)
  useEffect(() => {
    if (!externalStarter) return
    if (externalStarter.tick === lastStarterTick.current) return
    lastStarterTick.current = externalStarter.tick
    setQuery(externalStarter.query)
    inputRef.current?.focus()
  }, [externalStarter?.tick]) // eslint-disable-line react-hooks/exhaustive-deps

  // RAF flush: batches tokens to ~60fps
  const flushTokenBuffer = useCallback(() => {
    if (tokenBufRef.current) {
      appendStreamingContent(tokenBufRef.current)
      tokenBufRef.current = ''
    }
    rafRef.current = null
  }, [appendStreamingContent])

  const handleSend = useCallback(async () => {
    const trimmed = query.trim()
    if (!trimmed || isStreaming) return

    addUserMessage(trimmed)
    setIsStreaming(true)
    committingRef.current = false

    // Fresh AbortController for this stream
    abortCtrlRef.current = new AbortController()
    const signal = abortCtrlRef.current.signal

    // Snapshot history BEFORE addUserMessage mutates the store
    const historyForContext = useIslamicAIStore.getState().chatHistory.slice(0, -1)

    await streamIslamicAnswer(
      trimmed,
      historyForContext,
      topicCategory,
      madhab,
      selectedModel,
      quranTranslator,
      {
        onToken: (token) => {
          if (signal.aborted) return
          // Buffer tokens, flush via RAF for smooth 60fps rendering
          tokenBufRef.current += token
          if (!rafRef.current) {
            rafRef.current = requestAnimationFrame(flushTokenBuffer)
          }
        },
        onReference: (ref) => {
          if (signal.aborted) return
          addStreamingReference(ref)
          onReferenceSelect?.(ref)
        },
        onDone: () => {
          // Flush remaining buffered tokens before committing
          if (tokenBufRef.current) { appendStreamingContent(tokenBufRef.current); tokenBufRef.current = '' }
          if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
          if (!committingRef.current) {
            committingRef.current = true
            commitStreamingMessage()
          }
        },
        onError: (err) => {
          if (tokenBufRef.current) { appendStreamingContent(tokenBufRef.current); tokenBufRef.current = '' }
          if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
          showToast(err, 'error')
          resetStreaming()
        },
      },
      signal
    )
  }, [query, isStreaming, topicCategory, madhab, selectedModel, quranTranslator,
      addUserMessage, setIsStreaming, appendStreamingContent, addStreamingReference,
      resetStreaming, commitStreamingMessage, flushTokenBuffer, onReferenceSelect])

  const handleStop = useCallback(() => {
    abortCtrlRef.current?.abort()
    // Flush buffer then commit
    if (tokenBufRef.current) { appendStreamingContent(tokenBufRef.current); tokenBufRef.current = '' }
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    if (!committingRef.current) {
      committingRef.current = true
      commitStreamingMessage()
    }
    showToast('Response stopped', 'info')
  }, [appendStreamingContent, commitStreamingMessage])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content)
    showToast('Copied', 'success')
  }

  const exportChat = () => {
    const lines = ['# Islamic AI Chat Export\n']
    chatHistory.forEach(m => {
      lines.push(`## ${m.role === 'user' ? 'Question' : 'Answer'} (${m.topicCategory})\n`)
      lines.push(m.content + '\n')
      if (m.references.length > 0) {
        lines.push('\n### References\n')
        m.references.forEach(r => {
          if (r.type === 'quran')       lines.push(`- Quran ${r.surah}:${r.ayah} — ${r.surahName}: "${r.translation}"\n`)
          else if (r.type === 'hadith') lines.push(`- ${r.collection} #${r.hadithNumber} [${r.grade}]\n`)
          else                          lines.push(`- ${r.scholarName}: "${r.quote}" — ${r.sourceBook}\n`)
        })
      }
      lines.push('\n---\n')
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = `islamic-ai-chat-${Date.now()}.md`; a.click()
    URL.revokeObjectURL(url)
    showToast('Chat exported!', 'success')
  }

  const isEmpty = chatHistory.length === 0 && !isStreaming

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

      {/* Header */}
      <div className="islamic-chat__header">
        <BookOpen size={15} style={{ color: 'var(--islamic-green)' }} />
        <span className="islamic-chat__title">Islamic AI Assistant</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {chatHistory.length > 0 && (
            <button onClick={exportChat} title="Export chat as Markdown" style={headerBtnStyle}>
              <Download size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="islamic-chat__messages">
        {isEmpty ? (
          <div className="islamic-chat__empty">
            <div className="islamic-chat__empty-icon">☪️</div>
            <div className="bismillah-header" style={{ fontSize: 24, color: 'var(--islamic-gold)' }}>
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </div>
            <div className="islamic-chat__empty-title">Islamic AI Assistant</div>
            <div className="islamic-chat__empty-desc">
              Ask any Islamic question. Every answer is grounded in the Quran and authentic Hadith.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 8 }}>
              {['What are the 5 pillars of Islam?', 'Explain Surah Al-Fatiha', 'What is Tawhid?'].map(s => (
                <button key={s} onClick={() => { setQuery(s); inputRef.current?.focus() }}
                  style={{ padding: '6px 12px', background: 'var(--islamic-green-muted)', border: '1px solid rgba(21,128,61,0.25)', borderRadius: 20, fontSize: 11, color: 'var(--islamic-green)', cursor: 'pointer', fontWeight: 600 }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {chatHistory.map(msg => (
              <div key={msg.id} className={`islamic-msg ${msg.role === 'user' ? 'islamic-msg--user' : 'islamic-msg--assistant'}`}>
                <div className="islamic-msg__bubble">
                  {msg.role === 'user' ? (
                    <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                      <CitationChips text={msg.content} />
                    </div>
                  )}
                </div>

                {msg.role === 'assistant' && msg.references.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    {msg.references.slice(0, 3).map((ref, i) => (
                      <div key={i} onClick={() => onReferenceSelect?.(ref)} style={{ cursor: 'pointer' }}>
                        <ReferenceCard reference={ref} compact={true} />
                      </div>
                    ))}
                    {msg.references.length > 3 && (
                      <span style={{ fontSize: 10, color: 'var(--text-tertiary)', padding: '0 4px' }}>
                        +{msg.references.length - 3} more in references panel →
                      </span>
                    )}
                  </div>
                )}

                <div className="islamic-msg__meta">
                  <span>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                  {msg.role === 'assistant' && (
                    <button onClick={() => copyMessage(msg.content)} style={metaBtnStyle} title="Copy"><Copy size={10} /></button>
                  )}
                </div>
              </div>
            ))}

            {/* Live streaming message */}
            {isStreaming && (
              <div className="islamic-msg islamic-msg--assistant">
                <div className="islamic-msg__bubble">
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                    {streamingContent
                      ? <CitationChips text={streamingContent} />
                      : <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>Seeking knowledge…</span>
                    }
                    <span className="islamic-stream-cursor" />
                  </div>
                </div>
                {streamingReferences.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    {streamingReferences.slice(0, 2).map((ref, i) => (
                      <ReferenceCard key={i} reference={ref} compact={true} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="islamic-chat__input-area">
        <div className="islamic-chat__input-row">
          <textarea
            ref={inputRef}
            className="islamic-chat__input"
            placeholder="Ask an Islamic question… (Enter to send, Shift+Enter for newline)"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            rows={1}
          />
          {isStreaming ? (
            <button className="islamic-chat__send-btn" onClick={handleStop} title="Stop generation" style={{ background: 'var(--error)' }}>
              <Square size={14} />
            </button>
          ) : (
            <button className="islamic-chat__send-btn" onClick={handleSend} disabled={!query.trim()} title="Send (Enter)">
              <Send size={15} />
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, fontSize: 10, color: 'var(--text-tertiary)', alignItems: 'center' }}>
          <span className="islamic-badge islamic-badge--green">✓ Quran + Hadith grounded</span>
          <span className="islamic-badge islamic-badge--teal">Multi-turn context</span>
          {madhab !== 'all' && (
            <span className="islamic-badge islamic-badge--gold">{madhab.charAt(0).toUpperCase() + madhab.slice(1)}</span>
          )}
        </div>
      </div>
    </div>
  )
}

const headerBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: '4px 6px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center' }
const metaBtnStyle: React.CSSProperties   = { background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2, display: 'flex', alignItems: 'center' }
