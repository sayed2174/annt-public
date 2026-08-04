/**
 * 📊 Sheet Maker Panel — Right-side AI Assistant panel for Sheet Studio
 * Styled to match ResumeForgerPanel, AgentPrepPanel, and PPTMakerPanel
 */

import React, { useEffect, useState, useRef } from 'react'
import {
  FileSpreadsheet, Sparkles, Sliders, RefreshCw, Wand2, DollarSign,
  Cpu, Trash2, Zap, BarChart2, Download, Table, Layers, Upload, FolderOpen
} from 'lucide-react'
import { useSheetDocStore } from '../../stores/sheetDocStore'
import { useAIStore } from '../../stores/aiStore'
import { useEditorStore } from '../../stores/editorStore'
import {
  generateSheetFromPrompt, cleanSpreadsheetGrid, analyzeSpreadsheetData
} from '../../services/serverlessSheetEngine'
import { ModelManagerModal } from '../ai-chat/ModelManagerModal'
import { showToast } from '../../utils/toast'

export function SheetMakerPanel() {
  const {
    workbookName, sheets, setSheets, activeSheetIndex, setActiveSheetIndex,
    config, updateConfig, resetWorkbook
  } = useSheetDocStore()

  const { availableModels } = useAIStore()
  const { addTab } = useEditorStore()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showModelManager, setShowModelManager] = useState(false)

  const [primaryModel, setPrimaryModel] = useState('')
  const [fallbackModel, setFallbackModel] = useState('')
  const [topic, setTopic] = useState('')
  const [promptInstructions, setPromptInstructions] = useState('')
  const [targetRows, setTargetRows] = useState(6)
  const [targetCols, setTargetCols] = useState(4)
  const [targetSheets, setTargetSheets] = useState(1)
  const [genMode, setGenMode] = useState<'auto' | 'append' | 'overwrite'>('auto')
  const [isGenerating, setIsGenerating] = useState(false)



  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const fileName = file.name
      const ext = fileName.split('.').pop()?.toLowerCase()
      const { parseCSVToSheetGrid, parseXLSXArrayBufferToSheetData } = await import('../../services/serverlessSheetEngine')

      if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer()
        const resultSheets = await parseXLSXArrayBufferToSheetData(buffer)
        setSheets(resultSheets)
      } else {
        const text = await file.text()
        const parsed = parseCSVToSheetGrid(text)
        setSheets([{
          id: 'sheet-imported',
          name: fileName,
          grid: parsed.grid,
          rowCount: parsed.rowCount,
          colCount: parsed.colCount,
        }])
      }

      handleLaunchStudio()
      showToast(`Imported spreadsheet "${fileName}" successfully!`, 'success')
    } catch (err: any) {
      showToast(`Failed to import file: ${err.message || err}`, 'error')
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }


  const [agentMode, setAgentMode] = useState<'serverless' | 'backend'>('serverless')

  // Sync available models
  useEffect(() => {
    if (availableModels.length > 0) {
      if (!primaryModel || !availableModels.some(m => m.id === primaryModel)) {
        setPrimaryModel(availableModels[0].id)
      }
      if (!fallbackModel && availableModels.length > 1) {
        setFallbackModel(availableModels[1].id)
      }
    }
  }, [availableModels, primaryModel, fallbackModel])

  const toggleAgentMode = () => {
    const nextMode = agentMode === 'serverless' ? 'backend' : 'serverless'
    localStorage.setItem('SHEET_AGENT_MODE', nextMode)
    setAgentMode(nextMode)
    showToast(`Switched Sheet Maker to ${nextMode === 'serverless' ? 'Serverless (Client-Side)' : 'FastAPI Backend'} mode`, 'info')
  }

  const handleLaunchStudio = () => {
    addTab({
      path: 'sheet-maker-main',
      name: workbookName || 'Sheet Studio',
      extension: 'xlsx',
      content: '',
      language: 'json'
    })
    showToast('Launched Sheet Studio!', 'success')
  }

  const handleGenerateSheet = async () => {
    if (!topic.trim()) {
      showToast('Please enter a spreadsheet topic or financial model name', 'warning')
      return
    }
    setIsGenerating(true)
    try {
      const { generateSheetServerless } = await import('../../services/langchainSheetAgent')
      const currentSheet = sheets[activeSheetIndex] || sheets[0]
      const updatedSheet = await generateSheetServerless({
        topic,
        instructions: promptInstructions,
        targetRows,
        targetCols,
        targetSheets,
        model: primaryModel,
        mode: genMode,
        existingGrid: currentSheet?.grid,
      })

      if (genMode === 'append' || updatedSheet.id.startsWith('sheet-appended')) {
        const newSheets = [...sheets]
        if (newSheets[activeSheetIndex]) {
          newSheets[activeSheetIndex] = {
            ...newSheets[activeSheetIndex],
            grid: updatedSheet.grid,
            rowCount: updatedSheet.rowCount,
          }
          setSheets(newSheets)
        } else {
          setSheets([...sheets, updatedSheet])
        }
        showToast(`Appended data rows to sheet "${currentSheet?.name || 'Active Sheet'}"!`, 'success')
      } else {
        setSheets([...sheets, updatedSheet])
        setActiveSheetIndex(sheets.length)
        showToast(`AI generated clean spreadsheet "${updatedSheet.name}"!`, 'success')
      }
      handleLaunchStudio()
    } catch (e: any) {
      showToast(`Generation failed: ${e.message || e}`, 'error')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSaveToWorkspace = async () => {
    const { exportSheetWithFileDialog, saveSheetToWorkspace } = await import('../../services/serverlessSheetEngine')
    const currentSheet = sheets[activeSheetIndex] || sheets[0]
    const res = await exportSheetWithFileDialog(
      workbookName,
      currentSheet?.grid || {},
      currentSheet?.rowCount || 30,
      currentSheet?.colCount || 12
    )

    if (res.cancelled) {
      showToast('Export cancelled', 'info')
      return
    }

    if (res.success) {
      await saveSheetToWorkspace(
        workbookName,
        currentSheet?.grid || {},
        currentSheet?.rowCount || 30,
        currentSheet?.colCount || 12
      )
      showToast(`Exported & linked to workspace: ${res.filePath}`, 'success')
    } else {
      showToast('Failed to export file', 'error')
    }
  }




  const handleCleanCurrentSheet = () => {
    const currentSheet = sheets[activeSheetIndex] || sheets[0]
    if (!currentSheet) return
    const { grid: cleanedGrid, cleanedCount } = cleanSpreadsheetGrid(currentSheet.grid)
    const updated = [...sheets]
    updated[activeSheetIndex] = { ...currentSheet, grid: cleanedGrid }
    setSheets(updated)
    showToast(`Cleaned & formatted ${cleanedCount} cells!`, 'success')
  }

  const currentSheet = sheets[activeSheetIndex] || sheets[0]
  const metrics = analyzeSpreadsheetData(currentSheet?.grid || {})

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--panel-bg)', borderLeft: '1px solid var(--border)', minHeight: 0 }}>
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}

      {/* Header */}

      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileSpreadsheet size={16} className="text-accent" style={{ color: 'var(--accent)' }} />
          <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: 0.5, color: 'var(--text-primary)' }}>AI SHEET MAKER</span>
        </div>

        {/* Serverless / Backend Toggle Pill */}
        <button
          onClick={toggleAgentMode}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 'var(--radius-full, 9999px)',
            border: `1px solid ${agentMode === 'serverless' ? '#10b981' : 'var(--border)'}`,
            background: agentMode === 'serverless' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-tertiary)',
            color: agentMode === 'serverless' ? '#10b981' : 'var(--text-tertiary)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title={agentMode === 'serverless' ? "Serverless Mode Active (Client-Side Sheet Engine & Web APIs)" : "FastAPI Backend Mode Active"}
        >
          <Cpu size={10} style={{ color: agentMode === 'serverless' ? '#10b981' : 'inherit' }} />
          {agentMode === 'serverless' ? 'SERVERLESS' : 'FASTAPI'}
        </button>
      </div>

      {/* Main Content Form */}
      <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>

        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImportFile}
          accept=".csv,.xlsx,.xls,.tsv,.json"
          style={{ display: 'none' }}
        />

        {/* Action Buttons Row */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            onClick={handleLaunchStudio}
            style={{
              flex: 1,
              background: 'linear-gradient(135deg, var(--accent), #10b981)',
              color: '#ffffff',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              padding: '10px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
            }}
          >
            <Sparkles size={14} />
            <span>LAUNCH STUDIO</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              flex: 1,
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <Upload size={14} className="text-accent" />
            <span>IMPORT FILE</span>
          </button>
        </div>


        {/* LLM Model Selection Dropdowns */}
        <div style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
              PRIMARY LLM MODEL
            </label>
            <button
              onClick={() => setShowModelManager(true)}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Sliders size={11} /> Manage Models
            </button>
          </div>
          <select
            value={primaryModel}
            onChange={e => setPrimaryModel(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {availableModels.map(m => (
              <option key={m.id} value={m.id}>
                {m.name || m.id} ({m.provider})
              </option>
            ))}
          </select>
        </div>


        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
            FALLBACK LLM MODEL
          </label>
          <select
            value={fallbackModel}
            onChange={e => setFallbackModel(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {availableModels.map(m => (
              <option key={m.id} value={m.id}>
                {m.name || m.id} ({m.provider})
              </option>
            ))}
          </select>
        </div>

        {/* Prompt to Spreadsheet Generator Section */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Wand2 size={13} className="text-accent" />
            PROMPT TO SPREADSHEET
          </span>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)' }}>SPREADSHEET TOPIC / TITLE</label>
            <input
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g. Q4 SaaS Startup Budget & Expenses"
              style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }}
            />
          </div>

          {/* Generation Mode Selector (Append vs Overwrite) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)' }}>GENERATION MODE</label>
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-input)', padding: 3, borderRadius: 6, border: '1px solid var(--border)' }}>
              {[
                { id: 'auto', label: '⚡ Auto' },
                { id: 'append', label: '➕ Append' },
                { id: 'overwrite', label: '🔄 Overwrite' },
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => setGenMode(m.id as any)}
                  style={{
                    flex: 1, padding: '4px 0', borderRadius: 4, fontSize: 10, fontWeight: 600,
                    background: genMode === m.id ? 'var(--accent)' : 'transparent',
                    color: genMode === m.id ? '#ffffff' : 'var(--text-secondary)',
                    border: 'none', cursor: 'pointer', transition: 'all 0.15s ease'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>


          {/* Rows / Cols / Sheets Configuration Row */}
          <div style={{ display: 'flex', gap: 6 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-tertiary)' }}>ROWS</label>
              <input
                type="number"
                min={2}
                max={50}
                value={targetRows}
                onChange={e => setTargetRows(parseInt(e.target.value, 10) || 6)}
                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }}
              />
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-tertiary)' }}>COLS</label>
              <input
                type="number"
                min={2}
                max={15}
                value={targetCols}
                onChange={e => setTargetCols(parseInt(e.target.value, 10) || 4)}
                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }}
              />
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-tertiary)' }}>SHEETS</label>
              <input
                type="number"
                min={1}
                max={5}
                value={targetSheets}
                onChange={e => setTargetSheets(parseInt(e.target.value, 10) || 1)}
                style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 6px', fontSize: 11, color: 'var(--text-primary)', outline: 'none' }}
              />
            </div>
          </div>

          <button
            onClick={handleGenerateSheet}
            disabled={isGenerating || !topic.trim()}
            style={{
              width: '100%', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 6,
              padding: '8px 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', gap: 6, opacity: (isGenerating || !topic.trim()) ? 0.5 : 1
            }}
          >
            {isGenerating ? <RefreshCw size={13} className="animate-spin" /> : <Sparkles size={13} />}
            <span>GENERATE SPREADSHEET</span>
          </button>
        </div>

        {/* Workspace Link & Save Action */}
        <button
          onClick={handleSaveToWorkspace}
          style={{
            width: '100%', padding: '8px 12px', background: 'var(--bg-secondary)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexShrink: 0
          }}
        >
          <Download size={13} className="text-emerald-500" />
          <span>LINK & SAVE CSV TO WORKSPACE</span>
        </button>


        {/* Active Workbook Summary */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 12, flexShrink: 0 }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', display: 'block', marginBottom: 8 }}>
            ACTIVE WORKBOOK SUMMARY
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Workbook Name:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{workbookName}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Worksheet Count:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{sheets.length} sheets</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Data Cells:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{metrics.totalCells} cells</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Numeric Sum:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>${metrics.totalSum.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Quick Tools */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            onClick={handleCleanCurrentSheet}
            style={{
              flex: 1, padding: '8px 10px', background: 'var(--bg-secondary)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', fontSize: 11, fontWeight: 600, color: '#10b981', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
          >
            <Zap size={12} />
            <span>Smart Clean</span>
          </button>
          <button
            onClick={resetWorkbook}
            style={{
              padding: '8px 10px', background: 'transparent', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', fontSize: 11, color: 'var(--error)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
            title="Reset Workbook Data"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}
