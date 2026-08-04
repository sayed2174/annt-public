/**
 * ResumeForge TypeScript Type Definitions
 */

export interface PersonalInfo {
  full_name: string;
  email: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  portfolio?: string;
  summary?: string;
  photo_base64?: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  title: string;
  location?: string;
  start_date: string;
  end_date?: string | 'present';
  description: string;
  technologies: string[];
  order_index: number;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field?: string;
  start_date?: string;
  end_date?: string;
  graduation_date?: string;
  gpa?: number;
  order_index: number;
}

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  link?: string;
  order_index: number;
}

export interface SkillCategory {
  category: string;
  skills: string[];
  order_index: number;
}

export interface ResumeData {
  personal_info: PersonalInfo;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  skills: SkillCategory[];
  certifications: string[];
  languages?: string[];
  awards?: string[];
  volunteer?: ExperienceEntry[];
  section_order?: string[];
}

export interface JobDescription {
  title: string;
  company?: string;
  company_name?: string;
  description: string;
  text?: string;
  required_skills: string[];
  preferred_skills: string[];
  is_universal?: boolean;
}

export type WorkflowStage =
  | 'initialization'
  | 'company_research'
  | 'strategist_analysis'
  | 'content_generation'
  | 'ats_review'
  | 'refinement_loop'
  | 'finalization';

export type EventType = 'status' | 'progress' | 'complete' | 'error' | 'heartbeat' | 'research_source';

export interface StreamEvent {
  event_type: EventType;
  stage: WorkflowStage;
  message: string;
  progress_percent: number;
  data?: Record<string, unknown>;
  timestamp: string;
}

export interface ResumeMetadata {
  ats_score: number;
  keyword_integration_score: number;
  star_method_compliance: number;
  refinement_loops: number;
  action_verbs_used: string[];
  generated_at: string;
}

export interface GeneratedResume extends ResumeData {
  metadata: ResumeMetadata;
}

export interface ResumeGenerationRequest {
  resume_data: ResumeData;
  job_description: JobDescription;
  session_id?: string;
}

export interface ResumeGenerationResponse {
  success: boolean;
  resume: GeneratedResume | null;
  ats_score: number | null;
  execution_time_seconds: number;
  refinement_loops: number;
  message: string;
}

export interface AgentStatus {
  stage: WorkflowStage;
  message: string;
  progress: number;
  isActive: boolean;
}

export type JobStatusType = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timed_out';

export interface JobStatus {
  job_id: string;
  status: JobStatusType;
  progress: number;
  current_stage: WorkflowStage;
  message: string;
  elapsed_seconds: number;
  created_at: string;
  events_count: number;
}

export interface WebSource {
  url: string;
  title: string;
  snippet: string;
  data_extracted: Record<string, unknown>;
  source_type: 'search' | 'scrape' | 'api' | 'news';
  query_used?: string;
  fetched_at: string;
}

export interface CompanyResearchData {
  company_name: string;
  industry?: string;
  company_size?: string;
  intelligence: Record<string, unknown>;
  confidence_score: number;
  created_at: string;
  cached: boolean;
}

export interface GenerationHistoryItem {
  id: string;
  company_name: string;
  role_title: string;
  ats_score: number;
  refinement_loops: number;
  execution_time: number;
  model_used: string;
  status: string;
  created_at: string;
}

export type SectionType =
  | 'personal_info'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'languages'
  | 'awards'
  | 'volunteer'
  | 'shuffler'
  | 'job_description'
  | 'import'
  | 'recommendations'
  | 'preview'
  | 'designer'
  | 'generate';

export interface JobRecommendation {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
  source: string;
  posted_date?: string;
  salary_range?: string;
  remote_type?: string;
  match_score: number;
  required_skills: string[];
  preferred_skills: string[];
  recommendation_reason?: string;
}

export interface ImportResult {
  success: boolean;
  data?: ResumeData;
  message: string;
  parsing_confidence?: number;
  file_type?: string;
}

export interface APIError {
  error: string;
  detail?: string;
  status_code: number;
  timestamp: string;
}
