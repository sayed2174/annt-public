/**
 * 📝 Word Service - Client-Side Serverless LangGraph Communication Layer
 * 100% Pure Client-Side Execution Layer
 */

import {
  prepareDocumentServerless,
  refineDocumentServerless,
  inlineAIServerless,
  AgentPrepRequest as ServerlessPrepRequest,
  RefineDocumentRequest as ServerlessRefineRequest
} from './langchainWordAgent'
import { generateClientDocxBlob, saveClientDocxFile, parseDocxArrayBufferToHtml, cleanWordHtml } from './serverlessDocxEngine'

export interface ExportDocxRequest {
  title: string
  content_html: string
  pageSize?: string
  orientation?: string
  margins?: Record<string, number>
  fontName?: string
  fontSize?: string
}

export interface AgentPrepRequest {
  session_id?: string
  topic: string
  outline?: string[]
  chapters?: Array<{ title: string; sections: string[]; target_pages: number }>
  page_target?: number
  model?: string
  provider?: string
  grounded_only?: boolean
  bibliography_style?: string
  serverless?: boolean
  base_url?: string
}

export interface RefineDocumentRequest {
  session_id?: string
  document_title?: string
  content_html: string
  query: string
  selected_html?: string
  model?: string
  provider?: string
  include_diagrams?: boolean
  bibliography_style?: string
  serverless?: boolean
  base_url?: string
}

export interface InlineAIRequest {
  text: string
  action: string
  target_lang?: string
  model?: string
}

export interface AutocompleteRequest {
  context: string
  model?: string
}

export interface DiagramRequest {
  prompt: string
  model?: string
}

export const wordAPI = {
  /**
   * Refine or update document using AI user query (Serverless Execution)
   */
  refineDocumentStream: async (
    data: RefineDocumentRequest,
    _abortSignal?: AbortSignal
  ): Promise<Response> => {
    const stream = refineDocumentServerless(data as ServerlessRefineRequest)
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            controller.enqueue(new TextEncoder().encode(chunk))
          }
          controller.close()
        } catch (e) {
          controller.error(e)
        }
      }
    })
    return new Response(readable, {
      headers: { 'Content-Type': 'text/event-stream' }
    })
  },

  /**
   * Prepare document draft with grounded research (Serverless Execution)
   */
  agentPrepareStream: async (
    data: AgentPrepRequest,
    _abortSignal?: AbortSignal
  ): Promise<Response> => {
    const stream = prepareDocumentServerless(data as ServerlessPrepRequest)
    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            controller.enqueue(new TextEncoder().encode(chunk))
          }
          controller.close()
        } catch (e) {
          controller.error(e)
        }
      }
    })
    return new Response(readable, { headers: { 'Content-Type': 'text/event-stream' } })
  },

  /**
   * Inline AI helper (Serverless Execution)
   */
  inlineAI: async (text: string, action: string, model: string = 'gemini-1.5-flash'): Promise<{ result: string; content: string }> => {
    return await inlineAIServerless(text, action, model)
  },

  /**
   * Autocomplete suggestion
   */
  autocomplete: async (_contextStr: string | AutocompleteRequest): Promise<{ suggestion: string; completion: string }> => {
    return { suggestion: '', completion: '' }
  },

  /**
   * Prompt to Mermaid Diagram
   */
  generateDiagram: async (_promptStr: string | DiagramRequest): Promise<{ svg: string; diagram_html: string; mermaid_code: string }> => {
    return { svg: '', diagram_html: '', mermaid_code: '' }
  },

  /**
   * Get document preset configurations
   */
  getPresets: async (): Promise<{ presets: any }> => {
    return { presets: {} }
  },

  /**
   * Export document to .docx (Client-Side Blob Generation)
   */
  exportDocx: async (data: ExportDocxRequest): Promise<Blob> => {
    return generateClientDocxBlob(data)
  },

  /**
   * Save document to local disk
   */
  saveLocal: async (data: ExportDocxRequest, filePath: string): Promise<boolean> => {
    return await saveClientDocxFile(data, filePath)
  },

  /**
   * Import .docx file or file path to HTML
   */
  importDocx: async (file?: File, filePath?: string): Promise<{ content_html: string; page_settings: any }> => {
    // 1. Native Tauri Rust IPC command
    if (filePath) {
      try {
        const { invoke } = await import('@tauri-apps/api/core')
        const tauriRes = await invoke<{ content_html: string; page_settings: any }>('word_import_docx', { filePath, file_path: filePath })
        if (tauriRes && tauriRes.content_html) {
          const cleaned = cleanWordHtml(tauriRes.content_html)
          return {
            content_html: cleaned,
            page_settings: tauriRes.page_settings || { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
          }
        }
      } catch (tauriErr) {
        console.warn('Tauri native word_import_docx skipped/failed:', tauriErr)
      }

      // Try dev_read_file_native directly
      try {
        const { invoke } = await import('@tauri-apps/api/core')
        const rawContent = await invoke<string>('dev_read_file_native', { path: filePath })
        if (rawContent && rawContent.trim()) {
          const cleaned = cleanWordHtml(rawContent)
          if (cleaned && cleaned.length > 5 && !rawContent.startsWith('PK')) {
            return {
              content_html: cleaned,
              page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
            }
          }
        }
      } catch (nativeErr) {
        console.warn('dev_read_file_native skipped/failed:', nativeErr)
      }
    }

    // 2. Fallback: Electron IPC if available
    if (filePath && typeof window !== 'undefined' && (window as any).electronAPI?.fs?.readFile) {
      try {
        const res = await (window as any).electronAPI.fs.readFile(filePath)
        if (res && res.content) {
          const cleaned = cleanWordHtml(res.content)
          return {
            content_html: cleaned,
            page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
          }
        }
      } catch (readErr) {
        console.warn('Local FS docx read error:', readErr)
      }
    }

    // 3. Fallback: Client-Side JSZip arrayBuffer parser if File object supplied
    if (file) {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const parsedHtml = await parseDocxArrayBufferToHtml(arrayBuffer)
        if (parsedHtml) {
          return {
            content_html: cleanWordHtml(parsedHtml),
            page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
          }
        }
      } catch (zipErr) {
        console.warn('JSZip parse error:', zipErr)
      }
    }

    return {
      content_html: '<p>Start typing your document here...</p>',
      page_settings: { pageSize: 'A4', orientation: 'portrait', margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 } }
    }
  }
}

export default wordAPI
