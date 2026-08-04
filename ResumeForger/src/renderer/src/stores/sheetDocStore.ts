import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CellStyle {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  color?: string
  bgColor?: string
  textAlign?: 'left' | 'center' | 'right'
  format?: 'general' | 'number' | 'currency' | 'percent' | 'date'
  fontSize?: string
}


export interface CellData {
  value: string
  formula?: string
  computed?: string
  style?: CellStyle
}

export interface SheetData {
  id: string
  name: string
  grid: Record<string, CellData> // e.g. { "A1": { value: "100" }, "B1": { value: "=A1*2" } }
  rowCount: number
  colCount: number
}

export interface SpreadsheetConfig {
  theme: 'classic' | 'modern' | 'executive' | 'emerald' | 'dark'
  showGridlines: boolean
  showHeaders: boolean
  autoCalculate: boolean
}

interface SheetDocState {
  // Current active workbook
  workbookName: string
  sheets: SheetData[]
  activeSheetIndex: number
  selectedCell: string // e.g. "A1"
  selectedRange: { start: string; end: string } | null
  formulaInputValue: string
  
  // Customizer Configuration
  config: SpreadsheetConfig
  
  // Actions
  setWorkbookName: (name: string) => void
  setSheets: (sheets: SheetData[]) => void
  setActiveSheetIndex: (index: number) => void
  addSheet: (name?: string) => void
  removeSheet: (index: number) => void
  renameSheet: (index: number, newName: string) => void
  setSelectedCell: (cellKey: string) => void
  setSelectedRange: (range: { start: string; end: string } | null) => void
  setFormulaInputValue: (val: string) => void
  updateCell: (cellKey: string, data: Partial<CellData>) => void
  applyRangeFormat: (format: Partial<CellStyle>) => void
  updateConfig: (updates: Partial<SpreadsheetConfig>) => void
  resetWorkbook: () => void
}

const DEFAULT_GRID: Record<string, CellData> = {
  A1: { value: 'Item', style: { bold: true, bgColor: '#f1f5f9' } },
  B1: { value: 'Category', style: { bold: true, bgColor: '#f1f5f9' } },
  C1: { value: 'Amount ($)', style: { bold: true, bgColor: '#f1f5f9', textAlign: 'right' } },
  A2: { value: 'Software Subscription' },
  B2: { value: 'Operations' },
  C2: { value: '299', style: { textAlign: 'right', format: 'currency' } },
  A3: { value: 'Cloud Infrastructure' },
  B3: { value: 'Engineering' },
  C3: { value: '1250', style: { textAlign: 'right', format: 'currency' } },
  A4: { value: 'Marketing Campaigns' },
  B4: { value: 'Growth' },
  C4: { value: '800', style: { textAlign: 'right', format: 'currency' } },
  A5: { value: 'Total Operating Expenses', style: { bold: true } },
  B5: { value: '' },
  C5: { value: '=SUM(C2:C4)', formula: '=SUM(C2:C4)', style: { bold: true, textAlign: 'right', format: 'currency', bgColor: '#e2e8f0' } },
}

const DEFAULT_SHEET: SheetData = {
  id: 'sheet-1',
  name: 'Budget Summary',
  grid: DEFAULT_GRID,
  rowCount: 30,
  colCount: 12,
}

const DEFAULT_CONFIG: SpreadsheetConfig = {
  theme: 'modern',
  showGridlines: true,
  showHeaders: true,
  autoCalculate: true,
}

export const useSheetDocStore = create<SheetDocState>()(
  persist(
    (set, get) => ({
      workbookName: 'Financial_Model.xlsx',
      sheets: [DEFAULT_SHEET],
      activeSheetIndex: 0,
      selectedCell: 'A1',
      selectedRange: null,
      formulaInputValue: 'Item',
      config: DEFAULT_CONFIG,

      setWorkbookName: (name) => set({ workbookName: name }),

      setSheets: (sheets) => set({ sheets, activeSheetIndex: 0, selectedCell: 'A1', formulaInputValue: sheets[0]?.grid['A1']?.value || '' }),

      setActiveSheetIndex: (index) => {
        const sheets = get().sheets
        if (sheets[index]) {
          const firstVal = sheets[index].grid['A1']?.formula || sheets[index].grid['A1']?.value || ''
          set({ activeSheetIndex: index, selectedCell: 'A1', formulaInputValue: firstVal })
        }
      },

      addSheet: (name) => {
        const sheets = get().sheets
        const newSheetName = name || `Sheet${sheets.length + 1}`
        const newSheet: SheetData = {
          id: `sheet-${Date.now()}`,
          name: newSheetName,
          grid: {},
          rowCount: 30,
          colCount: 12,
        }
        set({ sheets: [...sheets, newSheet], activeSheetIndex: sheets.length })
      },

      removeSheet: (index) => {
        const sheets = get().sheets
        if (sheets.length <= 1) return
        const nextSheets = sheets.filter((_, i) => i !== index)
        set({ sheets: nextSheets, activeSheetIndex: Math.min(get().activeSheetIndex, nextSheets.length - 1) })
      },

      renameSheet: (index, newName) => {
        const sheets = [...get().sheets]
        if (sheets[index]) {
          sheets[index] = { ...sheets[index], name: newName }
          set({ sheets })
        }
      },

      setSelectedCell: (cellKey) => {
        const activeSheet = get().sheets[get().activeSheetIndex]
        const cellData = activeSheet?.grid[cellKey]
        const val = cellData?.formula || cellData?.value || ''
        set({ selectedCell: cellKey, formulaInputValue: val })
      },

      setSelectedRange: (range) => set({ selectedRange: range }),

      setFormulaInputValue: (val) => set({ formulaInputValue: val }),

      updateCell: (cellKey, data) => {
        const { sheets, activeSheetIndex } = get()
        const currentSheet = sheets[activeSheetIndex]
        if (!currentSheet) return

        const existingCell = currentSheet.grid[cellKey] || { value: '' }
        const isFormula = data.value?.startsWith('=') || data.formula?.startsWith('=')
        const updatedCell: CellData = {
          ...existingCell,
          ...data,
          formula: isFormula ? (data.formula || data.value) : undefined,
        }

        const newGrid = { ...currentSheet.grid, [cellKey]: updatedCell }
        const updatedSheets = [...sheets]
        updatedSheets[activeSheetIndex] = { ...currentSheet, grid: newGrid }

        set({ sheets: updatedSheets })
      },

      applyRangeFormat: (format) => {
        const { sheets, activeSheetIndex, selectedCell, selectedRange } = get()
        const currentSheet = sheets[activeSheetIndex]
        if (!currentSheet) return

        const cellsToFormat: string[] = []
        if (selectedRange) {
          // Add range cells if needed
          cellsToFormat.push(selectedCell)
        } else {
          cellsToFormat.push(selectedCell)
        }

        const newGrid = { ...currentSheet.grid }
        for (const cellKey of cellsToFormat) {
          const existing = newGrid[cellKey] || { value: '' }
          newGrid[cellKey] = {
            ...existing,
            style: { ...existing.style, ...format },
          }
        }

        const updatedSheets = [...sheets]
        updatedSheets[activeSheetIndex] = { ...currentSheet, grid: newGrid }
        set({ sheets: updatedSheets })
      },

      updateConfig: (updates) => set((s) => ({ config: { ...s.config, ...updates } })),

      resetWorkbook: () => set({
        workbookName: 'Financial_Model.xlsx',
        sheets: [DEFAULT_SHEET],
        activeSheetIndex: 0,
        selectedCell: 'A1',
        selectedRange: null,
        formulaInputValue: 'Item',
        config: DEFAULT_CONFIG,
      })
    }),
    {
      name: 'awms-sheet-maker-store',
    }
  )
)
