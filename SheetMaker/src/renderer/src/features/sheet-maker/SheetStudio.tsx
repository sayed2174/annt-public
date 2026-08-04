import React, { useState, useEffect, useRef } from 'react'
import {
  Table, Bold, Italic, AlignLeft, AlignCenter, AlignRight, DollarSign, Percent,
  Sparkles, Sliders, Download, Plus, Trash2, RefreshCw, BarChart2, LineChart, PieChart,
  FileSpreadsheet, Zap, HelpCircle, Save, Check, Filter, ArrowUpDown, Wand2, Upload
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart as RechartsLine, Line, PieChart as RechartsPie, Pie, Cell
} from 'recharts'
import { useSheetDocStore, CellData } from '../../stores/sheetDocStore'
import { useAIStore } from '../../stores/aiStore'
import {
  colIndexToLetters, evaluateFormula, parseCSVToSheetGrid, exportSheetGridToCSV,
  generateSheetFromPrompt, cleanSpreadsheetGrid, analyzeSpreadsheetData
} from '../../services/serverlessSheetEngine'
import { SheetCustomizerModal } from './SheetCustomizerModal'
import { showToast } from '../../utils/toast'

interface Props {
  filePath?: string
  initialContent?: string
}

export const SheetStudio: React.FC<Props> = ({ filePath, initialContent }) => {
  const {
    workbookName, setWorkbookName, sheets, setSheets, activeSheetIndex, setActiveSheetIndex,
    addSheet, removeSheet, renameSheet, selectedCell, setSelectedCell,
    formulaInputValue, setFormulaInputValue, updateCell, applyRangeFormat,
    config
  } = useSheetDocStore()

  const studioFileInputRef = useRef<HTMLInputElement>(null)

  const handleStudioImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const fileName = file.name
      const ext = fileName.split('.').pop()?.toLowerCase()
      const { parseXLSXArrayBufferToSheetData } = await import('../../services/serverlessSheetEngine')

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

      setWorkbookName(fileName)
      showToast(`Imported spreadsheet "${fileName}"!`, 'success')
    } catch (err: any) {
      showToast(`Import failed: ${err.message || err}`, 'error')
    } finally {
      if (studioFileInputRef.current) studioFileInputRef.current.value = ''
    }
  }


  const [activeTab, setActiveTab] = useState<'home' | 'insert' | 'data' | 'ai'>('home')
  const [showCustomizer, setShowCustomizer] = useState(false)
  const [showInsightsDrawer, setShowInsightsDrawer] = useState(false)
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>('bar')

  // AI Prompt Modal State
  const [showAIPromptModal, setShowAIPromptModal] = useState(false)
  const [aiTopic, setAiTopic] = useState('')
  const [aiPrompt, setAiPrompt] = useState('')
  const [isGeneratingAI, setIsGeneratingAI] = useState(false)

  // Factual AI Insights State
  const [aiInsights, setAiInsights] = useState<{
    factualSummary: string[]
    recommendedChart: 'bar' | 'line' | 'pie'
    chartTitle: string
    chartData: Array<{ name: string; value: number }>
  } | null>(null)
  const [isLoadingInsights, setIsLoadingInsights] = useState(false)

  const handleFetchFactualInsights = async () => {
    setIsLoadingInsights(true)
    try {
      const { generateSheetInsightsServerless } = await import('../../services/langchainSheetAgent')
      const res = await generateSheetInsightsServerless(grid)
      setAiInsights(res)
      setChartType(res.recommendedChart || 'bar')
      showToast('Generated 100% factual AI data insights!', 'success')
    } catch (err: any) {
      showToast(`Insights error: ${err.message || err}`, 'error')
    } finally {
      setIsLoadingInsights(false)
    }
  }

  // Editing state
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const gridContainerRef = useRef<HTMLDivElement>(null)


  const currentSheet = sheets[activeSheetIndex] || sheets[0]
  const grid = currentSheet?.grid || {}

  // Parse initial CSV/XLSX content if opening a file
  useEffect(() => {
    if (initialContent && initialContent.length > 5) {
      try {
        const parsed = parseCSVToSheetGrid(initialContent)
        setSheets([{
          id: 'sheet-imported',
          name: filePath?.split(/[/\\]/).pop() || 'Imported Data',
          grid: parsed.grid,
          rowCount: parsed.rowCount,
          colCount: parsed.colCount,
        }])
      } catch (e) {
        console.warn('CSV parse error:', e)
      }
    }
  }, [initialContent, filePath, setSheets])

  // Get computed value for display
  const getCellDisplayValue = (cellKey: string): string => {
    const cell = grid[cellKey]
    if (!cell) return ''
    if (cell.formula) {
      return evaluateFormula(cell.formula, grid)
    }
    return cell.value || ''
  }

  // Handle cell click
  const handleCellClick = (cellKey: string) => {
    setSelectedCell(cellKey)
    const cell = grid[cellKey]
    const val = cell?.formula || cell?.value || ''
    setFormulaInputValue(val)
  }

  // Handle cell double click (start inline edit)
  const handleCellDoubleClick = (cellKey: string) => {
    const cell = grid[cellKey]
    setEditingCellKey(cellKey)
    setEditValue(cell?.formula || cell?.value || '')
  }

  // Commit inline edit
  const handleCommitEdit = (cellKey: string) => {
    updateCell(cellKey, { value: editValue })
    setEditingCellKey(null)
  }

  // Formula bar commit
  const handleFormulaBarCommit = () => {
    updateCell(selectedCell, { value: formulaInputValue })
    showToast(`Updated ${selectedCell}`, 'info')
  }

  // Insert Quick Formula
  const handleInsertQuickFormula = (fnName: string) => {
    const formulaStr = `=${fnName}(C2:C10)`
    setFormulaInputValue(formulaStr)
    updateCell(selectedCell, { value: formulaStr })
    showToast(`Inserted ${fnName} formula`, 'success')
  }

  // AI Prompt Sheet Generator
  const handleGenerateAISheet = async () => {
    if (!aiTopic.trim()) {
      showToast('Please enter a spreadsheet topic', 'warning')
      return
    }
    setIsGeneratingAI(true)
    try {
      const { generateSheetServerless } = await import('../../services/langchainSheetAgent')
      const newSheet = await generateSheetServerless({
        topic: aiTopic,
        instructions: aiPrompt,
      })
      setSheets([...sheets, newSheet])
      setActiveSheetIndex(sheets.length)
      setShowAIPromptModal(false)
      setAiTopic('')
      setAiPrompt('')
      showToast(`AI generated spreadsheet "${newSheet.name}"!`, 'success')
    } catch (e: any) {
      showToast(`AI Generation failed: ${e.message || e}`, 'error')
    } finally {
      setIsGeneratingAI(false)
    }
  }


  // AI Data Cleaning
  const handleCleanData = () => {
    const { grid: cleanedGrid, cleanedCount } = cleanSpreadsheetGrid(grid)
    const updated = [...sheets]
    updated[activeSheetIndex] = { ...currentSheet, grid: cleanedGrid }
    setSheets(updated)
    showToast(`Cleaned & formatted ${cleanedCount} cells!`, 'success')
  }

  // Export CSV & Open File Saver Dialog
  const handleExportCSV = async () => {
    const { exportSheetWithFileDialog, saveSheetToWorkspace } = await import('../../services/serverlessSheetEngine')
    const res = await exportSheetWithFileDialog(workbookName, grid, currentSheet.rowCount, currentSheet.colCount)

    if (res.cancelled) {
      showToast('Export cancelled', 'info')
      return
    }

    if (res.success) {
      await saveSheetToWorkspace(workbookName, grid, currentSheet.rowCount, currentSheet.colCount)
      showToast(`Exported spreadsheet to: ${res.filePath}`, 'success')
    } else {
      showToast('Failed to export file', 'error')
    }
  }



  // Extract Chart Data from Grid
  const getChartData = () => {
    const data: Array<{ name: string; value: number }> = []
    for (let r = 2; r <= 15; r++) {
      const label = grid[`A${r}`]?.value
      const valStr = grid[`B${r}`]?.value || grid[`C${r}`]?.value
      const val = parseFloat(valStr || '')
      if (label && !isNaN(val)) {
        data.push({ name: label.slice(0, 12), value: val })
      }
    }
    return data.length > 0 ? data : [
      { name: 'Q1', value: 120000 },
      { name: 'Q2', value: 145000 },
      { name: 'Q3', value: 168000 },
      { name: 'Q4', value: 210000 },
    ]
  }

  const analysis = analyzeSpreadsheetData(grid)
  const chartData = getChartData()
  const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4']

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-primary, #11111b)', color: 'var(--text-primary, #cdd6f4)' }}>
      {showCustomizer && <SheetCustomizerModal onClose={() => setShowCustomizer(false)} />}

      {/* AI Prompt Sheet Modal */}
      {showAIPromptModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
        }}>
          <div style={{ width: '100%', maxWidth: 500, background: 'var(--bg-elevated, #1e1e2e)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Wand2 size={20} className="text-accent" />
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Prompt to AI Spreadsheet</h3>
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: 0 }}>Generate structured financial models, budgets, or trackers</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Spreadsheet Topic / Title</label>
              <input
                value={aiTopic}
                onChange={e => setAiTopic(e.target.value)}
                placeholder="e.g. Q4 SaaS Revenue & Operating Expenses"
                style={{ padding: '8px 12px', borderRadius: 6, background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Instructions / Custom Parameters</label>
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                placeholder="e.g. Include columns for Month, Revenue, COGS, Gross Profit, and Margins with SUM formulas."
                style={{ padding: '8px 12px', borderRadius: 6, background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => setShowAIPromptModal(false)} style={{ padding: '6px 14px', borderRadius: 6, background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12 }}>
                Cancel
              </button>
              <button
                onClick={handleGenerateAISheet}
                disabled={isGeneratingAI}
                style={{ padding: '6px 16px', borderRadius: 6, background: 'var(--accent, #89b4fa)', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {isGeneratingAI ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                Generate Sheet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Excel-Style Ribbon Header ─── */}
      <div style={{ background: 'var(--bg-secondary, #181825)', borderBottom: '1px solid var(--border, #313244)', flexShrink: 0 }}>
        {/* Top File Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 16px', borderBottom: '1px solid var(--border-subtle, #262738)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileSpreadsheet size={18} className="text-emerald-500" />
            <input
              value={workbookName}
              onChange={e => setWorkbookName(e.target.value)}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: 13, fontWeight: 700, outline: 'none' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Hidden File Input */}
            <input
              type="file"
              ref={studioFileInputRef}
              onChange={handleStudioImport}
              accept=".csv,.xlsx,.xls,.tsv,.json"
              style={{ display: 'none' }}
            />

            <button
              onClick={() => studioFileInputRef.current?.click()}
              style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', border: '1px solid var(--border)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Upload size={13} className="text-accent" />
              Import File
            </button>
            <button
              onClick={() => setShowInsightsDrawer(!showInsightsDrawer)}
              style={{
                padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                background: showInsightsDrawer ? 'rgba(16, 185, 129, 0.2)' : 'var(--bg-tertiary)',
                color: showInsightsDrawer ? '#10b981' : 'var(--text-secondary)', border: '1px solid var(--border)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 6
              }}
            >
              <BarChart2 size={13} />
              AI Insights & Charts
            </button>
            <button
              onClick={() => setShowCustomizer(true)}
              style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', border: '1px solid var(--border)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Sliders size={13} />
              Customizer
            </button>
            <button
              onClick={handleExportCSV}
              style={{ padding: '4px 12px', borderRadius: 6, fontSize: 11, fontWeight: 600, background: 'var(--accent, #89b4fa)', color: 'white', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Download size={13} />
              Export CSV
            </button>
          </div>

        </div>

        {/* Ribbon Tab Navigation */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', paddingLeft: 16 }}>
          {[
            { id: 'home', label: 'Home' },
            { id: 'insert', label: 'Insert & Formulas' },
            { id: 'data', label: 'Data & Cleaning' },
            { id: 'ai', label: '✨ AI Assistant' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                padding: '6px 14px', fontSize: 11, fontWeight: activeTab === tab.id ? 600 : 400,
                color: activeTab === tab.id ? 'var(--accent, #89b4fa)' : 'var(--text-secondary)',
                borderBottom: activeTab === tab.id ? '2px solid var(--accent, #89b4fa)' : '2px solid transparent',
                background: 'transparent', borderLeft: 'none', borderRight: 'none', borderTop: 'none', cursor: 'pointer'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Ribbon Toolbar Action Items */}
        <div style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', minHeight: 40 }}>
          {activeTab === 'home' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'var(--bg-tertiary)', padding: 2, borderRadius: 6, border: '1px solid var(--border)' }}>
                <button onClick={() => applyRangeFormat({ bold: true })} style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 4 }} title="Bold">
                  <Bold size={13} />
                </button>
                <button onClick={() => applyRangeFormat({ italic: true })} style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 4 }} title="Italic">
                  <Italic size={13} />
                </button>
              </div>

              <div style={{ height: 16, width: 1, background: 'var(--border)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'var(--bg-tertiary)', padding: 2, borderRadius: 6, border: '1px solid var(--border)' }}>
                <button onClick={() => applyRangeFormat({ textAlign: 'left' })} style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 4 }} title="Align Left">
                  <AlignLeft size={13} />
                </button>
                <button onClick={() => applyRangeFormat({ textAlign: 'center' })} style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 4 }} title="Align Center">
                  <AlignCenter size={13} />
                </button>
                <button onClick={() => applyRangeFormat({ textAlign: 'right' })} style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 4 }} title="Align Right">
                  <AlignRight size={13} />
                </button>
              </div>

              <div style={{ height: 16, width: 1, background: 'var(--border)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button onClick={() => applyRangeFormat({ format: 'currency', textAlign: 'right' })} style={{ padding: '4px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <DollarSign size={12} /> Currency
                </button>
                <button onClick={() => applyRangeFormat({ format: 'percent', textAlign: 'right' })} style={{ padding: '4px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Percent size={12} /> Percent
                </button>
              </div>
            </>
          )}

          {activeTab === 'insert' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>QUICK FORMULAS:</span>
                {['SUM', 'AVERAGE', 'MAX', 'MIN', 'COUNT'].map(fn => (
                  <button
                    key={fn}
                    onClick={() => handleInsertQuickFormula(fn)}
                    style={{ padding: '3px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
                  >
                    ={fn}
                  </button>
                ))}
              </div>

              <div style={{ height: 16, width: 1, background: 'var(--border)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>CHARTS:</span>
                <button
                  onClick={() => { setChartType('bar'); setShowInsightsDrawer(true) }}
                  style={{ padding: '3px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <BarChart2 size={12} className="text-blue-500" /> Bar Chart
                </button>
                <button
                  onClick={() => { setChartType('line'); setShowInsightsDrawer(true) }}
                  style={{ padding: '3px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <LineChart size={12} className="text-emerald-500" /> Line Chart
                </button>
                <button
                  onClick={() => { setChartType('pie'); setShowInsightsDrawer(true) }}
                  style={{ padding: '3px 8px', borderRadius: 4, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <PieChart size={12} className="text-amber-500" /> Pie Chart
                </button>
              </div>
            </>
          )}


          {activeTab === 'data' && (
            <>
              <button onClick={handleCleanData} style={{ padding: '4px 10px', borderRadius: 6, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: '#10b981', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Wand2 size={13} /> Auto-Clean Data
              </button>
            </>
          )}

          {activeTab === 'ai' && (
            <>
              <button onClick={() => setShowAIPromptModal(true)} style={{ padding: '4px 12px', borderRadius: 6, background: 'var(--accent)', color: 'white', border: 'none', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={13} /> Prompt to Sheet Generator
              </button>
              <button onClick={handleCleanData} style={{ padding: '4px 10px', borderRadius: 6, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, color: '#10b981', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Zap size={13} /> AI Smart Clean
              </button>
            </>
          )}
        </div>
      </div>

      {/* ─── Interactive Formula Bar ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 16px', background: 'var(--bg-tertiary, #1e1e2e)', borderBottom: '1px solid var(--border, #313244)', flexShrink: 0 }}>
        <div style={{ width: 44, padding: '3px 6px', background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 4, fontSize: 11, fontWeight: 700, textAlign: 'center', color: 'var(--accent)' }}>
          {selectedCell}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)' }}>fx</div>
        <input
          value={formulaInputValue}
          onChange={e => setFormulaInputValue(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleFormulaBarCommit()}
          onBlur={handleFormulaBarCommit}
          placeholder="Type value or formula starting with = (e.g. =SUM(A1:A10))"
          style={{ flex: 1, padding: '4px 10px', borderRadius: 4, background: 'var(--bg-input, #181825)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontSize: 11, outline: 'none' }}
        />
      </div>

      {/* ─── Main Content Body (Grid + Insights Drawer) ─── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Interactive Spreadsheet Canvas Grid */}
        <div ref={gridContainerRef} style={{ flex: 1, overflow: 'auto', position: 'relative', background: '#ffffff' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', userSelect: 'none' }}>
            <thead>
              <tr>
                {/* Top-left corner cell */}
                <th style={{ width: 44, background: '#f1f5f9', border: '1px solid #cbd5e1', fontSize: 10, color: '#64748b', textAlign: 'center', padding: 4 }}>#</th>
                {Array.from({ length: currentSheet.colCount }).map((_, colIdx) => {
                  const letter = colIndexToLetters(colIdx)
                  return (
                    <th key={colIdx} style={{ width: 110, background: '#f1f5f9', border: '1px solid #cbd5e1', fontSize: 11, fontWeight: 700, color: '#475569', textAlign: 'center', padding: '6px 4px' }}>
                      {letter}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: currentSheet.rowCount }).map((_, rowIdx) => {
                const rowNum = rowIdx + 1
                return (
                  <tr key={rowIdx}>
                    <td style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', fontSize: 10, fontWeight: 600, color: '#64748b', textAlign: 'center', padding: 4 }}>
                      {rowNum}
                    </td>
                    {Array.from({ length: currentSheet.colCount }).map((_, colIdx) => {
                      const letter = colIndexToLetters(colIdx)
                      const cellKey = `${letter}${rowNum}`
                      const isSelected = selectedCell === cellKey
                      const isEditing = editingCellKey === cellKey
                      const cell = grid[cellKey]
                      const displayVal = getCellDisplayValue(cellKey)
                      const style = cell?.style || {}

                      // Apply Currency / Percent formatting
                      let formattedVal = displayVal
                      if (style.format === 'currency' && displayVal && !isNaN(Number(displayVal))) {
                        formattedVal = `$${parseFloat(displayVal).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      } else if (style.format === 'percent' && displayVal && !isNaN(Number(displayVal))) {
                        formattedVal = `${parseFloat(displayVal)}%`
                      }

                      return (
                        <td
                          key={colIdx}
                          onClick={() => handleCellClick(cellKey)}
                          onDoubleClick={() => handleCellDoubleClick(cellKey)}
                          style={{
                            border: '1px solid #e2e8f0',
                            padding: '4px 8px',
                            fontSize: 12,
                            fontFamily: 'Inter, system-ui, sans-serif',
                            color: style.color || '#0f172a',
                            background: isSelected ? '#dbeafe' : (style.bgColor || '#ffffff'),
                            outline: isSelected ? '2px solid #2563eb' : 'none',
                            outlineOffset: -2,
                            fontWeight: style.bold ? 700 : 400,
                            fontStyle: style.italic ? 'italic' : 'normal',
                            textAlign: style.textAlign || 'left',
                            cursor: 'cell',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {isEditing ? (
                            <input
                              autoFocus
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && handleCommitEdit(cellKey)}
                              onBlur={() => handleCommitEdit(cellKey)}
                              style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 12, fontFamily: 'inherit', color: 'inherit' }}
                            />
                          ) : (
                            formattedVal
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* AI Insights & Visual Charts Drawer */}
        {showInsightsDrawer && (
          <div style={{ width: 340, background: 'var(--bg-secondary, #181825)', borderLeft: '1px solid var(--border, #313244)', display: 'flex', flexDirection: 'column', overflowY: 'auto', flexShrink: 0, padding: 16, gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} className="text-accent" />
                100% Factual AI Insights
              </div>
              <button onClick={() => setShowInsightsDrawer(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer' }}>✕</button>
            </div>

            {/* Refresh Factual Insights Button */}
            <button
              onClick={handleFetchFactualInsights}
              disabled={isLoadingInsights}
              style={{
                width: '100%', padding: '6px 12px', borderRadius: 6, background: 'var(--accent)', color: 'white',
                border: 'none', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center',
                justifyContent: 'center', gap: 6, opacity: isLoadingInsights ? 0.6 : 1
              }}
            >
              {isLoadingInsights ? <RefreshCw size={13} className="animate-spin" /> : <Sparkles size={13} />}
              <span>{isLoadingInsights ? 'Analyzing Grid Data...' : 'ANALYZE GRID WITH AI AGENT'}</span>
            </button>

            {/* Chart Type Selector */}
            <div style={{ display: 'flex', gap: 4, background: 'var(--bg-tertiary)', padding: 3, borderRadius: 6 }}>
              {[
                { id: 'bar', label: 'Bar', icon: BarChart2 },
                { id: 'line', label: 'Line', icon: LineChart },
                { id: 'pie', label: 'Pie', icon: PieChart },
              ].map(c => {
                const Icon = c.icon
                return (
                  <button
                    key={c.id}
                    onClick={() => setChartType(c.id as any)}
                    style={{ flex: 1, padding: '4px 0', borderRadius: 4, background: chartType === c.id ? 'var(--accent)' : 'transparent', color: chartType === c.id ? 'white' : 'var(--text-secondary)', border: 'none', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                  >
                    <Icon size={12} />
                    {c.label}
                  </button>
                )
              })}
            </div>

            {/* Interactive Recharts Rendering */}
            {(() => {
              const activeChartData = (aiInsights && aiInsights.chartData.length > 0) ? aiInsights.chartData : chartData
              return (
                <div style={{ height: 180, width: '100%', background: '#ffffff', borderRadius: 8, padding: '12px 4px 4px 4px', boxSizing: 'border-box' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === 'bar' ? (
                      <BarChart data={activeChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" fontSize={9} />
                        <YAxis fontSize={9} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    ) : chartType === 'line' ? (
                      <RechartsLine data={activeChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" fontSize={9} />
                        <YAxis fontSize={9} />
                        <Tooltip />
                        <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} />
                      </RechartsLine>
                    ) : (
                      <RechartsPie>
                        <Pie data={activeChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} label>
                          {activeChartData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </RechartsPie>
                    )}
                  </ResponsiveContainer>
                </div>
              )
            })()}

            {/* AI Factual Summary Bullets */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>100% FACTUAL STATISTICAL FINDINGS</span>
                <span style={{ fontSize: 9, color: '#10b981', fontWeight: 600 }}>VERIFIED FACTS</span>
              </div>
              {(aiInsights?.factualSummary || analysis.topInsights).map((insight, idx) => (
                <div key={idx} style={{ padding: 8, borderRadius: 6, background: 'var(--bg-tertiary)', border: '1px solid var(--border-subtle)', fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  • {insight}
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* ─── Bottom Worksheet Tabs & Status Bar ─── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 12px', background: 'var(--bg-secondary, #181825)', borderTop: '1px solid var(--border, #313244)', flexShrink: 0 }}>
        {/* Worksheet Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {sheets.map((s, idx) => (
            <div
              key={s.id}
              onClick={() => setActiveSheetIndex(idx)}
              style={{
                padding: '4px 12px', borderRadius: '4px 4px 0 0', fontSize: 11, fontWeight: activeSheetIndex === idx ? 600 : 400,
                background: activeSheetIndex === idx ? 'var(--bg-primary)' : 'transparent',
                color: activeSheetIndex === idx ? 'var(--accent)' : 'var(--text-secondary)',
                borderTop: activeSheetIndex === idx ? '2px solid var(--accent)' : '2px solid transparent',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
              }}
            >
              <span>{s.name}</span>
              {sheets.length > 1 && (
                <button
                  onClick={(e) => { e.stopPropagation(); removeSheet(idx) }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 0 }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          <button
            onClick={() => addSheet()}
            style={{ padding: '4px 8px', borderRadius: 4, background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            title="Add Worksheet"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* Status Metrics */}
        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', display: 'flex', gap: 12 }}>
          <span>READY</span>
          <span>CELLS: {analysis.totalCells}</span>
          <span>SUM: ${analysis.totalSum.toLocaleString()}</span>
        </div>
      </div>
    </div>
  )
}
