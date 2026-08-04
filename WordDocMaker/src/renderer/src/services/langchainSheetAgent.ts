/**
 * 📊 LangChain Serverless Sheet Agent Engine
 * Runs 100% Client-Side using @langchain/core & LLM models (Gemini, Ollama, OpenAI, Mistral).
 * Generates spreadsheets, formulas, data cleaning, and insights dynamically via LLM models.
 */

import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { getClientModel } from './langchainWordAgent'
import { CellData, SheetData } from '../stores/sheetDocStore'
import { colIndexToLetters } from './serverlessSheetEngine'

export interface GenerateSheetRequest {
  topic: string
  instructions?: string
  targetRows?: number
  targetCols?: number
  targetSheets?: number
  model?: string
  provider?: string
  mode?: 'auto' | 'append' | 'overwrite'
  existingGrid?: Record<string, CellData>
}

export interface SheetLLMResponse {
  title: string
  headers: string[]
  rows: Array<Array<{ value: string; formula?: string; format?: 'currency' | 'number' | 'percent' | 'general'; bold?: boolean }>>
  summaryRow?: Array<{ value: string; formula?: string; format?: 'currency' | 'number' | 'percent' | 'general'; bold?: boolean }>
}

/**
 * Generate or Append a complete multi-column spreadsheet with formulas and formatting using LangChain LLM
 */
export async function generateSheetServerless(req: GenerateSheetRequest): Promise<SheetData> {
  const llm = getClientModel(req.model || 'gemini-1.5-flash', req.provider)
  const topic = req.topic || 'Financial Analysis'
  const instructions = req.instructions || ''
  const targetRows = req.targetRows || 6
  const targetCols = req.targetCols || 4

  // Check if prompt requests appending to existing data
  const isAppendRequest = req.mode === 'append' || (
    !!req.existingGrid &&
    Object.keys(req.existingGrid).length > 0 &&
    /add|append|more|extend|continue|extra|additional|insert/i.test(`${topic} ${instructions}`)
  ) && req.mode !== 'overwrite'

  if (isAppendRequest && req.existingGrid) {
    return appendSheetRowsServerless(req, llm)
  }

  const systemPrompt = `You are an expert Excel & Data Analyst AI Agent.
Your task is to generate a comprehensive, realistic, and structured spreadsheet dataset for the topic requested.
You MUST output ONLY valid JSON matching this exact TypeScript schema (no markdown wrappers, no commentary):

{
  "title": "Spreadsheet Title",
  "headers": ["Column 1 Name", "Column 2 Name", "Column 3 Name", "Column 4 Name"],
  "rows": [
    [
      { "value": "Row 1 Col 1 Label", "bold": false },
      { "value": "120000", "format": "currency" },
      { "value": "45000", "format": "currency" },
      { "value": "=B2-C2", "formula": "=B2-C2", "format": "currency" }
    ]
  ],
  "summaryRow": [
    { "value": "Total / Summary", "bold": true },
    { "value": "=SUM(B2:B7)", "formula": "=SUM(B2:B7)", "format": "currency", "bold": true },
    { "value": "=SUM(C2:C7)", "formula": "=SUM(C2:C7)", "format": "currency", "bold": true },
    { "value": "=SUM(D2:D7)", "formula": "=SUM(D2:D7)", "format": "currency", "bold": true }
  ]
}

CRITICAL CONSTRAINTS:
1. Generate EXACTLY ${targetCols} columns.
2. Generate EXACTLY ${targetRows} data rows.
3. For numeric calculations (totals, margins, profits, differences), use Excel formulas starting with '=' (e.g. '=B2-C2', '=SUM(B2:B7)').
4. Set appropriate format tags ('currency', 'percent', 'number', 'general').
5. DO NOT include any model info, query info, or meta commentary rows.`

  const userPrompt = `TOPIC: ${topic}
INSTRUCTIONS: ${instructions || 'Generate a clean professional spreadsheet model.'}
TARGET ROWS: ${targetRows}
TARGET COLUMNS: ${targetCols}`

  try {
    const response = await llm.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(userPrompt),
    ])

    const responseText = typeof response.content === 'string'
      ? response.content
      : (response.content as any[]).map(c => c.text || '').join('')

    const jsonMatch = responseText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('Model did not return valid JSON')

    const parsed: SheetLLMResponse = JSON.parse(jsonMatch[0])
    const grid: Record<string, CellData> = {}

    // Clean Header Row starts cleanly at Row 1 (A1, B1, C1...)
    parsed.headers.forEach((headerName, colIdx) => {
      const cellKey = `${colIndexToLetters(colIdx)}1`
      const isRight = colIdx > 0
      grid[cellKey] = {
        value: headerName,
        style: {
          bold: true,
          bgColor: '#1e293b',
          color: '#ffffff',
          textAlign: isRight ? 'right' : 'left',
        }
      }
    })

    // Clean Data Rows start at Row 2 (A2, B2, C2...)
    parsed.rows.forEach((row, rowIdx) => {
      const rNum = rowIdx + 2
      row.forEach((colItem, colIdx) => {
        const cellKey = `${colIndexToLetters(colIdx)}${rNum}`
        grid[cellKey] = {
          value: colItem.value,
          formula: colItem.formula,
          style: {
            bold: colItem.bold,
            textAlign: colIdx === 0 ? 'left' : 'right',
            format: colItem.format || (colIdx === 0 ? 'general' : 'number'),
          }
        }
      })
    })

    // Clean Summary Row if present
    if (parsed.summaryRow && parsed.summaryRow.length > 0) {
      const summaryRNum = parsed.rows.length + 2
      parsed.summaryRow.forEach((colItem, colIdx) => {
        const cellKey = `${colIndexToLetters(colIdx)}${summaryRNum}`
        grid[cellKey] = {
          value: colItem.value,
          formula: colItem.formula,
          style: {
            bold: true,
            bgColor: '#f1f5f9',
            textAlign: colIdx === 0 ? 'left' : 'right',
            format: colItem.format || 'general',
          }
        }
      })
    }

    return {
      id: `sheet-langchain-${Date.now()}`,
      name: (parsed.title || topic).slice(0, 15),
      grid,
      rowCount: Math.max(30, parsed.rows.length + 5),
      colCount: Math.max(12, parsed.headers.length + 2),
    }
  } catch (error) {
    console.warn('LangChain Sheet Agent fallback triggered:', error)
    const { generateSheetFromPrompt } = await import('./serverlessSheetEngine')
    return generateSheetFromPrompt(topic, instructions)
  }
}

/**
 * Helper to append new data rows to an existing spreadsheet grid
 */
async function appendSheetRowsServerless(req: GenerateSheetRequest, llm: any): Promise<SheetData> {
  const existingGrid = req.existingGrid || {}
  const grid = { ...existingGrid }
  const targetRows = req.targetRows || 4

  // Find max row in existing grid
  let maxRow = 1
  Object.keys(grid).forEach(key => {
    const rowMatch = key.match(/\d+$/)
    if (rowMatch) {
      const r = parseInt(rowMatch[0], 10)
      if (r > maxRow) maxRow = r
    }
  })

  // Extract existing column headers from Row 1
  const existingHeaders: string[] = []
  for (let c = 0; c < 12; c++) {
    const colLet = colIndexToLetters(c)
    const val = grid[`${colLet}1`]?.value
    if (val) existingHeaders.push(val)
  }

  const systemPrompt = `You are an expert Excel & Data Analyst AI Agent.
The user wants to APPEND additional rows of data to an existing spreadsheet.
You MUST output ONLY valid JSON matching this exact TypeScript schema:

{
  "newRows": [
    [
      { "value": "Additional Item Label", "bold": false },
      { "value": "150000", "format": "currency" },
      { "value": "52000", "format": "currency" }
    ]
  ]
}`

  const userPrompt = `EXISTING HEADERS: ${existingHeaders.join(', ') || 'Item, Value'}
APPEND INSTRUCTIONS: ${req.topic} ${req.instructions}
ROWS TO APPEND: ${targetRows}`

  try {
    const response = await llm.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(userPrompt),
    ])

    const responseText = typeof response.content === 'string'
      ? response.content
      : (response.content as any[]).map(c => c.text || '').join('')

    const jsonMatch = responseText.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0])
      const newRows: Array<Array<{ value: string; formula?: string; format?: string; bold?: boolean }>> = parsed.newRows || []

      newRows.forEach((row, rowIdx) => {
        const rNum = maxRow + rowIdx + 1
        row.forEach((colItem, colIdx) => {
          const cellKey = `${colIndexToLetters(colIdx)}${rNum}`
          grid[cellKey] = {
            value: colItem.value,
            formula: colItem.formula,
            style: {
              bold: colItem.bold,
              textAlign: colIdx === 0 ? 'left' : 'right',
              format: (colItem.format as any) || 'general',
            }
          }
        })
      })
    }
  } catch (err) {
    console.warn('Append sheet rows error:', err)
  }

  return {
    id: `sheet-appended-${Date.now()}`,
    name: req.topic.slice(0, 15) || 'Appended Sheet',
    grid,
    rowCount: Math.max(30, maxRow + targetRows + 5),
    colCount: Math.max(12, existingHeaders.length + 2),
  }
}


export interface FactualInsightsResponse {
  factualSummary: string[]
  recommendedChart: 'bar' | 'line' | 'pie'
  chartTitle: string
  chartData: Array<{ name: string; value: number }>
}

/**
 * 100% Factual AI Agent Data Analysis & Visualization Specs
 */
export async function generateSheetInsightsServerless(
  grid: Record<string, CellData>,
  modelName = 'gemini-1.5-flash',
  providerName?: string
): Promise<FactualInsightsResponse> {
  const llm = getClientModel(modelName, providerName)

  // 1. Extract 100% factual raw cell data into text table representation
  const entries = Object.entries(grid).filter(([_, cell]) => cell && cell.value !== '')
  if (entries.length === 0) {
    return {
      factualSummary: ['Grid is empty. Add data or formulas to generate factual insights.'],
      recommendedChart: 'bar',
      chartTitle: 'Empty Dataset',
      chartData: [],
    }
  }

  // Format table rows
  const tableRows: string[] = []
  entries.forEach(([key, cell]) => {
    tableRows.push(`${key}: "${cell.value}"${cell.formula ? ` (Formula: ${cell.formula})` : ''}`)
  })

  // Compute exact mathematical facts
  const numericValues = entries.map(([_, c]) => parseFloat(c.value)).filter(n => !isNaN(n))
  const totalSum = numericValues.reduce((a, b) => a + b, 0)
  const avgVal = numericValues.length > 0 ? totalSum / numericValues.length : 0
  const maxVal = numericValues.length > 0 ? Math.max(...numericValues) : 0
  const minVal = numericValues.length > 0 ? Math.min(...numericValues) : 0

  const systemPrompt = `You are a 100% Strict Factual Data Science AI Agent.
Your job is to analyze the exact spreadsheet table provided and generate 100% factual statistical data insights and visual chart configurations.

STRICT FACTUALITY MANDATE:
1. Every number, percentage, bullet point, and trend MUST be 100% derived directly from the provided cell values and mathematical facts.
2. DO NOT invent, hallucinate, or assume any metrics or figures outside the provided data.
3. You MUST output ONLY valid JSON matching this exact TypeScript schema:

{
  "factualSummary": [
    "Fact 1: Total numerical sum across dataset is $...",
    "Fact 2: Maximum value observed is $... at cell ...",
    "Fact 3: Average metric value across ... data cells is $...",
    "Fact 4: Specific factual observation about the category comparison..."
  ],
  "recommendedChart": "bar",
  "chartTitle": "Chart Title Based on Actual Columns",
  "chartData": [
    { "name": "Category 1", "value": 120000 },
    { "name": "Category 2", "value": 145000 }
  ]
}`

  const userPrompt = `SPREADSHEET CELL DATA:
${tableRows.join('\n')}

COMPUTED MATHEMATICAL FACTS:
- Total Cells Populated: ${entries.length}
- Numeric Metrics Count: ${numericValues.length}
- Exact Total Sum: ${totalSum}
- Exact Average: ${avgVal.toFixed(2)}
- Exact Maximum Value: ${maxVal}
- Exact Minimum Value: ${minVal}

Analyze this dataset and return 100% factual insights and chart data JSON.`

  try {
    const response = await llm.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(userPrompt),
    ])

    const responseText = typeof response.content === 'string'
      ? response.content
      : (response.content as any[]).map(c => c.text || '').join('')

    const jsonMatch = responseText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('Invalid LLM JSON format')

    const parsed: FactualInsightsResponse = JSON.parse(jsonMatch[0])
    return {
      factualSummary: parsed.factualSummary || [
        `Total numerical metrics: ${numericValues.length} items totaling $${totalSum.toLocaleString()}.`,
        `Average value: $${avgVal.toFixed(2)}. Highest value: $${maxVal.toLocaleString()}.`,
      ],
      recommendedChart: parsed.recommendedChart || 'bar',
      chartTitle: parsed.chartTitle || 'Data Visualization',
      chartData: parsed.chartData && parsed.chartData.length > 0 ? parsed.chartData : [
        { name: 'Max', value: maxVal },
        { name: 'Avg', value: avgVal },
      ]
    }
  } catch (err) {
    console.warn('LangChain Factual Insights fallback:', err)
    return {
      factualSummary: [
        `Populated Cells: ${entries.length} cells detected.`,
        `Exact Total Sum: $${totalSum.toLocaleString()}.`,
        `Average Value: $${avgVal.toFixed(2)}.`,
        `Maximum Metric: $${maxVal.toLocaleString()}.`,
      ],
      recommendedChart: 'bar',
      chartTitle: 'Statistical Overview',
      chartData: entries.slice(1, 6).map(([k, c]) => ({
        name: k,
        value: parseFloat(c.value) || 0
      })).filter(d => d.value > 0)
    }
  }
}

