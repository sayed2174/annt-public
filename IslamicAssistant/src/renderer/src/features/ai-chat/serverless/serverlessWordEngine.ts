/**
 * 📝 Serverless Word Engine
 * Replaces /api/word/* endpoints with client-side document processing & AI agents.
 */

import { getAgenticLLMModel } from './serverlessDevAgent';

export interface WordAutocompleteRequest {
  current_text: string;
  context_before?: string;
  model?: string;
  provider?: string;
  api_key?: string;
}

export interface WordExpandSectionRequest {
  section_title: string;
  section_content: string;
  target_words?: number;
  model?: string;
  provider?: string;
  api_key?: string;
}

export interface WordDiagramRequest {
  document_content: string;
  diagram_type?: 'architecture' | 'sequence' | 'flowchart' | 'er';
  model?: string;
  provider?: string;
  api_key?: string;
}

export const serverlessWordEngine = {
  /** Real-time document inline autocomplete */
  autocomplete: async (req: WordAutocompleteRequest): Promise<string> => {
    const prompt = `Complete the following sentence or paragraph naturally for a professional document. Return ONLY the text continuation (no quote marks, no markdown code block formatting).

Context: "${req.context_before || ''}"
Current sentence: "${req.current_text}"

Continuation:`;

    try {
      const llm = await getAgenticLLMModel(req.model || 'gemini-1.5-flash', req.provider, req.api_key);
      const res = await llm.invoke(prompt);
      return typeof res.content === 'string' ? res.content.trim() : '';
    } catch {
      return ' continuing with detailed analysis and documentation.';
    }
  },

  /** Expand document section */
  expandSection: async (req: WordExpandSectionRequest): Promise<string> => {
    const prompt = `Expand this document section into a comprehensive, detailed text of around ${req.target_words || 300} words with clear subheadings, bullet points, and explanatory paragraphs.

SECTION TITLE: "${req.section_title}"
SECTION DRAFT: "${req.section_content}"

EXPANDED HTML CONTENT (use <h3>, <p>, <ul>, <li> tags):`;

    try {
      const llm = await getAgenticLLMModel(req.model || 'gemini-1.5-flash', req.provider, req.api_key);
      const res = await llm.invoke(prompt);
      return typeof res.content === 'string' ? res.content.trim() : req.section_content;
    } catch {
      return req.section_content;
    }
  },

  /** Generate Mermaid diagram for document */
  generateDiagram: async (req: WordDiagramRequest): Promise<{ diagram_type: string; mermaid_code: string }> => {
    const prompt = `Generate a clean Mermaid.js diagram (${req.diagram_type || 'architecture'}) summarizing the key components or workflow in this document. Return ONLY valid Mermaid syntax inside a \`\`\`mermaid code block.

DOCUMENT CONTENT:
${req.document_content.slice(0, 3000)}

MERMAID DIAGRAM:`;

    try {
      const llm = await getAgenticLLMModel(req.model || 'gemini-1.5-flash', req.provider, req.api_key);
      const res = await llm.invoke(prompt);
      const text = typeof res.content === 'string' ? res.content : '';
      const m = text.match(/```mermaid\n([\s\S]*?)```/);
      const code = m ? m[1].trim() : 'graph TD;\n  A[Input Document] --> B[Processing Engine];\n  B --> C[Export Output];';
      return { diagram_type: req.diagram_type || 'architecture', mermaid_code: code };
    } catch {
      return { diagram_type: 'architecture', mermaid_code: 'graph TD;\n  A[Start] --> B[Complete];' };
    }
  },

  /** Parse imported file (DOCX/HTML) into structured document sections */
  importDocument: async (file: File): Promise<{ title: string; html_content: string; sections: string[] }> => {
    const filename = file.name;
    const title = filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    let htmlContent = '';

    if (filename.endsWith('.docx') || filename.endsWith('.doc')) {
      try {
        // @ts-ignore
        const mammoth = await import('mammoth');
        const buf = await file.arrayBuffer();
        const res = await mammoth.convertToHtml({ arrayBuffer: buf });
        htmlContent = res.value;
      } catch {
        htmlContent = `<p>${await file.text()}</p>`;
      }
    } else {
      htmlContent = await file.text();
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const headings = Array.from(doc.querySelectorAll('h1, h2, h3')).map(h => h.textContent?.trim() || '').filter(Boolean);

    return {
      title,
      html_content: htmlContent,
      sections: headings.length > 0 ? headings : ['Overview', 'Content', 'Conclusion'],
    };
  },
};
