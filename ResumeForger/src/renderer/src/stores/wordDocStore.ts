/**
 * 📄 Word Document Store — Zustand State Management for Document Studio
 * Handles document configuration, blueprint, composition state, and typography settings
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ─── Types ───
export interface ChapterBlueprint {
  title: string
  sections: string[]
  target_pages: number
}

export interface DocumentConfig {
  pageTarget: number
  contentDepth: 'brief' | 'standard' | 'comprehensive' | 'exhaustive'
  lineSpacing: number
  paragraphSpacing: number
  firstLineIndent?: number
  gutterMargin?: number
  includeToc: boolean
  includePageNumbers: boolean
  bibliographyStyle: string // '' | 'APA' | 'MLA' | 'Chicago'
  pageSize: 'A4' | 'letter' | 'legal'
  orientation: 'portrait' | 'landscape'
  margins: { top: number; bottom: number; left: number; right: number }
  pageBreakBeforeH1?: boolean
  pageBreakBeforeH1Exceptions?: {
    exceptFirstPage?: boolean
    exceptFreshPage?: boolean
    keepWithNext?: boolean
  }
  customColors?: {


    bodyText: string
    h1Color: string
    h2Color: string
    h3Color: string
    accentColor: string
    tableHeaderBg: string
  }
}


export interface HeadingSizes {
  h1: number
  h2: number
  h3: number
  h4: number
  body: number
  caption: number
}

export interface DocumentPreset {
  name: string
  description: string
  heading_sizes: HeadingSizes
  line_spacing: number
  paragraph_spacing: number
  margins: { top: number; bottom: number; left: number; right: number }
  include_toc: boolean
  include_page_numbers: boolean
  bibliography_style: string | null
  default_chapters: ChapterBlueprint[]
}

export interface CompositionSection {
  chapterIndex: number
  sectionIndex: number
  sectionTitle: string
  html: string
  status: 'pending' | 'drafting' | 'complete'
}

export interface WordDocState {
  // ─── Typography (Locked to Times New Roman) ───
  fontFamily: 'Times New Roman'
  headingSizes: HeadingSizes
  lineSpacing: number
  paragraphSpacing: number

  // ─── Document Config ───
  documentConfig: DocumentConfig
  documentPreset: string // 'academic' | 'technical' | 'business' | 'legal' | 'thesis' | 'custom'
  presets: Record<string, DocumentPreset>

  // ─── Document Structure ───
  blueprint: ChapterBlueprint[]
  blueprintApproved: boolean

  // ─── Composition State ───
  isComposing: boolean
  compositionPhase: string
  compositionProgress: number // 0-100
  compositionMessage: string
  generatedSections: CompositionSection[]
  finalHtml: string
  wordCount: number
  estimatedPages: number
  compositionSources: any[]

  // ─── Outline Navigation ───
  outlineVisible: boolean
  outlineHeadings: Array<{ level: number; text: string; id: string }>

  // ─── Multi-Page ───
  totalPages: number
  currentPage: number

  // ─── AI Refinement & Query ───
  userQuery: string
  isRefining: boolean
  queryHistory: Array<{ query: string; timestamp: string }>

  // ─── Actions ───
  setUserQuery: (userQuery: string) => void
  setIsRefining: (isRefining: boolean) => void
  addQueryToHistory: (query: string) => void

  setPreset: (preset: string) => void
  loadPresets: (presets: Record<string, DocumentPreset>) => void
  updateConfig: (partial: Partial<DocumentConfig>) => void
  setBlueprint: (blueprint: ChapterBlueprint[]) => void
  addChapter: (chapter: ChapterBlueprint) => void
  removeChapter: (index: number) => void
  updateChapter: (index: number, chapter: Partial<ChapterBlueprint>) => void
  addSectionToChapter: (chapterIndex: number, section: string) => void
  removeSectionFromChapter: (chapterIndex: number, sectionIndex: number) => void
  approveBlueprint: () => void
  resetBlueprint: () => void

  setComposing: (composing: boolean) => void
  setCompositionPhase: (phase: string) => void
  setCompositionProgress: (progress: number) => void
  setCompositionMessage: (message: string) => void
  addGeneratedSection: (section: CompositionSection) => void
  updateSectionStatus: (chapterIndex: number, sectionIndex: number, status: CompositionSection['status']) => void
  setFinalHtml: (html: string, wordCount: number, estimatedPages: number) => void
  setSources: (sources: any[]) => void
  resetComposition: () => void

  toggleOutline: () => void
  setOutlineHeadings: (headings: Array<{ level: number; text: string; id: string }>) => void
  setCurrentPage: (page: number) => void
  setTotalPages: (pages: number) => void
  setHeadingSizes: (sizes: Partial<HeadingSizes>) => void
  setLineSpacing: (spacing: number) => void
  setParagraphSpacing: (spacing: number) => void
}

export const DEFAULT_PRESETS: Record<string, DocumentPreset> = {
  academic: {
    name: 'Academic Research Paper',
    description: 'Standard academic formatting with citation structure and formal chapters.',
    heading_sizes: { h1: 24, h2: 18, h3: 14, h4: 12, body: 12, caption: 10 },
    line_spacing: 1.5,
    paragraph_spacing: 12,
    margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
    include_toc: true,
    include_page_numbers: true,
    bibliography_style: 'APA',
    default_chapters: [
      { title: 'Executive Overview & Strategic Context', sections: ['Background Context', 'Core Objectives & Scope', 'Key Deliverables Summary'], target_pages: 1 },
      { title: 'Technical Analysis & Feature Matrix', sections: ['Architectural Foundations', 'Empirical Metrics & Comparison', 'Workflow Integration'], target_pages: 2 },
      { title: 'Implementation Roadmap & Recommendations', sections: ['Deployment Milestones', 'Risk Mitigation Strategies', 'Conclusion & Next Steps'], target_pages: 1 }
    ]
  },
  business_report: {
    name: 'Executive Business Report',
    description: 'Corporate document layout with feature matrix tables and executive summaries.',
    heading_sizes: { h1: 22, h2: 16, h3: 13, h4: 11, body: 11, caption: 9 },
    line_spacing: 1.15,
    paragraph_spacing: 10,
    margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
    include_toc: true,
    include_page_numbers: true,
    bibliography_style: null,
    default_chapters: [
      { title: 'Executive Overview', sections: ['Problem Statement', 'Market Context', 'Key Takeaways'], target_pages: 1 },
      { title: 'Operational Performance & Metrics', sections: ['KPI Analysis', 'Quarterly Benchmarks', 'Financial Overview'], target_pages: 2 },
      { title: 'Strategic Action Plan', sections: ['Milestones', 'Risk Management', 'Next Steps'], target_pages: 1 }
    ]
  },
  technical_spec: {
    name: 'Software Technical Specification',
    description: 'Engineering specification for architecture, data models, and API interfaces.',
    heading_sizes: { h1: 24, h2: 18, h3: 14, h4: 12, body: 12, caption: 10 },
    line_spacing: 1.25,
    paragraph_spacing: 12,
    margins: { top: 0.75, bottom: 0.75, left: 0.75, right: 0.75 },
    include_toc: true,
    include_page_numbers: true,
    bibliography_style: null,
    default_chapters: [
      { title: 'System Overview & Requirements', sections: ['Functional Requirements', 'Non-Functional Requirements'], target_pages: 1 },
      { title: 'Architecture & Component Design', sections: ['System Diagram', 'Data Schema & Models', 'API Contracts'], target_pages: 2 },
      { title: 'Security & Deployment Pipeline', sections: ['Auth Specifications', 'CI/CD Pipeline', 'Monitoring'], target_pages: 1 }
    ]
  },
  executive_brief: {
    name: '1-Page Executive Brief',
    description: 'Concise single-page summary for rapid decision making.',
    heading_sizes: { h1: 20, h2: 15, h3: 13, h4: 11, body: 11, caption: 9 },
    line_spacing: 1.15,
    paragraph_spacing: 8,
    margins: { top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 },
    include_toc: false,
    include_page_numbers: false,
    bibliography_style: null,
    default_chapters: [
      { title: 'Executive Brief & Core Takeaways', sections: ['Core Opportunity', 'Target Outcomes', 'Action Items'], target_pages: 1 }
    ]
  }
}

const DEFAULT_HEADING_SIZES: HeadingSizes = {
  h1: 24, h2: 18, h3: 14, h4: 12, body: 12, caption: 10
}

const DEFAULT_CONFIG: DocumentConfig = {
  pageTarget: 4,
  contentDepth: 'comprehensive',
  lineSpacing: 1.5,
  paragraphSpacing: 12,
  firstLineIndent: 0,
  gutterMargin: 0,
  includeToc: true,
  includePageNumbers: true,
  bibliographyStyle: '',
  pageSize: 'A4',
  orientation: 'portrait',
  margins: { top: 1.0, bottom: 1.0, left: 1.0, right: 1.0 },
  pageBreakBeforeH1: false,
  pageBreakBeforeH1Exceptions: {
    exceptFirstPage: true,
    exceptFreshPage: true,
    keepWithNext: true
  },
  customColors: {


    bodyText: '#0f172a',
    h1Color: '#0f172a',
    h2Color: '#1e293b',
    h3Color: '#334155',
    accentColor: '#3b82f6',
    tableHeaderBg: '#f1f5f9'
  }
}


export const useWordDocStore = create<WordDocState>()(
  persist(
    (set, get) => ({
      // ─── Typography ───
      fontFamily: 'Times New Roman',
      headingSizes: { ...DEFAULT_HEADING_SIZES },
      lineSpacing: 1.5,
      paragraphSpacing: 12,

      // ─── Config ───
      documentConfig: { ...DEFAULT_CONFIG },
      documentPreset: 'academic',
      presets: { ...DEFAULT_PRESETS },

      // ─── Blueprint (Immediately Loaded Default) ───
      blueprint: DEFAULT_PRESETS.academic.default_chapters.map(c => ({
        title: c.title,
        sections: [...c.sections],
        target_pages: c.target_pages
      })),
      blueprintApproved: false,

      // ─── Composition ───
      isComposing: false,
      compositionPhase: '',
      compositionProgress: 0,
      compositionMessage: '',
      generatedSections: [],
      finalHtml: '',
      wordCount: 0,
      estimatedPages: 0,
      compositionSources: [],

      // ─── Pages ───
      totalPages: 1,
      currentPage: 1,

      // ─── Outline ───
      outlineVisible: true,
      outlineHeadings: [],

      // ─── AI Query & Refine State ───
      userQuery: '',
      isRefining: false,
      queryHistory: [],

      setUserQuery: (userQuery) => set({ userQuery }),
      setIsRefining: (isRefining) => set({ isRefining }),
      addQueryToHistory: (query) => set((state) => ({
        queryHistory: [...state.queryHistory, { query, timestamp: new Date().toLocaleTimeString() }]
      })),

      // ─── Actions ───
      setPreset: (preset) => {
        const presets = { ...DEFAULT_PRESETS, ...get().presets }
        const p = presets[preset]
        if (p) {
          set({
            documentPreset: preset,
            headingSizes: { ...p.heading_sizes },
            lineSpacing: p.line_spacing,
            paragraphSpacing: p.paragraph_spacing,
            documentConfig: {
              ...get().documentConfig,
              lineSpacing: p.line_spacing,
              paragraphSpacing: p.paragraph_spacing,
              margins: { ...p.margins },
              includeToc: p.include_toc,
              includePageNumbers: p.include_page_numbers,
              bibliographyStyle: p.bibliography_style || '',
            },
            blueprint: p.default_chapters.map(c => ({
              title: c.title,
              sections: [...c.sections],
              target_pages: c.target_pages
            })),
            blueprintApproved: false
          })
        } else {
          set({ documentPreset: preset })
        }
      },

      loadPresets: (serverPresets) => {
        const merged = { ...DEFAULT_PRESETS, ...serverPresets }
        set({ presets: merged })
      },

      updateConfig: (partial) => set(s => ({
        documentConfig: { ...s.documentConfig, ...partial }
      })),

      setBlueprint: (blueprint) => set({ blueprint, blueprintApproved: false }),

      addChapter: (chapter) => set(s => ({
        blueprint: [...s.blueprint, chapter],
        blueprintApproved: false
      })),

      removeChapter: (index) => set(s => ({
        blueprint: s.blueprint.filter((_, i) => i !== index),
        blueprintApproved: false
      })),

      updateChapter: (index, chapter) => set(s => ({
        blueprint: s.blueprint.map((c, i) => i === index ? { ...c, ...chapter } : c),
        blueprintApproved: false
      })),

      addSectionToChapter: (chapterIndex, section) => set(s => ({
        blueprint: s.blueprint.map((c, i) =>
          i === chapterIndex ? { ...c, sections: [...c.sections, section] } : c
        ),
        blueprintApproved: false
      })),

      removeSectionFromChapter: (chapterIndex, sectionIndex) => set(s => ({
        blueprint: s.blueprint.map((c, i) =>
          i === chapterIndex ? { ...c, sections: c.sections.filter((_, si) => si !== sectionIndex) } : c
        ),
        blueprintApproved: false
      })),

      approveBlueprint: () => set({ blueprintApproved: true }),
      resetBlueprint: () => set({ blueprint: [], blueprintApproved: false }),

      setComposing: (composing) => set({ isComposing: composing }),
      setCompositionPhase: (phase) => set({ compositionPhase: phase }),
      setCompositionProgress: (progress) => set({ compositionProgress: progress }),
      setCompositionMessage: (message) => set({ compositionMessage: message }),

      addGeneratedSection: (section) => set(s => ({
        generatedSections: [...s.generatedSections, section]
      })),

      updateSectionStatus: (chapterIndex, sectionIndex, status) => set(s => ({
        generatedSections: s.generatedSections.map(sec =>
          sec.chapterIndex === chapterIndex && sec.sectionIndex === sectionIndex
            ? { ...sec, status }
            : sec
        )
      })),

      setFinalHtml: (html, wordCount, estimatedPages) => set({
        finalHtml: html, wordCount, estimatedPages
      }),

      setSources: (sources) => set({ compositionSources: sources }),

      resetComposition: () => set({
        isComposing: false,
        compositionPhase: '',
        compositionProgress: 0,
        compositionMessage: '',
        generatedSections: [],
        finalHtml: '',
        wordCount: 0,
        estimatedPages: 0,
        compositionSources: []
      }),

      toggleOutline: () => set(s => ({ outlineVisible: !s.outlineVisible })),
      setOutlineHeadings: (headings) => set({ outlineHeadings: headings }),
      setCurrentPage: (page) => set({ currentPage: page }),
      setTotalPages: (pages) => set({ totalPages: pages }),

      setHeadingSizes: (sizes) => set(s => ({
        headingSizes: { ...s.headingSizes, ...sizes }
      })),

      setLineSpacing: (spacing) => set({ lineSpacing: spacing }),
      setParagraphSpacing: (spacing) => set({ paragraphSpacing: spacing }),
    }),
    {
      name: 'nexus-word-doc',
      partialize: (s) => ({
        documentPreset: s.documentPreset,
        documentConfig: s.documentConfig,
        headingSizes: s.headingSizes,
        lineSpacing: s.lineSpacing,
        paragraphSpacing: s.paragraphSpacing,
        outlineVisible: s.outlineVisible,
      }),
    }
  )
)
