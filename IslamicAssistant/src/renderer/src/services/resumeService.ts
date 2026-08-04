/**
 * 💼 Resume Service - Hybrid API & Serverless Communication Layer
 * Seamlessly routes requests between Client-Side Serverless Agents & FastAPI Backend.
 */

import { apiClient, API_URL, authHeaders } from './apiClient'
import {
  generateResumeServerless,
  ResumeGenerationRequest,
  ResumeData
} from './langchainResumeAgent'
import {
  downloadServerlessResumePDF,
  downloadServerlessResumeDOCX,
  generateResumeHTML
} from './serverlessResumeEngine'
import { parseResumeServerless } from './serverlessResumeParser'

export function isServerlessResumeMode(_reqServerless?: boolean): boolean {
  return true
}

export const resumeService = {
  /**
   * Generate resume with SSE streaming (supports Serverless LangChain TS & FastAPI)
   */
  generateResumeStream: async (
    req: ResumeGenerationRequest & { serverless?: boolean }
  ): Promise<Response> => {
    const isServerless = isServerlessResumeMode(req.serverless)

    if (isServerless) {
      const stream = generateResumeServerless(req)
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
    }

    // Backend FastAPI submission fallback
    return fetch(`${API_URL}/rf/api/v1/resume/generate/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders()
      },
      body: JSON.stringify(req)
    })
  },

  /**
   * Client-Side & Backend Resume Parser
   */
  parseResume: async (file: File, options?: { model?: string; provider?: string; serverless?: boolean }) => {
    const isServerless = isServerlessResumeMode(options?.serverless)

    if (isServerless) {
      return parseResumeServerless(file, options)
    }

    const formData = new FormData()
    formData.append('file', file)

    const res = await apiClient.post('/rf/api/v1/resume/parse', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    return res.data
  },

  /**
   * PDF Download Helper
   */
  downloadPDF: async (resume: ResumeData, filename?: string) => {
    await downloadServerlessResumePDF(resume, filename)
  },

  /**
   * DOCX Download Helper
   */
  downloadDOCX: async (resume: ResumeData, filename?: string) => {
    await downloadServerlessResumeDOCX(resume, filename)
  },

  /**
   * Save Resume JSON to Workspace (or create dummy workspace)
   */
  saveToWorkspace: async (resume: ResumeData, filename?: string) => {
    const { saveResumeToWorkspace } = await import('./serverlessResumeEngine')
    return saveResumeToWorkspace(resume, filename)
  },

  /**
   * HTML Render Helper
   */
  getHTML: (resume: ResumeData) => {
    return generateResumeHTML(resume)
  }
}
