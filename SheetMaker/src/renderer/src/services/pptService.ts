/**
 * 🎨 PPT Maker Service - Hybrid API + Serverless Communication Layer
 * Supports both backend API mode and 100% client-side serverless mode.
 */

import { apiClient, API_URL, authHeaders } from './apiClient'
import { generatePresentationServerless, refinePresentationServerless } from './langchainPPTAgent'
import {
  generatePptxBlob,
  downloadPptxBlob,
  savePresentationToWorkspace,
  loadPresentationsFromWorkspace,
  deletePresentationFromWorkspace,
  loadPresentationFromWorkspace,
} from './serverlessPptxEngine'

export interface SlideContent {
  layout: string
  title: string
  subtitle?: string
  content?: string
  content_2?: string
  bullet_points?: string[]
  image_url?: string
  image_query?: string
  notes?: string
  order: number
}

export interface PresentationRequest {
  title: string
  subtitle?: string
  template: string
  color_scheme: string
  slides: SlideContent[]
  session_id?: string
  author?: string
  company?: string
}

export interface AIGenerateRequest {
  topic: string
  slide_count: number
  template: string
  color_scheme: string
  audience?: string
  key_points?: string[]
  session_id?: string
  model?: string
  provider?: string
  include_images?: boolean
}

export interface PPTQueryRequest {
  presentation_id?: string
  query: string
  active_slide_id?: string
  slides?: SlideContent[]
  title?: string
  subtitle?: string
  template?: string
  color_scheme?: string
  model?: string
  provider?: string
  session_id?: string
  include_images?: boolean
}

export interface PresentationResponse {
  id: string
  title: string
  filename: string
  slide_count: number
  download_url: string
  preview_url?: string
  created_at: string
  file_size: number
  slides?: SlideContent[]
  subtitle?: string
  template?: string
  color_scheme?: string
}

export interface TemplateInfo {
  id: string
  name: string
  description: string
  preview_image?: string
  color_schemes: string[]
}

export interface SlideTemplate {
  id: string
  name: string
  layout: string
  description: string
  preview?: string
}

// ─── Serverless Detection Helper ─────────────────────────────────

function isServerlessMode(): boolean {
  return true
}

// ─── Wrap AsyncGenerator into SSE Response ──────────────────────

function wrapGeneratorAsResponse(generator: AsyncGenerator<string>): Response {
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of generator) {
          controller.enqueue(new TextEncoder().encode(chunk))
        }
        controller.close()
      } catch (e) {
        controller.error(e)
      }
    }
  })
  return new Response(readable, { headers: { 'Content-Type': 'text/event-stream' } })
}

// ─── Hybrid PPT API ─────────────────────────────────────────────

export const pptAPI = {
  /**
   * Get available templates (embedded defaults fallback)
   */
  getTemplates: async (): Promise<TemplateInfo[]> => {
    if (isServerlessMode()) return [] // Store has defaults
    try {
      const response = await apiClient.get('/api/ppt/templates')
      return response.data
    } catch {
      return [] // Store has defaults
    }
  },

  /**
   * Get available color schemes (embedded defaults fallback)
   */
  getColorSchemes: async (): Promise<Record<string, any>> => {
    if (isServerlessMode()) return {} // Store has defaults
    try {
      const response = await apiClient.get('/api/ppt/color-schemes')
      return response.data
    } catch {
      return {} // Store has defaults
    }
  },

  /**
   * Get available slide layouts (embedded defaults fallback)
   */
  getSlideLayouts: async (): Promise<SlideTemplate[]> => {
    if (isServerlessMode()) return [] // Store has defaults
    try {
      const response = await apiClient.get('/api/ppt/slide-layouts')
      return response.data
    } catch {
      return [] // Store has defaults
    }
  },

  /**
   * Create a new presentation (Serverless: save to workspace + generate PPTX blob)
   */
  createPresentation: async (data: PresentationRequest): Promise<PresentationResponse> => {
    if (isServerlessMode()) {
      const id = `ppt-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
      const presentation = {
        id,
        title: data.title,
        subtitle: data.subtitle || '',
        template: data.template,
        color_scheme: data.color_scheme,
        slides: data.slides,
        slide_count: data.slides.length,
        author: data.author,
        company: data.company,
        created_at: new Date().toISOString(),
        filename: `${data.title || 'presentation'}.pptx`,
        file_size: 0,
        download_url: '',
      }

      // Save JSON to workspace
      await savePresentationToWorkspace(presentation)

      return presentation
    }

    const response = await apiClient.post('/api/ppt/create', data)
    return response.data
  },

  /**
   * Generate presentation using AI (Streaming — Hybrid Serverless/Backend)
   */
  generateWithAI: async (data: AIGenerateRequest): Promise<PresentationResponse> => {
    const response = await apiClient.post('/api/ppt/generate-ai', data)
    return response.data
  },

  /**
   * Generate presentation using AI (SSE Streaming — Hybrid Serverless/Backend)
   */
  generateWithAIStream: async (
    data: AIGenerateRequest,
    abortSignal?: AbortSignal
  ): Promise<Response> => {
    if (isServerlessMode()) {
      const stream = generatePresentationServerless({
        topic: data.topic,
        slide_count: data.slide_count,
        template: data.template,
        color_scheme: data.color_scheme,
        audience: data.audience,
        key_points: data.key_points,
        session_id: data.session_id,
        model: data.model,
        provider: data.provider,
        include_images: data.include_images,
      })
      return wrapGeneratorAsResponse(stream)
    }

    try {
      return await fetch(`${API_URL}/api/ppt/generate-ai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...authHeaders()
        },
        body: JSON.stringify(data),
        signal: abortSignal
      })
    } catch {
      // Fallback to serverless on backend failure
      const stream = generatePresentationServerless({
        topic: data.topic,
        slide_count: data.slide_count,
        template: data.template,
        color_scheme: data.color_scheme,
        audience: data.audience,
        key_points: data.key_points,
        session_id: data.session_id,
        model: data.model,
        provider: data.provider,
        include_images: data.include_images,
      })
      return wrapGeneratorAsResponse(stream)
    }
  },

  /**
   * Refine presentation using AI (SSE Streaming — Hybrid Serverless/Backend)
   */
  refineWithAIStream: async (
    data: PPTQueryRequest,
    abortSignal?: AbortSignal
  ): Promise<Response> => {
    if (isServerlessMode()) {
      const stream = refinePresentationServerless({
        presentation_id: data.presentation_id,
        query: data.query,
        active_slide_id: data.active_slide_id,
        slides: data.slides,
        title: data.title,
        subtitle: data.subtitle,
        template: data.template,
        color_scheme: data.color_scheme,
        model: data.model,
        provider: data.provider,
        session_id: data.session_id,
        include_images: data.include_images,
      })
      return wrapGeneratorAsResponse(stream)
    }

    try {
      return await fetch(`${API_URL}/api/ppt/refine-ai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...authHeaders()
        },
        body: JSON.stringify(data),
        signal: abortSignal
      })
    } catch {
      // Fallback to serverless
      const stream = refinePresentationServerless({
        presentation_id: data.presentation_id,
        query: data.query,
        active_slide_id: data.active_slide_id,
        slides: data.slides,
        title: data.title,
        subtitle: data.subtitle,
        template: data.template,
        color_scheme: data.color_scheme,
        model: data.model,
        provider: data.provider,
        session_id: data.session_id,
        include_images: data.include_images,
      })
      return wrapGeneratorAsResponse(stream)
    }
  },

  /**
   * Download a presentation (Serverless: generate PPTX blob client-side)
   */
  downloadPresentation: async (pptId: string, filename?: string): Promise<boolean> => {
    if (isServerlessMode()) {
      // Load presentation data from workspace or store
      const pptData = await loadPresentationFromWorkspace(pptId)
      const store = (await import('../stores/pptMakerStore')).usePPTMakerStore.getState()

      const slides = pptData?.slides || store.slides
      const title = pptData?.title || store.title
      const template = pptData?.template || store.template
      const colorScheme = pptData?.color_scheme || pptData?.colorScheme || store.colorScheme

      const blob = await generatePptxBlob({
        title: title || 'Presentation',
        subtitle: pptData?.subtitle || store.subtitle || '',
        template: template || 'business',
        colorScheme: colorScheme || 'corporate',
        slides: slides || [],
        author: store.author,
        company: store.company,
      })

      return await downloadPptxBlob(blob, filename || `${title || 'presentation'}.pptx`)
    }

    const response = await apiClient.get(`/api/ppt/download/${pptId}`, {
      responseType: 'blob',
    })
    
    const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' })

    // Custom Download Location Support
    try {
      if ((window as any).showSaveFilePicker) {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: filename || 'presentation.pptx',
          types: [{
            description: 'PowerPoint Presentation',
            accept: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'] },
          }],
        })
        const writable = await handle.createWritable()
        await writable.write(blob)
        await writable.close()
        return true
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Error saving file natively:', err)
      } else {
        return false // User cancelled
      }
    }
    
    // Fallback for non-supporting browsers
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename || `presentation.pptx`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    
    return true
  },

  /**
   * Get presentation preview/info (Serverless: load from workspace)
   */
  getPresentationPreview: async (pptId: string): Promise<any> => {
    if (isServerlessMode()) {
      const data = await loadPresentationFromWorkspace(pptId)
      if (data) return data
      // Fallback to store state
      return null
    }

    const response = await apiClient.get(`/api/ppt/preview/${pptId}`)
    return response.data
  },

  /**
   * Get user's presentations (Serverless: scan workspace directory)
   */
  getMyPresentations: async (): Promise<PresentationResponse[]> => {
    if (isServerlessMode()) {
      const presentations = await loadPresentationsFromWorkspace()
      return presentations as PresentationResponse[]
    }

    const response = await apiClient.get('/api/ppt/my-presentations')
    return response.data
  },

  /**
   * Delete a presentation (Serverless: delete from workspace)
   */
  deletePresentation: async (pptId: string): Promise<any> => {
    if (isServerlessMode()) {
      await deletePresentationFromWorkspace(pptId)
      return { success: true }
    }

    const response = await apiClient.delete(`/api/ppt/${pptId}`)
    return response.data
  },

  /**
   * Clone a presentation (Serverless: read + re-save with new ID)
   */
  clonePresentation: async (pptId: string): Promise<PresentationResponse> => {
    if (isServerlessMode()) {
      const original = await loadPresentationFromWorkspace(pptId)
      if (!original) throw new Error('Presentation not found')

      const newId = `ppt-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
      const cloned = {
        ...original,
        id: newId,
        title: `${original.title} (Copy)`,
        created_at: new Date().toISOString(),
        filename: `${newId}.pptx`,
      }
      await savePresentationToWorkspace(cloned)
      return cloned as PresentationResponse
    }

    const response = await apiClient.post(`/api/ppt/clone/${pptId}`)
    return response.data
  },

  /**
   * Save current presentation state to workspace (serverless only)
   */
  saveToWorkspace: async (presentation: any): Promise<boolean> => {
    return await savePresentationToWorkspace(presentation)
  },
}

export default pptAPI

