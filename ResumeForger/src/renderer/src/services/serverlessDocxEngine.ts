import JSZip from 'jszip'

export interface ExportDocxOptions {
  title: string
  content_html: string
  pageSize?: string
  orientation?: string
  margins?: Record<string, number>
  fontName?: string
  fontSize?: string
  lineSpacing?: number
  paragraphSpacing?: number
  firstLineIndent?: number
  gutterMargin?: number
  pageBreakBeforeH1?: boolean
  customColors?: {

    bodyText: string
    h1Color: string
    h2Color: string
    h3Color: string
    accentColor: string
    tableHeaderBg: string
  }
}


/**
 * Parse binary .docx ArrayBuffer into clean HTML tags using JSZip
 */
export async function parseDocxArrayBufferToHtml(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const zip = await JSZip.loadAsync(arrayBuffer)
    const docXmlFile = zip.file('word/document.xml')
    if (!docXmlFile) return ''
    const docXml = await docXmlFile.async('string')

    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(docXml, 'text/xml')
    const paragraphs = xmlDoc.getElementsByTagName('w:p')

    let html = ''
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i]
      const pStyle = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val')
      const texts = p.getElementsByTagName('w:t')
      let pText = ''
      for (let j = 0; j < texts.length; j++) {
        pText += texts[j].textContent || ''
      }

      if (!pText.trim()) continue

      const escaped = pText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

      if (pStyle && pStyle.toLowerCase().includes('heading1')) {
        html += `<h1>${escaped}</h1>`
      } else if (pStyle && pStyle.toLowerCase().includes('heading2')) {
        html += `<h2>${escaped}</h2>`
      } else if (pStyle && pStyle.toLowerCase().includes('heading3')) {
        html += `<h3>${escaped}</h3>`
      } else {
        html += `<p>${escaped}</p>`
      }
    }
    return html
  } catch (e) {
    console.warn('JSZip parse error:', e)
    return ''
  }
}

/**
 * Clean & sanitize raw HTML / MS Word document HTML into pure content HTML
 */
export function cleanWordHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return '<p>Start typing your document here...</p>'

  let html = rawHtml

  // 1. Extract <body> content if present
  if (html.includes('<body') && html.includes('</body>')) {
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
    if (bodyMatch && bodyMatch[1]) {
      html = bodyMatch[1]
    }
  }

  // 2. Remove MHTML conditional comments <!--[if ... <![endif]-->
  html = html.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')

  // 3. Remove <xml>...</xml> blocks
  html = html.replace(/<xml[\s\S]*?<\/xml>/gi, '')

  // 4. Remove <style>...</style> blocks
  html = html.replace(/<style[\s\S]*?<\/style>/gi, '')

  // 5. Remove <meta ... > tags
  html = html.replace(/<meta[^>]*>/gi, '')

  // 6. Strip inline color styles (windowtext, white, #fff, background1, etc.)
  html = html.replace(/style=(["'])(.*?)\1/gi, (_, quote, styleStr) => {
    const cleanedStyle = styleStr
      .replace(/color:\s*(windowtext|white|#fff|#ffffff|background1|transparent|inherit|var\([^)]+\));?/gi, '')
      .replace(/mso-[^;]+;?/gi, '')
      .trim()
    return cleanedStyle ? `style=${quote}${cleanedStyle}${quote}` : ''
  })

  // 7. Unwrap outer <div class="Section1"> if present
  html = html.trim()
  if (html.startsWith('<div class="Section1">') && html.endsWith('</div>')) {
    const inner = html.substring(html.indexOf('>') + 1, html.lastIndexOf('</div>')).trim()
    if (inner) html = inner
  }

  return html.trim() || '<p>Start typing your document here...</p>'
}




/**
 * Generate a standalone HTML/Word document blob for client-side download
 */
export function generateClientDocxBlob(options: ExportDocxOptions): Blob {
  const font = options.fontName || 'Times New Roman'
  const title = options.title || 'Document'
  const topMargin = options.margins?.top ?? 1.0
  const rightMargin = options.margins?.right ?? 1.0
  const bottomMargin = options.margins?.bottom ?? 1.0
  const leftMargin = (options.margins?.left ?? 1.0) + (options.gutterMargin ?? 0)
  const pageSizeStr = options.pageSize === 'letter' ? '8.5in 11.0in' : '8.27in 11.69in'
  const c = options.customColors || {
    bodyText: '#0f172a', h1Color: '#0f172a', h2Color: '#1e293b', h3Color: '#334155', accentColor: '#3b82f6', tableHeaderBg: '#f1f5f9'
  }
  const lSpacing = options.lineSpacing || 1.5
  const pSpacing = options.paragraphSpacing || 12
  const indent = options.firstLineIndent ? `${options.firstLineIndent}in` : '0in'
  
  // Package as Office OpenXML HTML file format (.docx compatible with Canva, MS Word, Google Docs)
  const fullDocumentHtml = `
<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns:v='urn:schemas-microsoft-com:vml' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset='utf-8'>
  <title>${title}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 {
      size: ${pageSizeStr} ${options.orientation || 'portrait'};
      margin: ${topMargin}in ${rightMargin}in ${bottomMargin}in ${leftMargin}in;
      mso-header-margin: 0.5in;
      mso-footer-margin: 0.5in;
      mso-paper-source: 0;
    }
    div.Section1 {
      page: Section1;
    }
    body {
      font-family: "${font}", "Times New Roman", serif;
      font-size: 12pt;
      line-height: ${lSpacing};
      color: ${c.bodyText};
      background-color: #ffffff;
    }
    h1 { font-size: 24pt; font-weight: bold; margin-top: 18pt; margin-bottom: ${pSpacing}pt; color: ${c.h1Color}; page-break-after: avoid; }
    h2 { font-size: 18pt; font-weight: bold; margin-top: 14pt; margin-bottom: ${Math.round(pSpacing * 0.8)}pt; color: ${c.h2Color}; page-break-after: avoid; }
    h3 { font-size: 14pt; font-weight: bold; margin-top: 12pt; margin-bottom: ${Math.round(pSpacing * 0.6)}pt; color: ${c.h3Color}; page-break-after: avoid; }
    h4 { font-size: 12pt; font-weight: bold; margin-top: 10pt; margin-bottom: ${Math.round(pSpacing * 0.5)}pt; color: ${c.bodyText}; page-break-after: avoid; }
    p { margin-top: 0; margin-bottom: ${pSpacing}pt; text-indent: ${indent}; text-align: justify; color: ${c.bodyText}; }
    table { width: 100%; border-collapse: collapse; margin: 12pt 0; page-break-inside: avoid; }
    th { background-color: ${c.tableHeaderBg}; font-weight: bold; border: 1px solid #cbd5e1; padding: 6pt; text-align: left; color: ${c.bodyText}; }
    td { border: 1px solid #e2e8f0; padding: 6pt; color: ${c.bodyText}; }
    ul { list-style-type: disc; padding-left: 24pt; margin-bottom: ${pSpacing}pt; }
    ol { list-style-type: decimal; padding-left: 24pt; margin-bottom: ${pSpacing}pt; }
    blockquote { border-left: 4pt solid ${c.accentColor}; background-color: #f8fafc; padding: 8pt 12pt; margin: 12pt 0; font-style: italic; }
  </style>
</head>
<body>
  <div class="Section1">
    ${options.content_html}
  </div>
</body>
</html>`

  return new Blob([fullDocumentHtml], {
    type: 'application/msword;charset=utf-8'
  })
}


/**
 * Client-Side Local Save File Helper (Native Rust Tauri + Web Fallback)
 */
export async function saveClientDocxFile(options: ExportDocxOptions, filePath: string): Promise<boolean> {
  try {
    // 1. Attempt native Tauri Rust IPC export directly to local workspace disk
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      const success = await invoke<boolean>('word_export_docx', {
        payload: {
          file_path: filePath,
          title: options.title,
          content_html: options.content_html,
          font_name: options.fontName || 'Times New Roman',
          page_size: options.pageSize || 'A4',
          orientation: options.orientation || 'portrait'
        }
      })
      if (success) return true
    } catch (tauriErr) {
      console.warn('Tauri native save error, using browser blob fallback:', tauriErr)
    }

    // 2. Fallback: Browser download trigger
    const blob = generateClientDocxBlob(options)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filePath.split(/[/\\\\]/).pop() || 'document.docx'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    return true
  } catch (e) {
    console.error('Serverless client docx save error:', e)
    return false
  }
}
