/**
 * 🎨 Serverless PPTX Engine — Client-Side PowerPoint Binary Export
 * Generates real .pptx files using PptxGenJS library.
 * Supports all 8 layout types, color schemes, speaker notes, and bullet points.
 */

import PptxGenJS from 'pptxgenjs'

// ─── Interfaces ────────────────────────────────────────────────

export interface PptxSlide {
  id?: string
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

export interface PptxExportOptions {
  title: string
  subtitle?: string
  template: string
  colorScheme: string
  slides: PptxSlide[]
  author?: string
  company?: string
}

interface ColorPalette {
  primary: string
  secondary: string
  accent: string
  bg: string
  text: string
  lightBg: string
}

// ─── Color Scheme Definitions ───────────────────────────────────

const COLOR_PALETTES: Record<string, ColorPalette> = {
  corporate: { primary: '1E3A5F', secondary: '4A90A4', accent: 'E8B339', bg: 'FFFFFF', text: '1A1A2E', lightBg: 'F0F4F8' },
  creative:  { primary: '6B2D5C', secondary: 'F18F01', accent: '048A81', bg: 'FFFDF7', text: '2D2D2D', lightBg: 'FFF5E6' },
  minimal:   { primary: '212121', secondary: '757575', accent: 'BDBDBD', bg: 'FFFFFF', text: '212121', lightBg: 'FAFAFA' },
  nature:    { primary: '2E7D32', secondary: '558B2F', accent: '81C784', bg: 'FFFFFF', text: '1B5E20', lightBg: 'E8F5E9' },
  sunset:    { primary: 'E64A19', secondary: 'F57C00', accent: 'FFB74D', bg: 'FFFDF5', text: '3E2723', lightBg: 'FFF3E0' },
  ocean:     { primary: '00695C', secondary: '00838F', accent: '4DD0E1', bg: 'FFFFFF', text: '004D40', lightBg: 'E0F7FA' },
  dark:      { primary: '5C6BC0', secondary: '3F51B5', accent: '7986CB', bg: '1A1A2E', text: 'E8E8E8', lightBg: '16213E' },
  light:     { primary: '424242', secondary: '616161', accent: '9E9E9E', bg: 'FFFFFF', text: '212121', lightBg: 'F5F5F5' },
}

// ─── Main PPTX Generator ────────────────────────────────────────

export async function generatePptxBlob(options: PptxExportOptions): Promise<Blob> {
  const pptx = new PptxGenJS()
  const colors = COLOR_PALETTES[options.colorScheme] || COLOR_PALETTES.corporate

  // Presentation metadata
  pptx.author = options.author || 'Content Recommendation AI Studio'
  pptx.company = options.company || ''
  pptx.title = options.title
  pptx.subject = options.subtitle || ''
  pptx.layout = 'LAYOUT_WIDE' // 16:9

  // Define master slide layouts
  pptx.defineSlideMaster({
    title: 'AWMS_MASTER',
    background: { color: colors.bg },
    objects: [
      // Bottom accent bar
      { rect: { x: 0, y: '93%', w: '100%', h: '7%', fill: { color: colors.primary } } }
    ]
  })

  // Generate each slide
  for (const slideData of options.slides) {
    const slide = pptx.addSlide({ masterName: 'AWMS_MASTER' })

    // Add speaker notes
    if (slideData.notes) {
      slide.addNotes(slideData.notes)
    }

    // Render based on layout
    switch (slideData.layout) {
      case 'title':
        renderTitleSlide(slide, slideData, colors)
        break
      case 'section_header':
        renderSectionHeader(slide, slideData, colors)
        break
      case 'two_content':
      case 'comparison':
        renderTwoContent(slide, slideData, colors)
        break
      case 'quote':
        renderQuote(slide, slideData, colors)
        break
      case 'title_only':
        renderTitleOnly(slide, slideData, colors)
        break
      case 'blank':
        // Empty slide — no content
        break
      case 'title_content':
      default:
        renderTitleContent(slide, slideData, colors)
        break
    }
  }

  // Generate blob
  const data = await pptx.write({ outputType: 'blob' })
  return data as Blob
}

// ─── Layout Renderers ───────────────────────────────────────────

function renderTitleSlide(slide: any, data: PptxSlide, colors: ColorPalette) {
  // Full background accent
  slide.background = { color: colors.primary }

  // Title
  slide.addText(data.title || 'Presentation Title', {
    x: '8%', y: '28%', w: '84%', h: '20%',
    fontSize: 36, fontFace: 'Calibri', color: 'FFFFFF',
    bold: true, align: 'center', valign: 'bottom',
    shadow: { type: 'outer', blur: 6, offset: 2, color: '000000', opacity: 0.3 }
  })

  // Subtitle
  if (data.subtitle) {
    slide.addText(data.subtitle, {
      x: '12%', y: '52%', w: '76%', h: '12%',
      fontSize: 18, fontFace: 'Calibri', color: colors.accent,
      align: 'center', valign: 'top'
    })
  }

  // Content / author line
  if (data.content) {
    slide.addText(data.content, {
      x: '15%', y: '70%', w: '70%', h: '8%',
      fontSize: 12, fontFace: 'Calibri', color: 'CCCCCC',
      align: 'center', valign: 'middle'
    })
  }

  // Decorative line
  slide.addShape('rect', {
    x: '30%', y: '65%', w: '40%', h: '0.5%',
    fill: { color: colors.accent }
  })
}

function renderSectionHeader(slide: any, data: PptxSlide, colors: ColorPalette) {
  slide.background = { color: colors.lightBg }

  // Accent bar on left
  slide.addShape('rect', {
    x: 0, y: 0, w: '3%', h: '100%',
    fill: { color: colors.primary }
  })

  // Title
  slide.addText(data.title || 'Section', {
    x: '8%', y: '30%', w: '85%', h: '18%',
    fontSize: 32, fontFace: 'Calibri', color: colors.primary,
    bold: true, valign: 'bottom'
  })

  // Subtitle/description
  if (data.subtitle || data.content) {
    slide.addText(data.subtitle || data.content || '', {
      x: '8%', y: '52%', w: '85%', h: '12%',
      fontSize: 16, fontFace: 'Calibri', color: colors.secondary,
      valign: 'top'
    })
  }

  // Bullet points
  if (data.bullet_points?.length) {
    const bullets = data.bullet_points.map(bp => ({
      text: bp, options: { bullet: true, fontSize: 13, color: colors.text }
    }))
    slide.addText(bullets, {
      x: '8%', y: '62%', w: '85%', h: '25%',
      fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 6
    })
  }
}

function renderTitleContent(slide: any, data: PptxSlide, colors: ColorPalette) {
  // Title bar
  slide.addShape('rect', {
    x: 0, y: 0, w: '100%', h: '18%',
    fill: { color: colors.primary }
  })

  slide.addText(data.title || 'Slide Title', {
    x: '4%', y: '2%', w: '92%', h: '14%',
    fontSize: 24, fontFace: 'Calibri', color: 'FFFFFF',
    bold: true, valign: 'middle'
  })

  // Content area
  let contentY = '22%'

  if (data.content) {
    slide.addText(data.content, {
      x: '4%', y: contentY, w: '92%', h: '18%',
      fontSize: 14, fontFace: 'Calibri', color: colors.text,
      valign: 'top', wrap: true, paraSpaceAfter: 8
    })
    contentY = '42%'
  }

  // Bullet points
  if (data.bullet_points?.length) {
    const bullets = data.bullet_points.map(bp => ({
      text: bp, options: { bullet: { code: '2022' }, fontSize: 13, color: colors.text }
    }))
    slide.addText(bullets, {
      x: '5%', y: contentY, w: '90%', h: '45%',
      fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 8
    })
  }
}

function renderTwoContent(slide: any, data: PptxSlide, colors: ColorPalette) {
  // Title bar
  slide.addShape('rect', {
    x: 0, y: 0, w: '100%', h: '18%',
    fill: { color: colors.primary }
  })

  slide.addText(data.title || 'Comparison', {
    x: '4%', y: '2%', w: '92%', h: '14%',
    fontSize: 24, fontFace: 'Calibri', color: 'FFFFFF',
    bold: true, valign: 'middle'
  })

  // Left column
  const leftContent = data.content || ''
  slide.addShape('rect', {
    x: '3%', y: '22%', w: '45%', h: '65%',
    fill: { color: colors.lightBg },
    rectRadius: 0.1
  })

  if (leftContent) {
    slide.addText(leftContent, {
      x: '5%', y: '24%', w: '41%', h: '60%',
      fontSize: 12, fontFace: 'Calibri', color: colors.text,
      valign: 'top', wrap: true
    })
  }

  // Right column
  const rightContent = data.content_2 || ''
  slide.addShape('rect', {
    x: '52%', y: '22%', w: '45%', h: '65%',
    fill: { color: colors.lightBg },
    rectRadius: 0.1
  })

  if (rightContent) {
    slide.addText(rightContent, {
      x: '54%', y: '24%', w: '41%', h: '60%',
      fontSize: 12, fontFace: 'Calibri', color: colors.text,
      valign: 'top', wrap: true
    })
  }

  // If we have bullet points, split them between columns
  if (data.bullet_points?.length && !leftContent && !rightContent) {
    const mid = Math.ceil(data.bullet_points.length / 2)
    const leftBullets = data.bullet_points.slice(0, mid).map(bp => ({
      text: bp, options: { bullet: true, fontSize: 12, color: colors.text }
    }))
    const rightBullets = data.bullet_points.slice(mid).map(bp => ({
      text: bp, options: { bullet: true, fontSize: 12, color: colors.text }
    }))

    if (leftBullets.length) {
      slide.addText(leftBullets, {
        x: '5%', y: '26%', w: '41%', h: '56%',
        fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 6
      })
    }
    if (rightBullets.length) {
      slide.addText(rightBullets, {
        x: '54%', y: '26%', w: '41%', h: '56%',
        fontFace: 'Calibri', valign: 'top', paraSpaceAfter: 6
      })
    }
  }
}

function renderQuote(slide: any, data: PptxSlide, colors: ColorPalette) {
  slide.background = { color: colors.lightBg }

  // Large quotation mark
  slide.addText('"', {
    x: '6%', y: '15%', w: '15%', h: '25%',
    fontSize: 120, fontFace: 'Georgia', color: colors.accent,
    bold: true, valign: 'top'
  })

  // Quote text
  slide.addText(data.title || data.content || 'Quote text', {
    x: '10%', y: '32%', w: '80%', h: '30%',
    fontSize: 22, fontFace: 'Georgia', color: colors.primary,
    italic: true, align: 'center', valign: 'middle'
  })

  // Attribution
  if (data.subtitle) {
    slide.addText(`— ${data.subtitle}`, {
      x: '20%', y: '65%', w: '60%', h: '10%',
      fontSize: 14, fontFace: 'Calibri', color: colors.secondary,
      align: 'center', valign: 'top'
    })
  }
}

function renderTitleOnly(slide: any, data: PptxSlide, colors: ColorPalette) {
  slide.addText(data.title || 'Title', {
    x: '8%', y: '35%', w: '84%', h: '20%',
    fontSize: 32, fontFace: 'Calibri', color: colors.primary,
    bold: true, align: 'center', valign: 'middle'
  })

  if (data.subtitle) {
    slide.addText(data.subtitle, {
      x: '15%', y: '55%', w: '70%', h: '10%',
      fontSize: 16, fontFace: 'Calibri', color: colors.secondary,
      align: 'center', valign: 'top'
    })
  }
}

// ─── Workspace Save/Load Helpers ────────────────────────────────

const PPT_WORKSPACE_DIR = '.awms/ppt'

export async function getWorkspacePath(): Promise<string | null> {
  // 1. Try fileStore Zustand state first!
  try {
    const { useFileStore } = await import('../stores/fileStore')
    const path = useFileStore.getState().workspacePath
    if (path) return path
  } catch { /* ignored */ }

  // 2. Try localStorage fallback
  const stored = localStorage.getItem('AWMS_WORKSPACE_PATH')
  return stored || null
}

export async function savePresentationToWorkspace(
  presentation: any,
  workspacePath?: string
): Promise<boolean> {
  const basePath = workspacePath || await getWorkspacePath()
  if (!basePath) return false

  try {
    const fs = (window as any).electronAPI?.fs
    if (!fs) return false

    // 1. Save internal JSON index (.awms/ppt/{id}.json)
    const dirPath = `${basePath}/${PPT_WORKSPACE_DIR}`.replace(/\\/g, '/')
    const internalFilePath = `${dirPath}/${presentation.id || 'presentation'}.json`.replace(/\\/g, '/')
    if (fs.createDir) await fs.createDir(dirPath)
    await fs.writeFile(internalFilePath, JSON.stringify(presentation, null, 2))

    // 2. Save user-visible presentation JSON file directly in workspace ({title}.pptjson)
    const cleanTitle = (presentation.title || 'presentation').replace(/[/\\?%*:|"<>]/g, '_').trim()
    const userFilePath = `${basePath}/${cleanTitle}.pptjson`.replace(/\\/g, '/')
    await fs.writeFile(userFilePath, JSON.stringify(presentation, null, 2))

    // Refresh file tree so {title}.pptjson appears in explorer
    try {
      const { useFileStore } = await import('../stores/fileStore')
      useFileStore.getState().refreshTree(true)
    } catch { /* optional refresh */ }

    return true
  } catch (e) {
    console.warn('Failed to save presentation to workspace:', e)
  }

  return false
}

export async function loadPresentationsFromWorkspace(
  workspacePath?: string
): Promise<any[]> {
  const basePath = workspacePath || await getWorkspacePath()
  if (!basePath) return []

  try {
    const fs = (window as any).electronAPI?.fs
    if (!fs) return []

    const presentationsMap = new Map<string, any>()

    // 1. Scan .awms/ppt/*.json
    const dirPath = `${basePath}/${PPT_WORKSPACE_DIR}`.replace(/\\/g, '/')
    try {
      const files: any[] = await fs.readDir(dirPath)
      if (Array.isArray(files)) {
        for (const file of files) {
          const fileName = file.name || file.path?.split(/[/\\]/).pop() || ''
          const filePath = file.path || `${dirPath}/${fileName}`
          if (fileName.endsWith('.json')) {
            try {
              const fileRes = await fs.readFile(filePath)
              if (fileRes?.content) {
                const parsed = JSON.parse(fileRes.content)
                if (parsed.id) presentationsMap.set(parsed.id, parsed)
              }
            } catch { /* skip */ }
          }
        }
      }
    } catch { /* folder might not exist yet */ }

    // 2. Scan workspace root for *.pptjson files
    try {
      const rootFiles: any[] = await fs.readDir(basePath)
      if (Array.isArray(rootFiles)) {
        for (const file of rootFiles) {
          const fileName = file.name || file.path?.split(/[/\\]/).pop() || ''
          const filePath = file.path || `${basePath}/${fileName}`
          if (fileName.endsWith('.pptjson')) {
            try {
              const fileRes = await fs.readFile(filePath)
              if (fileRes?.content) {
                const parsed = JSON.parse(fileRes.content)
                if (parsed.id) presentationsMap.set(parsed.id, parsed)
              }
            } catch { /* skip */ }
          }
        }
      }
    } catch { /* ignore */ }

    const list = Array.from(presentationsMap.values())
    return list.sort((a, b) =>
      new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    )
  } catch {
    // Directory doesn't exist yet or not accessible
  }

  return []
}

export async function deletePresentationFromWorkspace(
  presentationId: string,
  workspacePath?: string
): Promise<boolean> {
  const basePath = workspacePath || await getWorkspacePath()
  if (!basePath) return false

  try {
    const filePath = `${basePath}/${PPT_WORKSPACE_DIR}/${presentationId}.json`.replace(/\\/g, '/')

    if ((window as any).electronAPI?.fs) {
      const fs = (window as any).electronAPI.fs
      await fs.delete(filePath)

      // Refresh file tree
      try {
        const { useFileStore } = await import('../stores/fileStore')
        useFileStore.getState().refreshTree(true)
      } catch { /* optional refresh */ }

      return true
    }
  } catch (e) {
    console.warn('Failed to delete presentation from workspace:', e)
  }

  return false
}

export async function loadPresentationFromWorkspace(
  presentationId: string,
  workspacePath?: string
): Promise<any | null> {
  const basePath = workspacePath || await getWorkspacePath()
  const fs = (window as any).electronAPI?.fs
  if (!fs) return null

  // 1. Direct path lookup (for .pptjson or .json files opened via File Explorer)
  if (presentationId.includes('/') || presentationId.includes('\\') || presentationId.endsWith('.pptjson')) {
    try {
      const res = await fs.readFile(presentationId.replace(/\\/g, '/'))
      if (res?.content) {
        return JSON.parse(res.content)
      }
    } catch { /* try ID lookup fallback */ }
  }

  // 2. ID lookup in .awms/ppt/{presentationId}.json
  if (basePath) {
    try {
      const filePath = `${basePath}/${PPT_WORKSPACE_DIR}/${presentationId}.json`.replace(/\\/g, '/')
      const res = await fs.readFile(filePath)
      if (res?.content) {
        return JSON.parse(res.content)
      }
    } catch { /* file doesn't exist */ }
  }

  return null
}

/**
 * Client-side PPTX download helper
 */
export async function downloadPptxBlob(blob: Blob, filename: string): Promise<boolean> {
  // Try native file picker first
  try {
    if ((window as any).showSaveFilePicker) {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: filename,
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
    if (err.name === 'AbortError') return false // User cancelled
  }

  // Fallback: create download link
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return true
}
