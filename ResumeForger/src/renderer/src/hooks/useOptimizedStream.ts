/**
 * 🚀 useOptimizedStream Hook — Production-grade streaming with diff-based updates
 * Ported from frontend/src/hooks/useOptimizedStream.js → TypeScript
 * Eliminates cursor jumping and UI lag via smart buffering + Monaco diff edits
 */

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { SmartBuffer, CodeAwareBuffer, CursorManager, createHybridUpdate } from '../utils/smartBuffer'
import { computeCharDiff, createMonacoEdit } from '../utils/diffStream'
import { parseSSEData, SSEBuffer, type SSEEvent } from '../utils/streamingParser'
import { devAPI } from '../services/apiClient'
import { showToast } from '../utils/toast'
import { AI_CONFIG } from '../utils/config'

// Retry configuration
const RETRY_CONFIG = { maxRetries: 3, baseDelay: 1000, maxDelay: 10000 }
const getRetryDelay = (attempt: number) => Math.min(RETRY_CONFIG.baseDelay * Math.pow(2, attempt), RETRY_CONFIG.maxDelay)

interface StreamConfig {
  sessionId: string
  flavor: string
  message: string
  model?: string
  useMultiAgent?: boolean
  onToken?: (token: string) => void
  onThought?: (event: SSEEvent) => void
  onIntent?: (event: SSEEvent) => void
  onError?: (err: Error) => void
  onComplete?: (content: string) => void
}

interface StreamOptions {
  targetFps?: number
  minChunkSize?: number
  maxChunkSize?: number
}

export const useOptimizedStream = (options: StreamOptions = {}) => {
  const [isStreaming, setIsStreaming] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [content, setContent] = useState('')
  const [progress, setProgress] = useState({ received: 0, total: 0 })
  const [error, setError] = useState<Error | null>(null)

  const abortControllerRef = useRef<AbortController | null>(null)
  const retryCountRef = useRef(0)
  const lastContentRef = useRef('')
  const editorRef = useRef<any>(null)
  const cursorManagerRef = useRef(new CursorManager())
  const sseBufferRef = useRef(new SSEBuffer())

  const bufferRef = useRef(new CodeAwareBuffer({
    targetFps: options.targetFps || 60,
    minChunkSize: options.minChunkSize || 10,
    maxChunkSize: options.maxChunkSize || 5000,
  }))

  const updateContent = useMemo(() =>
    createHybridUpdate(setContent, { throttleDelay: 16, debounceDelay: 100 }),
    []
  )

  const setEditor = useCallback((editor: any) => { editorRef.current = editor }, [])

  const applyDiffToEditor = useCallback((oldText: string, newText: string) => {
    const editor = editorRef.current
    if (!editor || !oldText) { updateContent(newText); return }

    const model = editor.getModel()
    if (!model) { updateContent(newText); return }

    const position = editor.getPosition()
    const diff = computeCharDiff(oldText, newText)
    if (!diff) return

    const edit = createMonacoEdit(model, oldText, newText)
    if (!edit) { updateContent(newText); return }

    editor.executeEdits('stream', [{
      identifier: { major: 1, minor: 1 },
      range: edit.range,
      text: edit.text,
      forceMoveMarkers: false,
    }])

    const newOffset = diff.start + diff.inserted.length
    const newPosition = model.getPositionAt(newOffset)
    if (position && position.lineNumber === edit.range.endLineNumber) {
      editor.setPosition(newPosition)
    }
  }, [updateContent])

  const processChunk = useCallback((chunk: string) => {
    const newContent = lastContentRef.current + chunk
    applyDiffToEditor(lastContentRef.current, newContent)
    lastContentRef.current = newContent
    setProgress(prev => ({ ...prev, received: newContent.length }))
  }, [applyDiffToEditor])

  useEffect(() => {
    const buffer = bufferRef.current
    buffer.onFlush((flushedContent: string) => processChunk(flushedContent))
    return () => { buffer.clear() }
  }, [processChunk])

  const startStream = useCallback(async (streamConfig: StreamConfig) => {
    const { sessionId, message, model = AI_CONFIG.DEFAULT_MODEL, useMultiAgent = false, onToken, onThought, onIntent, onError, onComplete } = streamConfig

    if (!sessionId) { const err = new Error('No active session'); setError(err); onError?.(err); return }

    setIsStreaming(true)
    setIsConnected(true)
    setError(null)
    setContent('')
    lastContentRef.current = ''
    retryCountRef.current = 0
    sseBufferRef.current.clear()
    bufferRef.current.clear()

    const attemptStream = async () => {
      try {
        abortControllerRef.current = new AbortController()
        const apiMethod = useMultiAgent ? devAPI.chatMultiAgent : devAPI.chat
        const response = await apiMethod(sessionId, message, model)

        if (!response.body) throw new Error('No response body')

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          if (abortControllerRef.current?.signal.aborted) break
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })

          let eventEndIndex: number
          while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
            const eventBlock = buffer.slice(0, eventEndIndex)
            buffer = buffer.slice(eventEndIndex + 2)

            for (const line of eventBlock.split('\n')) {
              const event = parseSSEData(line)
              if (!event) continue

              switch (event.type) {
                case 'intent_detected': onIntent?.(event); break
                case 'thought': onThought?.(event); break
                case 'token':
                  bufferRef.current.push(event.content || '')
                  onToken?.(event.content || '')
                  break
                case 'error': throw new Error(event.content || 'Stream error')
                case 'progress':
                  if (event.total) setProgress({ received: event.received || 0, total: event.total })
                  break
              }
            }
          }
        }

        // Flush remaining
        if (buffer.trim()) {
          for (const line of buffer.split('\n')) {
            const event = parseSSEData(line)
            if (event?.type === 'token') {
              bufferRef.current.push(event.content || '')
              onToken?.(event.content || '')
            }
          }
        }

        bufferRef.current.drain()
        retryCountRef.current = 0
        setIsStreaming(false)
        setIsConnected(false)
        onComplete?.(lastContentRef.current)
      } catch (err: any) {
        if (err.name === 'AbortError') {
          setIsStreaming(false); setIsConnected(false)
          showToast('Generation stopped', 'info')
          return
        }

        if (retryCountRef.current < RETRY_CONFIG.maxRetries) {
          retryCountRef.current++
          const delay = getRetryDelay(retryCountRef.current)
          showToast(`Connection lost. Retrying in ${delay / 1000}s... (${retryCountRef.current}/${RETRY_CONFIG.maxRetries})`, 'warning')
          setTimeout(attemptStream, delay)
          return
        }

        setError(err); setIsStreaming(false); setIsConnected(false)
        onError?.(err)
        showToast(err.message || 'Streaming failed', 'error')
      }
    }

    attemptStream()
  }, [])

  const cancelStream = useCallback(() => {
    abortControllerRef.current?.abort()
    bufferRef.current.clear()
    sseBufferRef.current.clear()
    setIsStreaming(false)
    setIsConnected(false)
  }, [])

  const pauseStream = useCallback(async () => { if (isStreaming) setIsPaused(true) }, [isStreaming])
  const resumeStream = useCallback(async () => { if (isStreaming) setIsPaused(false) }, [isStreaming])

  useEffect(() => {
    return () => { cancelStream(); cursorManagerRef.current.clearAll() }
  }, [cancelStream])

  return {
    isStreaming, isConnected, isPaused, content, progress, error,
    startStream, cancelStream, pauseStream, resumeStream, setEditor,
    editorRef,
  }
}

export default useOptimizedStream
