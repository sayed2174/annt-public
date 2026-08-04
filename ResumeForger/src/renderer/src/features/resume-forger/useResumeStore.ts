/**
 * ResumeForge Zustand Store
 * Complete state management with persistence
 * Adapted for main IDE frontend (Zustand v5, no uuid pkg - uses crypto.randomUUID)
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import modelsData from '../../config/models.json';
import { useAIStore } from '../../stores/aiStore';
import type {
  ResumeData,
  JobDescription,
  ExperienceEntry,
  ProjectEntry,
  EducationEntry,
  SkillCategory,
  StreamEvent,
  AgentStatus,
  GeneratedResume,
  ResumeMetadata,
  SectionType,
  WebSource,
  GenerationHistoryItem,
  JobStatusType,
  JobRecommendation,
} from './types';

// Model type from IDE
export interface AIModel {
  id: string;
  name: string;
  provider: string;
  description?: string;
  max_tokens?: number;
  is_default?: boolean;
  is_active?: boolean;
}

const initialResumeData: ResumeData = {
  personal_info: {
    full_name: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    portfolio: '',
    summary: '',
    photo_base64: '',
  },
  experience: [],
  education: [],
  projects: [],
  skills: [],
  certifications: [],
  languages: [],
  awards: [],
  volunteer: [],
  section_order: ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "awards", "volunteer"],
};

const initialJobDescription: JobDescription = {
  title: '',
  company: '',
  description: '',
  required_skills: [],
  preferred_skills: [],
  is_universal: false,
};

const initialAgentStatus: AgentStatus = {
  stage: 'initialization',
  message: 'Ready to generate',
  progress: 0,
  isActive: false,
};

interface ResumeState {
  resumeData: ResumeData;
  jobDescription: JobDescription;
  generatedResume: GeneratedResume | null;
  optimizedResume: any | null;
  primaryModel: string;
  fallbackModel: string;
  availableModels: AIModel[];
  isSidebarOpen: boolean;
  activeSection: SectionType;
  isGenerating: boolean;
  agentStatus: AgentStatus;
  eventLog: StreamEvent[];
  currentJobId: string | null;
  jobStatus: JobStatusType | null;
  researchSources: WebSource[];
  generationHistory: GenerationHistoryItem[];
  jobRecommendations: JobRecommendation[];
  lastOptimizationMetadata: ResumeMetadata | null;

  setLastOptimizationMetadata: (metadata: ResumeMetadata | null) => void;
  setPersonalInfo: (info: Partial<ResumeData['personal_info']>) => void;
  addExperience: (experience: Omit<ExperienceEntry, 'id' | 'order_index'>) => void;
  updateExperience: (id: string, updates: Partial<ExperienceEntry>) => void;
  removeExperience: (id: string) => void;
  reorderExperience: (orderedIds: string[]) => void;
  addProject: (project: Omit<ProjectEntry, 'id' | 'order_index'>) => void;
  updateProject: (id: string, updates: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  reorderProjects: (orderedIds: string[]) => void;
  addEducation: (education: Omit<EducationEntry, 'id' | 'order_index'>) => void;
  updateEducation: (id: string, updates: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;
  addSkillCategory: (category: Omit<SkillCategory, 'order_index'>) => void;
  updateSkillCategory: (category: string, updates: Partial<SkillCategory>) => void;
  removeSkillCategory: (category: string) => void;
  setCertifications: (certs: string[]) => void;
  setLanguages: (langs: string[]) => void;
  setAwards: (awards: string[]) => void;
  setSectionOrder: (order: string[]) => void;
  addVolunteer: (volunteer: Omit<ExperienceEntry, 'id' | 'order_index'>) => void;
  updateVolunteer: (id: string, updates: Partial<ExperienceEntry>) => void;
  removeVolunteer: (id: string) => void;
  reorderVolunteer: (orderedIds: string[]) => void;
  setJobRecommendations: (recs: any[]) => void;
  setJobDescription: (jd: Partial<JobDescription>) => void;
  setResumeData: (data: ResumeData) => void;
  setGeneratedResume: (resume: GeneratedResume | null) => void;
  setOptimizedResume: (resume: any | null) => void;
  setPrimaryModel: (model: string) => void;
  setFallbackModel: (model: string) => void;
  fetchAvailableModels: () => Promise<AIModel[]>;
  toggleSidebar: () => void;
  setActiveSection: (section: SectionType) => void;
  setIsGenerating: (generating: boolean) => void;
  updateAgentStatus: (status: Partial<AgentStatus>) => void;
  addEvent: (event: StreamEvent) => void;
  clearEvents: () => void;
  setCurrentJobId: (jobId: string | null) => void;
  setJobStatus: (status: JobStatusType | null) => void;
  setResearchSources: (sources: WebSource[]) => void;
  addResearchSource: (source: WebSource) => void;
  setGenerationHistory: (history: GenerationHistoryItem[]) => void;
  startGeneration: () => void;
  resetStore: () => void;
}

export const useResumeStore = create<ResumeState>()(
  persist(
    (set, get) => ({
      resumeData: initialResumeData,
      jobDescription: initialJobDescription,
      generatedResume: null,
      optimizedResume: null,
      primaryModel: modelsData.find(m => m.is_default)?.id || (modelsData[0] ? modelsData[0].id : 'mistral-large-latest'),
      fallbackModel: modelsData.find(m => m.id === 'mistral-small-latest')?.id || modelsData[1]?.id || 'mistral-small-latest',
      availableModels: [],
      isSidebarOpen: true,
      activeSection: 'personal_info',
      isGenerating: false,
      agentStatus: initialAgentStatus,
      eventLog: [],
      currentJobId: null,
      jobStatus: null,
      researchSources: [],
      generationHistory: [],
      jobRecommendations: [],
      lastOptimizationMetadata: null,



      setPersonalInfo: (info) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            personal_info: { ...state.resumeData.personal_info, ...info },
          },
        })),

      addExperience: (experience) =>
        set((state) => {
          const newExperience: ExperienceEntry = {
            ...experience,
            id: crypto.randomUUID(),
            order_index: state.resumeData.experience.length,
          };
          return {
            resumeData: {
              ...state.resumeData,
              experience: [...state.resumeData.experience, newExperience],
            },
          };
        }),

      updateExperience: (id, updates) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            experience: state.resumeData.experience.map((exp) =>
              exp.id === id ? { ...exp, ...updates } : exp
            ),
          },
        })),

      removeExperience: (id) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            experience: state.resumeData.experience
              .filter((exp) => exp.id !== id)
              .map((exp, idx) => ({ ...exp, order_index: idx })),
          },
        })),

      reorderExperience: (orderedIds) =>
        set((state) => {
          const expMap = new Map(state.resumeData.experience.map((e) => [e.id, e]));
          return {
            resumeData: {
              ...state.resumeData,
              experience: orderedIds
                .map((id, idx) => {
                  const exp = expMap.get(id);
                  return exp ? { ...exp, order_index: idx } : null;
                })
                .filter((e): e is ExperienceEntry => e !== null),
            },
          };
        }),

      addProject: (project) =>
        set((state) => {
          const newProject: ProjectEntry = {
            ...project,
            id: crypto.randomUUID(),
            order_index: state.resumeData.projects.length,
          };
          return {
            resumeData: {
              ...state.resumeData,
              projects: [...state.resumeData.projects, newProject],
            },
          };
        }),

      updateProject: (id, updates) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            projects: state.resumeData.projects.map((proj) =>
              proj.id === id ? { ...proj, ...updates } : proj
            ),
          },
        })),

      removeProject: (id) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            projects: state.resumeData.projects
              .filter((proj) => proj.id !== id)
              .map((proj, idx) => ({ ...proj, order_index: idx })),
          },
        })),

      reorderProjects: (orderedIds) =>
        set((state) => {
          const projMap = new Map(state.resumeData.projects.map((p) => [p.id, p]));
          return {
            resumeData: {
              ...state.resumeData,
              projects: orderedIds
                .map((id, idx) => {
                  const proj = projMap.get(id);
                  return proj ? { ...proj, order_index: idx } : null;
                })
                .filter((p): p is ProjectEntry => p !== null),
            },
          };
        }),

      addEducation: (education) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            education: [
              ...state.resumeData.education,
              { ...education, id: crypto.randomUUID(), order_index: state.resumeData.education.length },
            ],
          },
        })),

      updateEducation: (id, updates) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            education: state.resumeData.education.map((edu) =>
              edu.id === id ? { ...edu, ...updates } : edu
            ),
          },
        })),

      removeEducation: (id) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            education: state.resumeData.education
              .filter((edu) => edu.id !== id)
              .map((edu, idx) => ({ ...edu, order_index: idx })),
          },
        })),

      addSkillCategory: (category) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            skills: [
              ...state.resumeData.skills,
              { ...category, order_index: state.resumeData.skills.length },
            ],
          },
        })),

      updateSkillCategory: (category, updates) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            skills: state.resumeData.skills.map((skill) =>
              skill.category === category ? { ...skill, ...updates } : skill
            ),
          },
        })),

      removeSkillCategory: (category) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            skills: state.resumeData.skills
              .filter((skill) => skill.category !== category)
              .map((skill, idx) => ({ ...skill, order_index: idx })),
          },
        })),

      setCertifications: (certs) => set(state => ({ resumeData: { ...state.resumeData, certifications: certs }})),
      setLanguages: (langs) => set(state => ({ resumeData: { ...state.resumeData, languages: langs }})),
      setAwards: (awards) => set(state => ({ resumeData: { ...state.resumeData, awards }})),
      setSectionOrder: (order) => set(state => ({ resumeData: { ...state.resumeData, section_order: order }})),


      setJobDescription: (jd) =>
        set((state) => ({
          jobDescription: { ...state.jobDescription, ...jd },
        })),

      setResumeData: (data) => set((state) => ({
        resumeData: {
          ...initialResumeData,
          ...data,
          personal_info: {
            ...initialResumeData.personal_info,
            ...(data?.personal_info || {})
          }
        }
      })),
      setLastOptimizationMetadata: (metadata) => set({ lastOptimizationMetadata: metadata }),
      setGeneratedResume: (resume) =>
        set((state) => {
          if (!resume) {
            return { generatedResume: null };
          }

          const { personal_info, experience, education, projects, skills, certifications, languages, awards, volunteer, metadata } = resume;
          
          const mergedPersonalInfo = {
            ...state.resumeData.personal_info,
            ...personal_info,
          };

          const mergedExperience = (experience && experience.length > 0)
            ? experience.map((exp, idx) => ({
                ...exp,
                id: exp.id || crypto.randomUUID(),
                order_index: exp.order_index ?? idx,
              }))
            : state.resumeData.experience;

          const mergedEducation = (education && education.length > 0)
            ? education.map((edu, idx) => ({
                ...edu,
                id: edu.id || crypto.randomUUID(),
                order_index: edu.order_index ?? idx,
              }))
            : state.resumeData.education;

          const mergedProjects = (projects && projects.length > 0)
            ? projects.map((proj, idx) => ({
                ...proj,
                id: proj.id || crypto.randomUUID(),
                order_index: proj.order_index ?? idx,
              }))
            : state.resumeData.projects;

          const mergedSkills = (skills && skills.length > 0)
            ? skills.map((skill, idx) => ({
                ...skill,
                order_index: skill.order_index ?? idx,
              }))
            : state.resumeData.skills;

          const mergedCertifications = (certifications && certifications.length > 0)
            ? certifications
            : state.resumeData.certifications;

          const mergedLanguages = (languages && languages.length > 0)
            ? languages
            : state.resumeData.languages || [];

          const mergedAwards = (awards && awards.length > 0)
            ? awards
            : state.resumeData.awards || [];

          const mergedVolunteer = (volunteer && volunteer.length > 0)
            ? volunteer.map((v, idx) => ({
                ...v,
                id: v.id || crypto.randomUUID(),
                order_index: v.order_index ?? idx,
              }))
            : state.resumeData.volunteer || [];

          const updatedResumeData = {
            ...state.resumeData,
            personal_info: mergedPersonalInfo,
            experience: mergedExperience,
            education: mergedEducation,
            projects: mergedProjects,
            skills: mergedSkills,
            certifications: mergedCertifications,
            languages: mergedLanguages,
            awards: mergedAwards,
            volunteer: mergedVolunteer,
          };

          return {
            resumeData: updatedResumeData,
            generatedResume: {
              ...resume,
              ...updatedResumeData,
            },
            lastOptimizationMetadata: metadata || null,
          };
        }),
      setOptimizedResume: (resume) => set({ optimizedResume: resume }),

      toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
      setActiveSection: (section) => set({ activeSection: section }),
      setPrimaryModel: (model) => set({ primaryModel: model }),
      setFallbackModel: (model) => set({ fallbackModel: model }),
      fetchAvailableModels: async () => {
        const aiStore = useAIStore.getState();
        aiStore.fetchModels();
        const models = aiStore.availableModels || [];
        set({ availableModels: models });
        return models;
      },
      setIsGenerating: (generating) => set({ isGenerating: generating }),

      updateAgentStatus: (status) =>
        set((state) => ({
          agentStatus: { ...state.agentStatus, ...status },
        })),

      addEvent: (event) =>
        set((state) => ({
          eventLog: [...state.eventLog, event],
        })),

      clearEvents: () => set({ eventLog: [] }),

      setCurrentJobId: (jobId) => set({ currentJobId: jobId }),
      setJobStatus: (status) => set({ jobStatus: status }),
      setResearchSources: (sources) => set({ researchSources: sources }),
      startGeneration: () => set({ 
        isGenerating: true, 
        agentStatus: { stage: 'initialization', message: 'Starting agents...', progress: 0, isActive: true } 
      }),
      addResearchSource: (source) =>
        set((state) => ({
          researchSources: [...state.researchSources, source],
        })),
      setGenerationHistory: (history) => set({ generationHistory: history }),

      addVolunteer: (volunteer) =>
        set((state) => {
          const newVolunteer: ExperienceEntry = {
            ...volunteer,
            id: crypto.randomUUID(),
            order_index: state.resumeData.volunteer?.length || 0,
          };
          return {
            resumeData: {
              ...state.resumeData,
              volunteer: [...(state.resumeData.volunteer || []), newVolunteer],
            },
          };
        }),

      updateVolunteer: (id, updates) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            volunteer: (state.resumeData.volunteer || []).map((v) =>
              v.id === id ? { ...v, ...updates } : v
            ),
          },
        })),

      removeVolunteer: (id) =>
        set((state) => ({
          resumeData: {
            ...state.resumeData,
            volunteer: (state.resumeData.volunteer || [])
              .filter((v) => v.id !== id)
              .map((v, idx) => ({ ...v, order_index: idx })),
          },
        })),

      reorderVolunteer: (orderedIds) =>
        set((state) => {
          const vMap = new Map((state.resumeData.volunteer || []).map((v) => [v.id, v]));
          return {
            resumeData: {
              ...state.resumeData,
              volunteer: orderedIds
                .map((id, idx) => {
                  const v = vMap.get(id);
                  return v ? { ...v, order_index: idx } : null;
                })
                .filter((v): v is ExperienceEntry => v !== null),
            },
          };
        }),

      setJobRecommendations: (recs) => set({ jobRecommendations: recs }),

      resetStore: () =>
        set({
          resumeData: initialResumeData,
          jobDescription: initialJobDescription,
          generatedResume: null,
          optimizedResume: null,
          isGenerating: false,
          agentStatus: initialAgentStatus,
          eventLog: [],
          currentJobId: null,
          jobStatus: null,
          researchSources: [],
          generationHistory: [],
          jobRecommendations: [],
          lastOptimizationMetadata: null,
        }),

    }),
    {
      name: 'resumeforge-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        resumeData: state.resumeData,
        jobDescription: state.jobDescription,
        primaryModel: state.primaryModel,
        fallbackModel: state.fallbackModel,
        researchSources: state.researchSources,
        generationHistory: state.generationHistory,
        jobRecommendations: state.jobRecommendations,
        generatedResume: state.generatedResume,
        lastOptimizationMetadata: state.lastOptimizationMetadata,
      }),
    }
  )
);

export default useResumeStore;
