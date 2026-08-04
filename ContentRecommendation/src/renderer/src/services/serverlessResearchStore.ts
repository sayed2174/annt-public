/**
 * 📚 Serverless Research Storage Engine
 * Persistent local cache for Research Agent company intelligence, web sources, and role benchmarks.
 */

export interface CachedCompanyResearch {
  company_name: string
  industry: string
  company_size: string
  stage?: string
  intelligence: {
    core_values: string[]
    culture_keywords: string[]
    work_environment: string
    tech_stack: string[]
    engineering_culture: string
    recent_news: Array<{ title: string; summary: string }>
    growth_areas: string[]
    hiring_trends: string
    valued_traits: string[]
    red_flags: string[]
    tone_match: string
    emphasis_areas: string[]
    keyword_priorities: Record<string, number>
  }
  sources: Array<{
    title: string
    url: string
    snippet: string
    fetched_at?: string
  }>
  cached_at?: string
}

export interface CachedRoleResearch {
  role_title: string
  company_name?: string
  seniority_level: string
  must_have_skills: string[]
  nice_to_have: string[]
  domain_expertise: string[]
  success_indicators: string[]
  common_backgrounds: string[]
  market_demand: string
  salary_range: string
  competition_level: string
  resume_focus: string
  experience_narrative: string
  project_showcase: string[]
  cached_at?: string
}

const COMPANY_RESEARCH_KEY = 'RESUME_COMPANY_RESEARCH_CACHE'
const ROLE_RESEARCH_KEY = 'RESUME_ROLE_RESEARCH_CACHE'

export const serverlessResearchStore = {
  /**
   * Get cached company research by name
   */
  getCompanyResearch: (companyName: string): CachedCompanyResearch | null => {
    try {
      const raw = localStorage.getItem(COMPANY_RESEARCH_KEY)
      if (!raw) return null
      const cache: Record<string, CachedCompanyResearch> = JSON.parse(raw)
      const key = companyName.trim().toLowerCase()
      return cache[key] || null
    } catch {
      return null
    }
  },

  /**
   * Save company research to local storage
   */
  saveCompanyResearch: (data: CachedCompanyResearch): void => {
    try {
      const raw = localStorage.getItem(COMPANY_RESEARCH_KEY)
      const cache: Record<string, CachedCompanyResearch> = raw ? JSON.parse(raw) : {}
      const key = data.company_name.trim().toLowerCase()
      cache[key] = {
        ...data,
        cached_at: new Date().toISOString()
      }
      localStorage.setItem(COMPANY_RESEARCH_KEY, JSON.stringify(cache))
    } catch {
      // Storage quota fallback
    }
  },

  /**
   * Get cached role research
   */
  getRoleResearch: (roleTitle: string, companyName?: string): CachedRoleResearch | null => {
    try {
      const raw = localStorage.getItem(ROLE_RESEARCH_KEY)
      if (!raw) return null
      const cache: Record<string, CachedRoleResearch> = JSON.parse(raw)
      const key = `${roleTitle.trim()}_${companyName?.trim() || ''}`.toLowerCase()
      return cache[key] || null
    } catch {
      return null
    }
  },

  /**
   * Save role research to local storage
   */
  saveRoleResearch: (data: CachedRoleResearch): void => {
    try {
      const raw = localStorage.getItem(ROLE_RESEARCH_KEY)
      const cache: Record<string, CachedRoleResearch> = raw ? JSON.parse(raw) : {}
      const key = `${data.role_title.trim()}_${data.company_name?.trim() || ''}`.toLowerCase()
      cache[key] = {
        ...data,
        cached_at: new Date().toISOString()
      }
      localStorage.setItem(ROLE_RESEARCH_KEY, JSON.stringify(cache))
    } catch {
      // Storage quota fallback
    }
  },

  /**
   * Clear all research caches
   */
  clearAll: (): void => {
    localStorage.removeItem(COMPANY_RESEARCH_KEY)
    localStorage.removeItem(ROLE_RESEARCH_KEY)
  }
}
