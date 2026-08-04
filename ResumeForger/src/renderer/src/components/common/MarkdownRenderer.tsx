import React, { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus, vs } from 'react-syntax-highlighter/dist/esm/styles/prism'
import remarkGfm from 'remark-gfm'
import { FileCode, CheckCircle, AlertCircle, Terminal, Copy, Check, Download } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'

// Terminal Output Component
const TerminalOutput = ({ content, isDark }: { content: string, isDark: boolean }) => (
  <div style={{
    margin: '16px 0', borderRadius: 'var(--radius-lg)', overflow: 'hidden',
    backgroundColor: isDark ? '#020617' : '#0f172a'
  }}>
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
      backgroundColor: isDark ? '#0f172a' : '#1e293b'
    }}>
      <Terminal size={16} color="#94a3b8" />
      <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 500 }}>Output</span>
    </div>
    <pre style={{ padding: 16, fontSize: 13, fontFamily: 'monospace', color: '#cbd5e1', overflowX: 'auto', margin: 0 }}>
      {content}
    </pre>
  </div>
)

// Custom paragraph component that doesn't wrap block elements
const CustomParagraph = ({ children, isDark }: { children: React.ReactNode, isDark: boolean }) => {
  const hasBlockElements = React.Children.toArray(children).some(child => {
    if (typeof child === 'object' && child !== null && 'type' in child) {
      const type = (child as any).type;
      return type === 'div' || type === TerminalOutput || type === 'pre' || typeof type === 'function';
    }
    return false
  })

  if (hasBlockElements) {
    return (
      <div style={{ marginBottom: 16, lineHeight: 1.7, color: isDark ? 'var(--text-secondary)' : 'var(--text-secondary)' }}>
        {children}
      </div>
    )
  }

  return (
    <p style={{ marginBottom: 16, lineHeight: 1.7, color: isDark ? 'var(--text-secondary)' : 'var(--text-secondary)' }}>
      {children}
    </p>
  )
}

interface MarkdownRendererProps {
  content: string
  className?: string
  onSaveFile?: (filename: string, content: string) => void
}

export default function MarkdownRenderer({ content, className = '', onSaveFile }: MarkdownRendererProps) {
  const isDark = useSettingsStore(s => s.isDark)
  const parsedContent = useMemo(() => content, [content])

  const components = useMemo(() => ({
    p: ({ children }: any) => <CustomParagraph isDark={isDark}>{children}</CustomParagraph>,

    code: ({ node, inline, className: codeClassName, children, ...props }: any) => {
      const match = /language-(\w+)/.exec(codeClassName || '')
      const language = match ? match[1] : 'text'

      if (!inline) {
        const codeString = String(children).replace(/\n$/, '')

        const CodeBlock = () => {
          const [copied, setCopied] = useState(false)
          const [saved, setSaved] = useState(false)

          let defaultFilename = `snippet.${language && language !== 'text' ? language : 'txt'}`
          const firstLine = codeString.split('\n')[0].trim()
          if (firstLine.startsWith('//') || firstLine.startsWith('#')) {
            const potentialName = firstLine.replace(/[\/#\s]/g, '')
            if (potentialName.includes('.')) defaultFilename = potentialName
          }

          const handleCopy = () => {
            navigator.clipboard.writeText(codeString)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }

          const handleSave = () => {
            if (onSaveFile) {
              onSaveFile(defaultFilename, codeString)
              setSaved(true)
              setTimeout(() => setSaved(false), 2000)
            }
          }

          const handleDownload = () => {
            const blob = new Blob([codeString], { type: 'text/plain' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = defaultFilename
            a.click()
            URL.revokeObjectURL(url)
          }

          return (
            <div style={{
              margin: '16px 0', borderRadius: 'var(--radius-lg)', overflow: 'hidden',
              border: '1px solid var(--border)', backgroundColor: isDark ? 'rgba(15, 23, 42, 0.8)' : '#f8fafc'
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '8px 16px', borderBottom: '1px solid var(--border)',
                backgroundColor: isDark ? 'rgba(30, 41, 59, 0.5)' : '#f1f5f9'
              }}>
                <span style={{
                  fontSize: 11, padding: '2px 8px', borderRadius: 9999, fontFamily: 'monospace',
                  backgroundColor: isDark ? '#334155' : '#e2e8f0', color: isDark ? '#94a3b8' : '#475569'
                }}>
                  {language}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button onClick={handleDownload} style={actionBtnStyle(isDark)} title="Download file">
                    <Download size={14} /> <span style={{ display: 'none' }}>Download</span>
                  </button>
                  {onSaveFile && (
                    <button onClick={handleSave} style={actionBtnStyle(isDark)} title="Save to Project">
                      {saved ? <Check size={14} color="#10b981" /> : <FileCode size={14} />}
                    </button>
                  )}
                  <button onClick={handleCopy} style={actionBtnStyle(isDark)} title="Copy Code">
                    {copied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
              <SyntaxHighlighter
                language={language}
                style={isDark ? vscDarkPlus : vs}
                customStyle={{ margin: 0, padding: '16px', background: 'transparent', fontSize: '13px', lineHeight: '1.5' }}
                showLineNumbers
                lineNumberStyle={{ minWidth: '2.5em', paddingRight: '1em', color: isDark ? '#64748b' : '#94a3b8' }}
                {...props}
              >
                {codeString}
              </SyntaxHighlighter>
            </div>
          )
        }

        return <CodeBlock />
      }

      return (
        <code style={{
          padding: '2px 6px', borderRadius: 4, fontSize: '13px', fontFamily: 'monospace',
          backgroundColor: isDark ? '#1e293b' : '#f1f5f9', color: isDark ? '#93c5fd' : '#1d4ed8'
        }} {...props}>
          {children}
        </code>
      )
    },

    h1: ({ children }: any) => <h1 style={{ fontSize: 24, fontWeight: 700, margin: '24px 0 16px', color: 'var(--text-primary)' }}>{children}</h1>,
    h2: ({ children }: any) => <h2 style={{ fontSize: 20, fontWeight: 600, margin: '20px 0 12px', color: 'var(--text-primary)' }}>{children}</h2>,
    h3: ({ children }: any) => <h3 style={{ fontSize: 18, fontWeight: 600, margin: '16px 0 12px', color: 'var(--text-primary)' }}>{children}</h3>,
    ul: ({ children }: any) => <ul style={{ listStyleType: 'disc', paddingLeft: 24, marginBottom: 16, color: 'var(--text-secondary)' }}>{children}</ul>,
    ol: ({ children }: any) => <ol style={{ listStyleType: 'decimal', paddingLeft: 24, marginBottom: 16, color: 'var(--text-secondary)' }}>{children}</ol>,
    li: ({ children }: any) => <li style={{ lineHeight: 1.7, margin: '4px 0' }}>{children}</li>,
    blockquote: ({ children }: any) => (
      <blockquote style={{
        borderLeft: '4px solid var(--accent)', paddingLeft: 16, margin: '16px 0',
        fontStyle: 'italic', color: 'var(--text-tertiary)'
      }}>
        {children}
      </blockquote>
    ),
    hr: () => <hr style={{ margin: '24px 0', borderTop: '1px solid var(--border)' }} />,
    a: ({ children, href }: any) => (
      <a href={href} target="_blank" rel="noopener noreferrer" style={{
        fontWeight: 500, color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2
      }}>
        {children}
      </a>
    ),
    table: ({ children }: any) => (
      <div style={{ overflowX: 'auto', margin: '16px 0' }}>
        <table style={{ minWidth: '100%', borderCollapse: 'collapse', color: 'var(--text-secondary)' }}>
          {children}
        </table>
      </div>
    ),
    thead: ({ children }: any) => <thead style={{ backgroundColor: 'var(--bg-tertiary)' }}>{children}</thead>,
    th: ({ children }: any) => <th style={{ padding: '8px 16px', textAlign: 'left', fontWeight: 600, border: '1px solid var(--border)', color: 'var(--text-primary)' }}>{children}</th>,
    td: ({ children }: any) => <td style={{ padding: '8px 16px', border: '1px solid var(--border)' }}>{children}</td>,

  }), [isDark, onSaveFile])

  if (!parsedContent?.trim()) return null

  return (
    <div className={className} style={{ width: '100%' }}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {parsedContent}
      </ReactMarkdown>
    </div>
  )
}

const actionBtnStyle = (isDark: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8,
  background: 'none', border: 'none', cursor: 'pointer', fontSize: 12,
  color: isDark ? '#94a3b8' : '#64748b',
  transition: 'color 0.2s'
})
