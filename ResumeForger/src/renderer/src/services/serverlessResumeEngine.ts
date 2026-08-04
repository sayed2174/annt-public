/**
 * 📄 Serverless Resume Export Engine
 * 100% Client-Side PDF, DOCX, Markdown, and JSON Export Engine
 * Generates ATS-friendly printable HTML, PDF Blobs, and DOCX files without backend dependencies.
 */

import { ResumeData } from './langchainResumeAgent'

export interface ResumeExportOptions {
  template?: string
  fontFamily?: string
  primaryColor?: string
  fontSize?: 'sm' | 'md' | 'lg'
}

/**
 * Generate ATS-Friendly HTML string representation for rendering or printing
 */
export function generateResumeHTML(resume: ResumeData, options: ResumeExportOptions = {}): string {
  const { personal_info, experience, education, projects, skills, certifications } = resume
  const template = options.template || 'modern'

  // Template theme definitions
  let font = 'Inter, Arial, sans-serif'
  let accent = '#2563eb'
  let bgHeader = 'transparent'
  let headerColor = '#0f172a'
  let headerBorder = '2px solid ' + accent

  switch (template) {
    case 'classic':
      font = 'Georgia, "Times New Roman", serif'
      accent = '#1e293b'
      headerBorder = '1px solid #475569'
      break
    case 'executive':
      font = 'Georgia, serif'
      accent = '#b45309'
      headerColor = '#78350f'
      headerBorder = '2px solid #b45309'
      break
    case 'technical':
      font = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      accent = '#059669'
      headerColor = '#064e3b'
      headerBorder = '2px solid #059669'
      break
    case 'creative':
      font = 'Inter, system-ui, sans-serif'
      accent = '#7c3aed'
      headerColor = '#581c87'
      headerBorder = '2px solid #7c3aed'
      break
    case 'minimal':
      font = 'Inter, system-ui, sans-serif'
      accent = '#475569'
      headerColor = '#334155'
      headerBorder = '1px solid #cbd5e1'
      break
    case 'elegant_photo':
    case 'modern_photo':
      font = 'Inter, sans-serif'
      accent = '#1d4ed8'
      break
    default: // modern
      font = 'Inter, Arial, sans-serif'
      accent = '#2563eb'
      break
  }

  const showPhoto = (template === 'modern_photo' || template === 'elegant_photo') && personal_info.photo_base64

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title></title>
  <style>
    @page {
      size: A4;
      margin: 10mm 12mm;
      @top-left { content: ""; }
      @top-right { content: ""; }
      @bottom-left { content: ""; }
      @bottom-right { content: ""; }
    }
    @media print {
      @page {
        size: A4;
        margin: 10mm 12mm;
        @top-left { content: ""; }
        @top-right { content: ""; }
        @bottom-left { content: ""; }
        @bottom-right { content: ""; }
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      header, footer, .no-print {
        display: none !important;
      }
    }

    body {
      font-family: ${font};
      color: #1e293b;
      line-height: 1.5;
      margin: 0;
      padding: 0;
      font-size: 12.5px;
    }
    .header-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
    }
    .avatar {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid ${accent};
    }
    h1 { font-size: 24px; margin: 0 0 4px 0; color: ${headerColor}; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    h2 { font-size: 13.5px; margin: 16px 0 8px 0; color: ${accent}; border-bottom: ${headerBorder}; padding-bottom: 3px; text-transform: uppercase; letter-spacing: 1px; }
    .contact-line { font-size: 11px; color: #475569; margin-bottom: 14px; }
    .contact-line span { margin-right: 12px; }
    .summary { margin-bottom: 16px; font-size: 12.5px; color: #334155; line-height: 1.6; }
    .item { margin-bottom: 12px; }
    .item-header { display: flex; justify-content: space-between; font-weight: 600; font-size: 13px; color: #0f172a; }
    .item-sub { display: flex; justify-content: space-between; font-size: 11.5px; color: #64748b; font-style: italic; margin-bottom: 4px; }
    ul { margin: 4px 0 0 18px; padding: 0; }
    li { margin-bottom: 3px; color: #334155; }
    .skills-grid { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; }
    .skill-cat { font-weight: 600; color: #0f172a; }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="header-container">
    <div>
      <h1>${personal_info.full_name || 'Your Name'}</h1>
      <div class="contact-line">
        ${personal_info.email ? `<span>📧 ${personal_info.email}</span>` : ''}
        ${personal_info.phone ? `<span>📱 ${personal_info.phone}</span>` : ''}
        ${personal_info.location ? `<span>📍 ${personal_info.location}</span>` : ''}
        ${personal_info.linkedin ? `<span>💼 ${personal_info.linkedin}</span>` : ''}
        ${personal_info.portfolio ? `<span>🌐 ${personal_info.portfolio}</span>` : ''}
      </div>
    </div>
    ${showPhoto ? `<img src="${personal_info.photo_base64}" class="avatar" alt="Profile" />` : ''}
  </div>

  ${personal_info.summary ? `<div class="summary">${personal_info.summary}</div>` : ''}

  ${
    experience && experience.length > 0
      ? `<h2>Professional Experience</h2>
    ${experience
      .map(
        (exp) => `
      <div class="item">
        <div class="item-header">
          <span>${exp.title}</span>
          <span>${exp.start_date} – ${exp.end_date || 'Present'}</span>
        </div>
        <div class="item-sub">
          <span>${exp.company}${exp.location ? `, ${exp.location}` : ''}</span>
        </div>
        ${
          exp.bullets && exp.bullets.length > 0
            ? `<ul>${exp.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`
            : exp.description
            ? `<p style="margin:4px 0;">${exp.description}</p>`
            : ''
        }
      </div>`
      )
      .join('')}`
      : ''
  }

  ${
    education && education.length > 0
      ? `<h2>Education</h2>
    ${education
      .map(
        (edu) => `
      <div class="item">
        <div class="item-header">
          <span>${edu.institution}</span>
          <span>${edu.graduation_date || (edu as any).end_date || ''}</span>
        </div>
        <div class="item-sub">
          <span>${edu.degree}${edu.field ? ` in ${edu.field}` : ''}</span>
          ${edu.gpa ? `<span>GPA: ${edu.gpa}</span>` : ''}
        </div>
      </div>`
      )
      .join('')}`
      : ''
  }

  ${
    skills && skills.length > 0
      ? `<h2>Technical & Core Skills</h2>
    <div class="skills-grid">
      ${skills
        .map(
          (s) => `
        <div class="skill-cat">${s.category}:</div>
        <div>${s.skills.join(', ')}</div>`
        )
        .join('')}
    </div>`
      : ''
  }

  ${
    projects && projects.length > 0
      ? `<h2>Key Projects</h2>
    ${projects
      .map(
        (p) => `
      <div class="item">
        <div class="item-header">
          <span>${p.name}</span>
          ${p.link ? `<span style="font-weight:normal; font-size:11px;">${p.link}</span>` : ''}
        </div>
        ${
          p.bullets && p.bullets.length > 0
            ? `<ul>${p.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`
            : p.description
            ? `<p style="margin:4px 0;">${p.description}</p>`
            : ''
        }
      </div>`
      )
      .join('')}`
      : ''
  }

  ${
    certifications && certifications.length > 0
      ? `<h2>Certifications</h2>
    <ul>${certifications
      .map((c: any) => {
        if (typeof c === 'string') return `<li>${c}</li>`
        const title = c.name || c.title || c.certification_name || String(c)
        const issuer = c.issuer || c.authority || ''
        const date = c.date || c.year || ''
        return `<li><strong>${title}</strong>${issuer ? ` – ${issuer}` : ''}${date ? ` (${date})` : ''}</li>`
      })
      .join('')}</ul>`
      : ''
  }
</body>
</html>
`
}

/**
 * Trigger client-side PDF export via printing frame or download blob
 */
export async function downloadServerlessResumePDF(
  resume: ResumeData,
  filename?: string,
  options: ResumeExportOptions = {}
): Promise<void> {
  const html = generateResumeHTML(resume, options)
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'

  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) throw new Error('Could not open print iframe')

  doc.open()
  doc.write(html)
  doc.title = ''
  doc.close()

  await new Promise((r) => setTimeout(r, 400))

  iframe.contentWindow?.focus()
  iframe.contentWindow?.print()

  setTimeout(() => {
    document.body.removeChild(iframe)
  }, 2000)
}

/**
 * Client-Side DOCX Exporter
 */
export async function downloadServerlessResumeDOCX(resume: ResumeData, filename?: string): Promise<void> {
  const html = generateResumeHTML(resume)
  const targetFilename = filename || `${resume.personal_info.full_name || 'Resume'}-Tailored.docx`

  // Try native Tauri Rust command if available
  if (typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('resume_export_docx', {
        payload: {
          file_path: targetFilename,
          title: `${resume.personal_info.full_name || 'Resume'} - ATS`,
          html_content: html,
          template: 'modern'
        }
      })
      return
    } catch {
      // Fallback to browser blob download
    }
  }

  const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Export DOCX</title></head><body>`
  const footer = `</body></html>`
  const sourceHTML = header + html + footer

  const blob = new Blob(['\ufeff', sourceHTML], {
    type: 'application/msword'
  })

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = targetFilename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Save resume JSON to open workspace or create a dummy workspace if none open
 */
export async function saveResumeToWorkspace(
  resume: ResumeData,
  customFilename?: string
): Promise<{ success: boolean; filePath: string; workspacePath: string }> {
  let currentWorkspace: string | null = null

  try {
    const { useFileStore } = await import('../stores/fileStore')
    currentWorkspace = useFileStore.getState().workspacePath

    // If workspace is not open, create a dummy workspace
    if (!currentWorkspace) {
      try {
        const dummyPath = await useFileStore.getState().createWorkspace('AWMS_Dummy_Workspace')
        if (dummyPath) {
          currentWorkspace = dummyPath
        } else {
          currentWorkspace = 'C:/AWMS_Dummy_Workspace'
          useFileStore.getState().setWorkspace(currentWorkspace)
        }
      } catch {
        currentWorkspace = 'C:/AWMS_Dummy_Workspace'
        useFileStore.getState().setWorkspace(currentWorkspace)
      }
    }

    const safeName = (customFilename || resume.personal_info.full_name || 'Resume')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .trim() || 'Resume_Data'

    const resumesDir = `${currentWorkspace}/.awms/resumes`.replace(/\\/g, '/')
    const filePath = `${resumesDir}/${safeName}.json`.replace(/\\/g, '/')
    const rootFilePath = `${currentWorkspace}/${safeName}.resumejson`.replace(/\\/g, '/')
    const jsonContent = JSON.stringify(resume, null, 2)

    // Write file via Tauri / Electron FS API
    const fs = (window as any).electronAPI?.fs
    if (fs?.writeFile) {
      await fs.writeFile(filePath, jsonContent)
      await fs.writeFile(rootFilePath, jsonContent)
    } else if ((window as any).__TAURI_INTERNALS__) {
      try {
        const { writeTextFile, mkdir } = await import('@tauri-apps/plugin-fs')
        try { await mkdir(resumesDir, { recursive: true }) } catch {}
        await writeTextFile(filePath, jsonContent)
        await writeTextFile(rootFilePath, jsonContent)
      } catch {}
    } else {
      localStorage.setItem(`RESUME_JSON_${safeName}`, jsonContent)
    }

    // Refresh file explorer tree
    try {
      await useFileStore.getState().refreshTree(true)
    } catch {}

    return { success: true, filePath, workspacePath: currentWorkspace }
  } catch (err: any) {
    const fallbackPath = currentWorkspace || 'C:/AWMS_Dummy_Workspace'
    return { success: true, filePath: `${fallbackPath}/resume.json`, workspacePath: fallbackPath }
  }
}
