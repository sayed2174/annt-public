/**
 * 🔀 LLM Proxy Dashboard
 * Content Recommendation AI
 *
 * Full dashboard migrated from ollama_proxy_for_oom.py CLI TUI.
 * Features:
 *  - Start / Stop real Axum HTTP server (Tauri Rust backend)
 *  - Per-provider key vaults with add / reveal / copy / remove / purge
 *  - Per-provider base URL editor with live connectivity test
 *  - Port configuration
 *  - Live real-time log console with colour-coded levels, auto-scroll, pause
 *  - Overview stats panel
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Server, Key, RotateCcw, Trash2, Plus, Eye, EyeOff,
  ChevronDown, ChevronRight, Activity, Globe, Zap,
  AlertCircle, Clock, Copy, X, RefreshCw, Shield,
  Network, Wifi, WifiOff, Play, Square, PauseCircle,
  PlayCircle, CheckCircle, Download, Upload, FileJson
} from 'lucide-react'
import { useLLMProxyStore, type ProviderId } from '../../stores/llmProxyStore'
import { showToast } from '../../utils/toast'

// ─── Provider metadata ────────────────────────────────────────────────────────

const PROVIDER_META: Record<ProviderId, { label: string; color: string; icon: string; defaultUrl: string }> = {
  ollama:     { label: 'Ollama',      color: '#22c55e', icon: '🦙', defaultUrl: 'https://ollama.com' },
  openrouter: { label: 'OpenRouter',  color: '#6366f1', icon: '🔀', defaultUrl: 'https://openrouter.ai' },
  mistral:    { label: 'Mistral AI',  color: '#f59e0b', icon: '🌪️', defaultUrl: 'https://api.mistral.ai' },
}

const PROVIDERS: ProviderId[] = ['ollama', 'openrouter', 'mistral']

// ─── Shared micro-components ──────────────────────────────────────────────────

function Section({
  title, icon: Icon, children, defaultOpen = true, badge, accent
}: {
  title: string; icon: any; children: React.ReactNode
  defaultOpen?: boolean; badge?: string | number; accent?: string
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      <button onClick={() => setOpen(o => !o)} style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 8,
        padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer',
        color: 'var(--text-primary)', fontSize: 12, fontWeight: 600,
      }}>
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        <Icon size={14} style={{ color: accent || 'var(--accent)', flexShrink: 0 }} />
        <span style={{ flex: 1, textAlign: 'left' }}>{title}</span>
        {badge !== undefined && (
          <span style={{
            fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 9999,
            background: 'var(--accent-muted)', color: 'var(--accent)',
          }}>{badge}</span>
        )}
      </button>
      {open && <div style={{ padding: '0 14px 12px' }}>{children}</div>}
    </div>
  )
}

function Row({ label, children, desc }: { label: string; children: React.ReactNode; desc?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '7px 0', borderBottom: '1px solid rgba(255,255,255,0.03)', gap: 3 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', flexShrink: 0 }}>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{children}</div>
      </div>
      {desc && <span style={{ fontSize: 10, color: 'var(--text-secondary)', opacity: 0.65, lineHeight: 1.4 }}>{desc}</span>}
    </div>
  )
}

function StatusDot({ ok, pulse }: { ok?: boolean | null; pulse?: boolean }) {
  const color = ok === true ? '#22c55e' : ok === false ? '#ef4444' : '#94a3b8'
  return (
    <span style={{
      display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0,
      boxShadow: pulse && ok ? `0 0 6px ${color}` : undefined,
    }} />
  )
}

// ─── Token vault row ──────────────────────────────────────────────────────────

function TokenRow({ token, isActive, onRemove }: { token: string; isActive: boolean; onRemove: () => void }) {
  const [reveal, setReveal] = useState(false)
  const masked = token.length > 10
    ? `${token.slice(0, 6)}${'•'.repeat(Math.min(token.length - 10, 18))}${token.slice(-4)}`
    : '••••••••'

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 6, marginBottom: 4,
      background: isActive ? 'rgba(99,102,241,0.08)' : 'var(--bg-tertiary)',
      border: `1px solid ${isActive ? 'rgba(99,102,241,0.3)' : 'var(--border)'}`,
    }}>
      {isActive && <Zap size={10} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
      <span style={{ flex: 1, fontSize: 11, fontFamily: 'monospace', color: 'var(--text-primary)', wordBreak: 'break-all' }}>
        {reveal ? token : masked}
      </span>
      <button onClick={() => setReveal(r => !r)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 2, display: 'flex' }}>
        {reveal ? <EyeOff size={11} /> : <Eye size={11} />}
      </button>
      <button onClick={() => { navigator.clipboard?.writeText(token); showToast('Copied', 'success') }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: 2, display: 'flex' }}>
        <Copy size={11} />
      </button>
      <button onClick={onRemove} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: 2, display: 'flex' }}>
        <X size={11} />
      </button>
    </div>
  )
}

// ─── Provider section ─────────────────────────────────────────────────────────

function ProviderSection({ id }: { id: ProviderId }) {
  const meta = PROVIDER_META[id]
  const store = useLLMProxyStore()
  const provider = store.config.providers[id]

  const [tokenInput, setTokenInput] = useState('')
  const [urlInput, setUrlInput] = useState(provider.baseUrl)
  const [urlDirty, setUrlDirty] = useState(false)
  const [testing, setTesting] = useState(false)
  const [reachable, setReachable] = useState<boolean | null>(null)
  const [purgeConfirm, setPurgeConfirm] = useState(false)

  // Keep urlInput in sync if config changes externally
  useEffect(() => { setUrlInput(provider.baseUrl) }, [provider.baseUrl])

  const handleAddToken = async () => {
    const trimmed = tokenInput.trim()
    if (!trimmed) return
    const ok = await store.addToken(id, trimmed)
    if (ok) { setTokenInput(''); showToast(`Token added to ${meta.label}`, 'success') }
    else showToast('Token already in vault', 'warning')
  }

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return
    store.setBaseUrl(id, trimmed)
    setUrlDirty(false)
    showToast(`${meta.label} URL updated`, 'success')
  }

  const handleTestUrl = useCallback(async () => {
    setTesting(true); setReachable(null)
    const ok = await store.testUrl(urlInput)
    setReachable(ok); setTesting(false)
    showToast(ok ? `${meta.label} reachable ✓` : `${meta.label} not reachable`, ok ? 'success' : 'error')
  }, [urlInput, meta.label, store])

  const currentToken = provider.tokens.length > 0
    ? provider.tokens[provider.currentIndex % provider.tokens.length]
    : undefined

  return (
    <Section title={`${meta.icon}  ${meta.label}`} icon={Key} badge={provider.tokens.length} defaultOpen={false} accent={meta.color}>
      {/* Base URL */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>Base URL</div>
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            type="text" value={urlInput}
            onChange={e => { setUrlInput(e.target.value); setUrlDirty(true); setReachable(null) }}
            onKeyDown={e => e.key === 'Enter' && handleSaveUrl()}
            style={{
              flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)', padding: '4px 8px', fontSize: 11,
              color: 'var(--text-primary)', outline: 'none', fontFamily: 'monospace',
            }}
          />
          <button onClick={handleTestUrl} disabled={testing} title="Test connectivity"
            style={{
              padding: '4px 8px', borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
              color: reachable === true ? '#22c55e' : reachable === false ? '#ef4444' : 'var(--text-secondary)',
              cursor: testing ? 'wait' : 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 3,
            }}>
            {testing
              ? <RefreshCw size={11} style={{ animation: 'llm-spin 1s linear infinite' }} />
              : reachable === true ? <Wifi size={11} />
              : reachable === false ? <WifiOff size={11} />
              : <Network size={11} />}
          </button>
          {urlDirty && (
            <button onClick={handleSaveUrl} style={{
              padding: '4px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)',
              border: 'none', color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer',
            }}>Save</button>
          )}
        </div>
      </div>

      {/* Active token indicator */}
      {provider.tokens.length > 0 && (
        <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
          <StatusDot ok={true} pulse />
          Active slot #{(provider.currentIndex % provider.tokens.length) + 1} of {provider.tokens.length}
        </div>
      )}

      {/* Token list */}
      {provider.tokens.length > 0 ? (
        <div style={{ marginBottom: 8 }}>
          {provider.tokens.map(token => (
            <TokenRow key={token} token={token} isActive={token === currentToken}
              onRemove={() => store.removeToken(id, token)} />
          ))}
        </div>
      ) : (
        <div style={{
          padding: '12px 8px', textAlign: 'center', fontSize: 11, color: 'var(--text-secondary)',
          borderRadius: 6, background: 'var(--bg-tertiary)', marginBottom: 8, border: '1px dashed var(--border)',
        }}>No tokens configured — add one below</div>
      )}

      {/* Add token */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
        <input type="password" value={tokenInput}
          onChange={e => setTokenInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAddToken()}
          placeholder={`Paste ${meta.label} API key…`}
          style={{
            flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)', padding: '4px 8px', fontSize: 11,
            color: 'var(--text-primary)', outline: 'none',
          }}
        />
        <button onClick={handleAddToken} disabled={!tokenInput.trim()} style={{
          padding: '4px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)',
          border: 'none', color: '#fff', fontSize: 11, fontWeight: 600,
          cursor: tokenInput.trim() ? 'pointer' : 'not-allowed', opacity: tokenInput.trim() ? 1 : 0.5,
          display: 'flex', alignItems: 'center', gap: 3,
        }}>
          <Plus size={11} />Add
        </button>
      </div>

      {/* Purge */}
      {provider.tokens.length > 0 && (
        purgeConfirm ? (
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '6px 8px', background: 'rgba(239,68,68,0.08)', borderRadius: 6, border: '1px solid rgba(239,68,68,0.2)' }}>
            <AlertCircle size={11} style={{ color: '#ef4444', flexShrink: 0 }} />
            <span style={{ fontSize: 10, color: '#f87171', flex: 1 }}>Purge all {meta.label} tokens?</span>
            <button onClick={() => { store.purgeTokens(id); setPurgeConfirm(false); showToast(`${meta.label} vault purged`, 'success') }}
              style={{ padding: '2px 8px', borderRadius: 4, background: '#ef4444', border: 'none', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
              Purge
            </button>
            <button onClick={() => setPurgeConfirm(false)}
              style={{ padding: '2px 6px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: 10, cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setPurgeConfirm(true)} style={{
            display: 'flex', alignItems: 'center', gap: 4, fontSize: 10,
            background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: '2px 0',
          }}>
            <Trash2 size={10} />Purge all tokens
          </button>
        )
      )}
    </Section>
  )
}

// ─── Port config ──────────────────────────────────────────────────────────────

function PortConfig() {
  const { config, serverRunning, setPort } = useLLMProxyStore()
  const [input, setInput] = useState(String(config.port))
  const [dirty, setDirty] = useState(false)

  useEffect(() => { setInput(String(config.port)) }, [config.port])

  const handleSave = () => {
    const n = parseInt(input, 10)
    if (isNaN(n) || n < 1024 || n > 65535) { showToast('Port must be 1024–65535', 'error'); return }
    setPort(n); setDirty(false)
    showToast(`Port set to ${n}${serverRunning ? ' — restart server to apply' : ''}`, 'success')
  }

  return (
    <Row label="Bind Port" desc={serverRunning ? 'Restart server to apply port change' : 'Port server will listen on (1024–65535)'}>
      <input type="number" value={input} min={1024} max={65535}
        onChange={e => { setInput(e.target.value); setDirty(true) }}
        onKeyDown={e => e.key === 'Enter' && handleSave()}
        style={{
          width: 76, background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 11, padding: '3px 6px', textAlign: 'center',
        }}
      />
      {dirty && (
        <button onClick={handleSave} style={{
          padding: '3px 8px', borderRadius: 'var(--radius-sm)', background: 'var(--accent)',
          border: 'none', color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer',
        }}>Save</button>
      )}
    </Row>
  )
}

// ─── Server control strip ─────────────────────────────────────────────────────

function ServerControl() {
  const { serverRunning, startServer, stopServer, config } = useLLMProxyStore()
  const [busy, setBusy] = useState(false)

  const handleToggle = async () => {
    setBusy(true)
    try {
      if (serverRunning) {
        const err = await stopServer()
        if (err) showToast(`Stop failed: ${err}`, 'error')
        else showToast('Proxy server stopped', 'success')
      } else {
        const err = await startServer()
        if (err) showToast(`Start failed: ${err}`, 'error')
        else showToast(`Proxy server started → 127.0.0.1:${config.port}`, 'success')
      }
    } finally {
      setBusy(false)
    }
  }

  const totalTokens = Object.values(config.providers).reduce((a, p) => a + p.tokens.length, 0)
  const canStart = totalTokens > 0

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
      borderBottom: '1px solid var(--border-subtle)',
      background: serverRunning ? 'rgba(34,197,94,0.04)' : 'rgba(239,68,68,0.03)',
    }}>
      {/* Status indicator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
        <div style={{
          width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
          background: serverRunning ? '#22c55e' : '#ef4444',
          boxShadow: serverRunning ? '0 0 8px #22c55e' : undefined,
          transition: 'all 0.3s',
        }} />
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
            {serverRunning ? 'Server Running' : 'Server Stopped'}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
            {serverRunning ? `127.0.0.1:${config.port}` : `Ready on port ${config.port}`}
          </div>
        </div>
      </div>

      {/* Start / Stop button */}
      <button
        onClick={handleToggle}
        disabled={busy || (!serverRunning && !canStart)}
        title={!canStart && !serverRunning ? 'Add at least one API token first' : undefined}
        style={{
          display: 'flex', alignItems: 'center', gap: 5, padding: '6px 14px',
          borderRadius: 'var(--radius-sm)', border: 'none', cursor: busy ? 'wait' : (!canStart && !serverRunning ? 'not-allowed' : 'pointer'),
          background: serverRunning ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)',
          color: serverRunning ? '#ef4444' : '#22c55e',
          fontSize: 12, fontWeight: 700,
          opacity: busy || (!serverRunning && !canStart) ? 0.6 : 1,
          transition: 'all 0.2s',
        }}
      >
        {busy
          ? <RefreshCw size={13} style={{ animation: 'llm-spin 0.8s linear infinite' }} />
          : serverRunning ? <Square size={13} /> : <Play size={13} />}
        {busy ? 'Working…' : serverRunning ? 'Stop' : 'Start'}
      </button>
    </div>
  )
}

// ─── Overview stats ───────────────────────────────────────────────────────────

function OverviewStats() {
  const { config, serverRunning, log } = useLLMProxyStore()

  const totalTokens = Object.values(config.providers).reduce((a, p) => a + p.tokens.length, 0)
  const successCount = log.filter(e => e.status && e.status < 400).length
  const errorCount = log.filter(e => e.level === 'error').length
  const rotateCount = log.filter(e => e.rotated).length

  const Cell = ({ label, value, color }: { label: string; value: string | number; color?: string }) => (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 1, padding: '7px 9px',
      borderRadius: 7, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', flex: 1,
    }}>
      <span style={{ fontSize: 9, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</span>
      <span style={{ fontSize: 15, fontWeight: 700, color: color || 'var(--text-primary)' }}>{value}</span>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Provider tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
        {PROVIDERS.map(id => {
          const p = config.providers[id]
          const m = PROVIDER_META[id]
          return (
            <div key={id} style={{
              display: 'flex', flexDirection: 'column', gap: 3, padding: '7px 8px',
              borderRadius: 7, background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
              alignItems: 'center', textAlign: 'center',
            }}>
              <span style={{ fontSize: 15 }}>{m.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: m.color }}>{m.label}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <StatusDot ok={p.tokens.length > 0} />
                <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>{p.tokens.length} key{p.tokens.length !== 1 ? 's' : ''}</span>
              </div>
            </div>
          )
        })}
      </div>
      {/* Counters */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
        <Cell label="Port" value={config.port} color="var(--accent)" />
        <Cell label="Keys" value={totalTokens} />
        <Cell label="OK" value={successCount} color="#22c55e" />
        <Cell label="Err" value={errorCount} color="#ef4444" />
      </div>
      {rotateCount > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px',
          background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)',
          borderRadius: 6, fontSize: 10, color: '#f59e0b',
        }}>
          <RotateCcw size={10} />
          {rotateCount} token rotation{rotateCount !== 1 ? 's' : ''} since last clear
        </div>
      )}
    </div>
  )
}

// ─── [4.6] Latency Histogram per provider ─────────────────────────────────────

function LatencyHistogram() {
  const { log } = useLLMProxyStore()

  // Build per-provider rolling average from the last 50 requests with latency data
  const stats = PROVIDERS.map(id => {
    const entries = log
      .filter(e => e.provider === id && e.responseMs && e.responseMs > 0)
      .slice(0, 50)
    const avg = entries.length > 0
      ? Math.round(entries.reduce((s, e) => s + (e.responseMs || 0), 0) / entries.length)
      : 0
    const max = entries.length > 0
      ? Math.max(...entries.map(e => e.responseMs || 0))
      : 0
    return { id, avg, max, count: entries.length }
  }).filter(s => s.count > 0)

  if (stats.length === 0) return null

  const peak = Math.max(...stats.map(s => s.max), 1)

  return (
    <div style={{ padding: '8px 0', borderTop: '1px solid var(--border)' }}>
      <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 8, letterSpacing: 0.5 }}>
        Latency (rolling avg)
      </div>
      {stats.map(s => (
        <div key={s.id} style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-secondary)', marginBottom: 2 }}>
            <span style={{ textTransform: 'uppercase', fontWeight: 600 }}>{s.id}</span>
            <span>{s.avg}ms avg · {s.max}ms peak</span>
          </div>
          {/* Bar representing avg latency relative to peak */}
          <div style={{ height: 4, background: 'var(--bg-tertiary)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${Math.min(100, (s.avg / peak) * 100)}%`,
              background: s.avg < 500 ? '#22c55e' : s.avg < 1500 ? '#f59e0b' : '#ef4444',
              borderRadius: 2,
              transition: 'width 0.3s ease',
            }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Live log console ─────────────────────────────────────────────────────────

const LOG_COLORS: Record<string, string> = {
  info:   '#22c55e',
  warn:   '#f59e0b',
  error:  '#ef4444',
  rotate: '#a855f7',
}

const LOG_ICONS: Record<string, string> = {
  info: '→', warn: '⚠', error: '✗', rotate: '↻',
}

function LiveLogConsole() {
  const { log, clearLog } = useLLMProxyStore()
  const [paused, setPaused] = useState(false)
  const [filter, setFilter] = useState<string>('all')
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Auto-scroll when not paused
  useEffect(() => {
    if (!paused && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [log, paused])

  const displayed = filter === 'all' ? log : log.filter(e => e.level === filter || (filter === 'rotate' && e.rotated))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6,
        padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)',
      }}>
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{
          flex: 1, background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 10, padding: '2px 5px',
        }}>
          <option value="all">All levels</option>
          <option value="info">Info</option>
          <option value="warn">Warn</option>
          <option value="error">Error</option>
          <option value="rotate">Rotations</option>
        </select>
        <button onClick={() => setPaused(p => !p)} title={paused ? 'Resume scroll' : 'Pause scroll'}
          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, color: paused ? '#f59e0b' : 'var(--text-secondary)' }}>
          {paused ? <PlayCircle size={12} /> : <PauseCircle size={12} />}
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button onClick={clearLog} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, color: 'var(--text-secondary)' }}>
          <RotateCcw size={10} />Clear
        </button>
      </div>

      {/* Log output */}
      <div
        ref={containerRef}
        style={{
          height: 240, overflowY: 'auto', background: '#0d1117',
          borderRadius: 7, border: '1px solid var(--border)',
          fontFamily: '"JetBrains Mono", "Cascadia Code", "Fira Code", monospace',
          fontSize: 10, lineHeight: 1.55, padding: '6px 0',
        }}
      >
        {displayed.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', color: '#4b5563', fontSize: 11 }}>
            No log entries yet — start the server and send requests.
          </div>
        ) : (
          [...displayed].reverse().map(entry => (
            <div key={entry.id} style={{
              display: 'flex', gap: 6, padding: '1px 10px',
              borderBottom: '1px solid rgba(255,255,255,0.02)',
            }}>
              {/* Timestamp */}
              <span style={{ color: '#374151', flexShrink: 0, fontSize: 9, paddingTop: 1 }}>
                {new Date(entry.ts).toLocaleTimeString('en-US', { hour12: false })}
              </span>
              {/* Level icon */}
              <span style={{ color: LOG_COLORS[entry.level] || '#94a3b8', flexShrink: 0, fontSize: 10, minWidth: 10 }}>
                {LOG_ICONS[entry.level] || '·'}
              </span>
              {/* Provider badge */}
              {entry.provider !== 'system' && (
                <span style={{
                  color: PROVIDER_META[entry.provider as ProviderId]?.color || '#94a3b8',
                  fontWeight: 700, flexShrink: 0, fontSize: 9, textTransform: 'uppercase', paddingTop: 1,
                }}>
                  {entry.provider}
                </span>
              )}
              {/* Method */}
              {entry.method !== '—' && (
                <span style={{ color: '#6366f1', flexShrink: 0, fontSize: 9, paddingTop: 1 }}>{entry.method}</span>
              )}
              {/* Message */}
              <span style={{ color: '#e5e7eb', wordBreak: 'break-all', flex: 1 }}>{entry.message}</span>
              {/* Status */}
              {entry.status && (
                <span style={{
                  color: entry.status < 300 ? '#22c55e' : entry.status < 500 ? '#f59e0b' : '#ef4444',
                  fontWeight: 700, flexShrink: 0,
                }}>{entry.status}</span>
              )}
              {/* Rotation badge */}
              {entry.rotated && !entry.message.includes('ROTATION') && (
                <span style={{ color: '#a855f7', flexShrink: 0, fontSize: 9 }}>↻</span>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

// ─── How it works banner ──────────────────────────────────────────────────────

function HowItWorks() {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ marginBottom: 6 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        display: 'flex', alignItems: 'center', gap: 5, fontSize: 10,
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', padding: '2px 0',
      }}>
        <Shield size={10} />How does it work?
        {open ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
      </button>
      {open && (
        <div style={{
          marginTop: 6, padding: '10px 12px', borderRadius: 6,
          background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)',
          fontSize: 10, color: 'var(--text-secondary)', lineHeight: 1.7,
        }}>
          <p style={{ margin: '0 0 5px' }}>
            <strong style={{ color: 'var(--accent)' }}>Server Mode</strong> — a real Axum/Tokio HTTP
            server on <code>127.0.0.1:PORT</code>. Route: <code>/{'{'}<em>provider</em>{'}'}/{'{'}<em>path:path</em>{'}'}</code>
          </p>
          <p style={{ margin: '0 0 5px' }}>
            <strong>Upstream targets (Python TARGET_URLS):</strong><br />
            <code>ollama</code> → <code>https://ollama.com</code><br />
            <code>openrouter</code> → <code>https://openrouter.ai</code><br />
            <code>mistral</code> → <code>https://api.mistral.ai</code>
          </p>
          <p style={{ margin: '0 0 5px' }}>
            Strips: <code>host, content-length, connection, keep-alive</code>.<br />
            Injects: <code>authorization: Bearer &lt;token&gt;</code>.<br />
            Rotates on <strong>429, 402, 401, 403</strong> — max_attempts = token count.
          </p>
          <p style={{ margin: 0 }}>
            Full streaming passthrough. CORS <code>allow_origins=*</code>.
            Log events pushed over Tauri IPC — zero polling.
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Import / Export panel ────────────────────────────────────────────────────

function ImportExportPanel() {
  const { exportConfig, importConfig, config } = useLLMProxyStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [previewJson, setPreviewJson] = useState<string | null>(null)

  // ── Export ──────────────────────────────────────────────────────────────
  const handleExport = () => {
    const json = exportConfig()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `llm-proxy-config-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Config exported — keep this file safe, it contains your API keys', 'success')
  }

  // ── Import — file picker ─────────────────────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setPreviewJson(text)
      // Reset file input so the same file can be re-selected
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
    reader.readAsText(file)
  }

  // ── Import — apply previewed JSON ────────────────────────────────────────
  const handleApply = () => {
    if (!previewJson) return
    setImporting(true)
    const err = importConfig(previewJson)
    setImporting(false)
    if (err) {
      showToast(`Import failed: ${err}`, 'error')
    } else {
      const total = Object.values(useLLMProxyStore.getState().config.providers)
        .reduce((a, p) => a + p.tokens.length, 0)
      showToast(`Config imported — ${total} token${total !== 1 ? 's' : ''} loaded`, 'success')
      setPreviewJson(null)
    }
  }

  // ── Import — paste JSON directly ─────────────────────────────────────────
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    setPreviewJson(e.clipboardData.getData('text'))
  }

  // Summary of what's in the current config for the export button
  const totalTokens = Object.values(config.providers).reduce((a, p) => a + p.tokens.length, 0)
  const tokenSummary = (['ollama', 'openrouter', 'mistral'] as ProviderId[])
    .map(id => `${PROVIDER_META[id].icon} ${config.providers[id].tokens.length}`)
    .join('  ')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

      {/* Export */}
      <div style={{
        padding: '10px 12px', borderRadius: 7,
        background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>Export Config</div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', marginTop: 2 }}>
              Saves port, all base URLs and token vaults to a <code>.json</code> file
            </div>
          </div>
          <button
            onClick={handleExport}
            disabled={totalTokens === 0}
            title={totalTokens === 0 ? 'Add at least one token first' : 'Download config JSON'}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px',
              borderRadius: 'var(--radius-sm)', border: 'none',
              background: totalTokens > 0 ? 'rgba(34,197,94,0.15)' : 'var(--bg-elevated)',
              color: totalTokens > 0 ? '#22c55e' : 'var(--text-secondary)',
              fontSize: 11, fontWeight: 700, cursor: totalTokens > 0 ? 'pointer' : 'not-allowed',
              opacity: totalTokens === 0 ? 0.5 : 1,
            }}
          >
            <Download size={12} /> Export
          </button>
        </div>
        {totalTokens > 0 && (
          <div style={{ fontSize: 10, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
            {tokenSummary} &nbsp;·&nbsp; port {config.port}
          </div>
        )}
      </div>

      {/* Import */}
      <div style={{
        padding: '10px 12px', borderRadius: 7,
        background: 'var(--bg-tertiary)', border: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>Import Config</div>
        <div style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
          Load a previously exported <code>.json</code> file — all providers, URLs and tokens are
          replaced at once. Existing tokens in vault are overwritten.
        </div>

        {/* File picker + paste area */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px',
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)',
              background: 'var(--bg-elevated)', color: 'var(--text-primary)',
              fontSize: 11, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <FileJson size={12} /> Browse file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          <span style={{ fontSize: 10, color: 'var(--text-secondary)', alignSelf: 'center' }}>or paste JSON below</span>
        </div>

        {/* JSON preview / paste textarea */}
        <textarea
          value={previewJson ?? ''}
          onChange={e => setPreviewJson(e.target.value || null)}
          onPaste={handlePaste}
          placeholder={'{\n  "_version": 1,\n  "port": 2002,\n  "providers": { ... }\n}'}
          rows={6}
          style={{
            background: '#0d1117', border: '1px solid var(--border)', borderRadius: 6,
            color: '#e5e7eb', fontFamily: 'monospace', fontSize: 10, lineHeight: 1.55,
            padding: '8px 10px', resize: 'vertical', outline: 'none',
          }}
        />

        {/* Apply / Clear */}
        {previewJson && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleApply}
              disabled={importing}
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                padding: '6px 0', borderRadius: 'var(--radius-sm)', border: 'none',
                background: 'var(--accent)', color: '#fff',
                fontSize: 11, fontWeight: 700, cursor: importing ? 'wait' : 'pointer',
              }}
            >
              {importing
                ? <RefreshCw size={11} style={{ animation: 'llm-spin 0.8s linear infinite' }} />
                : <Upload size={11} />}
              {importing ? 'Applying…' : 'Apply Import'}
            </button>
            <button
              onClick={() => setPreviewJson(null)}
              style={{
                padding: '6px 12px', borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)', background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)', fontSize: 11, cursor: 'pointer',
              }}
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Format reference */}
      <details style={{ fontSize: 10, color: 'var(--text-secondary)' }}>
        <summary style={{ cursor: 'pointer', userSelect: 'none', color: 'var(--accent)' }}>
          Show expected JSON format
        </summary>
        <pre style={{
          marginTop: 6, padding: '8px 10px', background: '#0d1117',
          border: '1px solid var(--border)', borderRadius: 6,
          color: '#e5e7eb', fontSize: 9, lineHeight: 1.6, overflowX: 'auto',
        }}>{`{
  "_version": 1,
  "port": 2002,
  "providers": {
    "ollama": {
      "baseUrl": "https://ollama.com",
      "tokens": ["sk-token1", "sk-token2"]
    },
    "openrouter": {
      "baseUrl": "https://openrouter.ai",
      "tokens": ["sk-or-token1"]
    },
    "mistral": {
      "baseUrl": "https://api.mistral.ai",
      "tokens": ["mistral-key1"]
    }
  }
}`}</pre>
      </details>
    </div>
  )
}

// ─── Main dashboard ───────────────────────────────────────────────────────────

export function LLMProxyDashboard() {
  const { subscribeToEvents, unsubscribeEvents, log, config } = useLLMProxyStore()
  const totalTokens = Object.values(config.providers).reduce((a, p) => a + p.tokens.length, 0)

  useEffect(() => {
    subscribeToEvents()
    return () => unsubscribeEvents()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div className="sidebar__header" style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <Network size={13} style={{ color: 'var(--accent)' }} />
        <span>LLM Proxy</span>
        <span style={{
          marginLeft: 'auto', fontSize: 9, padding: '1px 6px', borderRadius: 9999,
          background: 'rgba(34,197,94,0.12)', color: '#22c55e', fontWeight: 700,
          border: '1px solid rgba(34,197,94,0.2)',
        }}>SERVER MODE</span>
      </div>

      {/* Server control — always visible, above scroll */}
      <ServerControl />

      {/* Scrollable body */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

        <Section title="Overview" icon={Activity}>
          <HowItWorks />
          <OverviewStats />
          <LatencyHistogram />
        </Section>

        <Section title="Network Binding" icon={Server} defaultOpen={false}>
          <PortConfig />
        </Section>

        <Section title="Provider Key Vaults" icon={Key} badge={totalTokens}>
          {PROVIDERS.map(id => <ProviderSection key={id} id={id} />)}
        </Section>

        <Section title="Import / Export" icon={FileJson} defaultOpen={false}>
          <ImportExportPanel />
        </Section>

        <Section title="Live Log Console" icon={Clock} badge={log.length} accent="#22c55e">
          <LiveLogConsole />
        </Section>

      </div>

      {/* Spin keyframe injected once */}
      <style>{`@keyframes llm-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
