/**
 * 🎨 PPT Maker Store - Zustand Store for Presentation State Management
 * Production Grade State Management for PowerPoint Creation
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { pptAPI, SlideContent, TemplateInfo, SlideTemplate, PresentationResponse } from '../services/pptService'
import { showToast } from '../utils/toast'
import modelsData from '../config/models.json'

// Extend SlideContent to include id for UI rendering key tracking
export interface EditorSlideContent extends SlideContent {
  id: string
}

// Default slide factory
const createDefaultSlide = (order = 0): EditorSlideContent => ({
  id: crypto.randomUUID(),
  layout: 'title_content',
  title: '',
  subtitle: '',
  content: '',
  content_2: '',
  bullet_points: [],
  image_url: undefined,
  notes: '',
  order,
});

// Default templates (fallback if API fails)
const DEFAULT_TEMPLATES: TemplateInfo[] = [
  { id: 'business', name: 'Business', description: 'Professional corporate style', color_schemes: ['corporate', 'minimal', 'dark'] },
  { id: 'academic', name: 'Academic', description: 'Educational and research focused', color_schemes: ['corporate', 'nature', 'light'] },
  { id: 'creative', name: 'Creative', description: 'Bold and artistic design', color_schemes: ['creative', 'sunset', 'ocean'] },
  { id: 'tech', name: 'Tech', description: 'Modern technology theme', color_schemes: ['dark', 'ocean', 'corporate'] },
  { id: 'minimal', name: 'Minimal', description: 'Clean and simple', color_schemes: ['minimal', 'light', 'corporate'] },
  { id: 'pitch_deck', name: 'Pitch Deck', description: 'Startup presentation style', color_schemes: ['sunset', 'creative', 'corporate'] },
  { id: 'portfolio', name: 'Portfolio', description: 'Showcase your work', color_schemes: ['creative', 'dark', 'minimal'] },
  { id: 'report', name: 'Report', description: 'Data-driven reporting', color_schemes: ['corporate', 'nature', 'light'] },
];

// Default color schemes (fallback if API fails)
const DEFAULT_COLOR_SCHEMES = [
  { id: 'corporate', name: 'Corporate', primary: '#1E3A5F', secondary: '#4A90A4', accent: '#E8B339' },
  { id: 'creative', name: 'Creative', primary: '#6B2D5C', secondary: '#F18F01', accent: '#048A81' },
  { id: 'minimal', name: 'Minimal', primary: '#212121', secondary: '#757575', accent: '#BDBDBD' },
  { id: 'nature', name: 'Nature', primary: '#2E7D32', secondary: '#558B2F', accent: '#81C784' },
  { id: 'sunset', name: 'Sunset', primary: '#E64A19', secondary: '#F57C00', accent: '#FFB74D' },
  { id: 'ocean', name: 'Ocean', primary: '#00695C', secondary: '#00838F', accent: '#4DD0E1' },
  { id: 'dark', name: 'Dark', primary: '#1A237E', secondary: '#283593', accent: '#5C6BC0' },
  { id: 'light', name: 'Light', primary: '#424242', secondary: '#616161', accent: '#9E9E9E' },
];

// Default slide layouts (fallback if API fails)
const DEFAULT_SLIDE_LAYOUTS: SlideTemplate[] = [
  { id: 'title', name: 'Title Slide', description: 'Title and subtitle layout', layout: 'title' },
  { id: 'title_content', name: 'Title & Content', description: 'Title with content area', layout: 'title_content' },
  { id: 'two_content', name: 'Two Content', description: 'Two-column layout', layout: 'two_content' },
  { id: 'comparison', name: 'Comparison', description: 'Compare two items', layout: 'comparison' },
  { id: 'quote', name: 'Quote', description: 'Large centered quote', layout: 'blank' },
  { id: 'section_header', name: 'Section Header', description: 'Section divider slide', layout: 'section_header' },
  { id: 'title_only', name: 'Title Only', description: 'Just a title', layout: 'title_only' },
  { id: 'blank', name: 'Blank', description: 'Empty slide', layout: 'blank' },
];

export interface AIModelInfo {
  id: string
  name: string
  provider: string
  description?: string
  isAvailable?: boolean
}

export interface PPTMakerState {
  title: string
  subtitle: string
  template: string
  colorScheme: string
  slides: EditorSlideContent[]
  author: string
  company: string
  
  // UI State
  activeSlideId: string | null
  isGenerating: boolean
  isSaving: boolean
  showPreview: boolean
  currentPresentation: any | null
  
  // Templates & Options
  templates: TemplateInfo[]
  colorSchemes: any[]
  slideLayouts: SlideTemplate[]
  myPresentations: PresentationResponse[]
  
  // AI Generation State
  aiTopic: string
  aiSlideCount: number
  aiAudience: string
  aiKeyPoints: string[]
  aiIncludeImages: boolean
  selectedModel: string
  availableModels: AIModelInfo[]

  // AI Query & Refine State
  userQuery: string
  isRefining: boolean
  queryHistory: Array<{ query: string; timestamp: string }>
}

export interface PPTMakerActions {
  setTitle: (title: string) => void
  setSubtitle: (subtitle: string) => void
  setTemplate: (template: string) => void
  setColorScheme: (colorScheme: string) => void
  setAuthor: (author: string) => void
  setCompany: (company: string) => void
  
  setAITopic: (aiTopic: string) => void
  setAISlideCount: (aiSlideCount: number) => void
  setAIAudience: (aiAudience: string) => void
  setAIKeyPoints: (aiKeyPoints: string[]) => void
  setSelectedModel: (selectedModel: string) => void
  setAvailableModels: (availableModels: AIModelInfo[]) => void
  setAIIncludeImages: (aiIncludeImages: boolean) => void
  addAIKeyPoint: (point: string) => void
  removeAIKeyPoint: (index: number) => void
  loadModelsFromAIStore: (aiStoreModels: any[]) => void

  setUserQuery: (userQuery: string) => void
  setIsRefining: (isRefining: boolean) => void
  addQueryToHistory: (query: string) => void
  
  addSlide: (layout?: string) => string
  removeSlide: (slideId: string) => void
  duplicateSlide: (slideId: string) => string | undefined
  moveSlide: (slideId: string, direction: 'up' | 'down') => void
  updateSlide: (slideId: string, updates: Partial<EditorSlideContent>) => void
  setActiveSlide: (slideId: string | null) => void
  
  addBulletPoint: (slideId: string, point: string) => void
  removeBulletPoint: (slideId: string, index: number) => void
  updateBulletPoint: (slideId: string, index: number, value: string) => void
  
  loadTemplates: () => Promise<void>
  loadColorSchemes: () => Promise<void>
  loadSlideLayouts: () => Promise<void>
  loadMyPresentations: () => Promise<void>
  loadPresentation: (pptId: string) => Promise<void>
  createPresentation: (sessionId?: string | null) => Promise<any>
  generateWithAI: (sessionId?: string | null) => Promise<any>
  downloadPresentation: (pptId: string, filename?: string) => Promise<void>
  deletePresentation: (pptId: string) => Promise<void>
  clonePresentation: (pptId: string) => Promise<any>
  resetPresentation: () => void
  togglePreview: () => void
  setShowPreview: (showPreview: boolean) => void
}

export const usePPTMakerStore = create<PPTMakerState & PPTMakerActions>()(
  persist(
    (set, get) => ({
      // Presentation Data
      title: '',
      subtitle: '',
      template: 'business',
      colorScheme: 'corporate',
      slides: [createDefaultSlide(0)],
      author: '',
      company: '',
      
      // UI State
      activeSlideId: null,
      isGenerating: false,
      isSaving: false,
      showPreview: false,
      currentPresentation: null,
      
      // Templates & Options
      templates: DEFAULT_TEMPLATES,
      colorSchemes: DEFAULT_COLOR_SCHEMES,
      slideLayouts: DEFAULT_SLIDE_LAYOUTS,
      myPresentations: [],
      
      // AI Generation State
      aiTopic: '',
      aiSlideCount: 5,
      aiAudience: 'general',
      aiKeyPoints: [],
      aiIncludeImages: false,
      selectedModel: modelsData.find(m => m.is_default)?.id || (modelsData[0] ? modelsData[0].id : 'mistral-large-latest'),
      availableModels: [],
      
      // Actions - Basic Setters
      setTitle: (title) => set({ title }),
      setSubtitle: (subtitle) => set({ subtitle }),
      setTemplate: (template) => set({ template }),
      setColorScheme: (colorScheme) => set({ colorScheme }),
      setAuthor: (author) => set({ author }),
      setCompany: (company) => set({ company }),
      
      // AI Setters
      setAITopic: (aiTopic) => set({ aiTopic }),
      setAISlideCount: (aiSlideCount) => set({ aiSlideCount }),
      setAIAudience: (aiAudience) => set({ aiAudience }),
      setAIKeyPoints: (aiKeyPoints) => set({ aiKeyPoints }),
      setSelectedModel: (selectedModel) => set({ selectedModel }),
      setAvailableModels: (availableModels) => set({ availableModels }),
      setAIIncludeImages: (aiIncludeImages) => set({ aiIncludeImages }),
      addAIKeyPoint: (point) => set((state) => ({
        aiKeyPoints: [...state.aiKeyPoints, point],
      })),
      removeAIKeyPoint: (index) => set((state) => ({
        aiKeyPoints: state.aiKeyPoints.filter((_, i) => i !== index),
      })),

      // AI Query & Refine State
      userQuery: '',
      isRefining: false,
      queryHistory: [],

      setUserQuery: (userQuery) => set({ userQuery }),
      setIsRefining: (isRefining) => set({ isRefining }),
      addQueryToHistory: (query) => set((state) => ({
        queryHistory: [...state.queryHistory, { query, timestamp: new Date().toLocaleTimeString() }]
      })),

      // Load models from aiStore
      loadModelsFromAIStore: (aiStoreModels) => {
        if (aiStoreModels && aiStoreModels.length > 0) {
          const transformedModels: AIModelInfo[] = aiStoreModels.map(model => ({
            id: model.id || model.model_id || model.name,
            name: model.name || model.model_name || model.id,
            provider: model.provider || 'unknown',
            description: model.description || model.capabilities || '',
            isAvailable: model.isAvailable !== false,
          }));
          set({ availableModels: transformedModels });
          
          const currentModel = get().selectedModel;
          if (!transformedModels.find(m => m.id === currentModel)) {
            const availableModel = transformedModels.find(m => m.isAvailable !== false);
            if (availableModel) {
              set({ selectedModel: availableModel.id });
            }
          }
        }
      },
      
      // Slide Management
      addSlide: (layout = 'title_content') => {
        const state = get();
        const newSlide = createDefaultSlide(state.slides.length);
        newSlide.layout = layout;
        set({
          slides: [...state.slides, newSlide],
          activeSlideId: newSlide.id,
        });
        return newSlide.id;
      },
      
      removeSlide: (slideId) => {
        const state = get();
        if (state.slides.length <= 1) {
          showToast('Cannot remove the last slide', 'warning');
          return;
        }
        const newSlides = state.slides.filter((s) => s.id !== slideId);
        newSlides.forEach((s, i) => (s.order = i));
        set({
          slides: newSlides,
          activeSlideId: newSlides[0]?.id || null,
        });
      },
      
      duplicateSlide: (slideId) => {
        const state = get();
        const slide = state.slides.find((s) => s.id === slideId);
        if (!slide) return;
        
        const newSlide = {
          ...slide,
          id: crypto.randomUUID(),
          order: state.slides.length,
        };
        set({ slides: [...state.slides, newSlide] });
        return newSlide.id;
      },
      
      moveSlide: (slideId, direction) => {
        const state = get();
        const index = state.slides.findIndex((s) => s.id === slideId);
        if (index === -1) return;
        
        const newIndex = direction === 'up' ? index - 1 : index + 1;
        if (newIndex < 0 || newIndex >= state.slides.length) return;
        
        const newSlides = [...state.slides];
        [newSlides[index], newSlides[newIndex]] = [newSlides[newIndex], newSlides[index]];
        newSlides.forEach((s, i) => (s.order = i));
        
        set({ slides: newSlides });
      },
      
      updateSlide: (slideId, updates) => {
        const state = get();
        const newSlides = state.slides.map((s) =>
          s.id === slideId ? { ...s, ...updates } : s
        );
        set({ slides: newSlides });
      },
      
      setActiveSlide: (slideId) => set({ activeSlideId: slideId }),
      
      // Bullet Points Management
      addBulletPoint: (slideId, point) => {
        const slide = get().slides.find((s) => s.id === slideId);
        if (!slide) return;
        
        const bullet_points = [...(slide.bullet_points || []), point];
        get().updateSlide(slideId, { bullet_points });
      },
      
      removeBulletPoint: (slideId, index) => {
        const slide = get().slides.find((s) => s.id === slideId);
        if (!slide) return;
        
        const bullet_points = (slide.bullet_points || []).filter((_, i) => i !== index);
        get().updateSlide(slideId, { bullet_points });
      },
      
      updateBulletPoint: (slideId, index, value) => {
        const slide = get().slides.find((s) => s.id === slideId);
        if (!slide) return;
        
        const bullet_points = [...(slide.bullet_points || [])];
        bullet_points[index] = value;
        get().updateSlide(slideId, { bullet_points });
      },
      
      // API Actions
      loadTemplates: async () => {
        try {
          const data: any = await pptAPI.getTemplates();
          if (data.templates?.length > 0) {
            set({ templates: data.templates });
          }
        } catch (error) {
          console.warn('Failed to load templates from API, using defaults:', error);
        }
      },
      
      loadColorSchemes: async () => {
        try {
          const data: any = await pptAPI.getColorSchemes();
          if (data.schemes?.length > 0) {
            set({ colorSchemes: data.schemes });
          }
        } catch (error) {
          console.warn('Failed to load color schemes from API, using defaults:', error);
        }
      },
      
      loadSlideLayouts: async () => {
        try {
          const data: any = await pptAPI.getSlideLayouts();
          if (data.layouts?.length > 0) {
            set({ slideLayouts: data.layouts });
          }
        } catch (error) {
          console.warn('Failed to load slide layouts from API, using defaults:', error);
        }
      },
      
      loadMyPresentations: async () => {
        try {
          const data = await pptAPI.getMyPresentations();
          set({ myPresentations: (data as any).presentations || data || [] });
        } catch (error) {
          console.error('Failed to load presentations:', error);
          showToast('Failed to load your presentations', 'error');
        }
      },
      
      loadPresentation: async (pptId) => {
        try {
          const data = await pptAPI.getPresentationPreview(pptId);
          if (data) {
            set({
              title: data.title || '',
              template: data.template || 'business',
              colorScheme: data.color_scheme || 'corporate',
              currentPresentation: data,
            });
            if (data.slides && data.slides.length > 0) {
              const validSlides = data.slides.map((s: any, i: number) => ({
                ...s,
                id: s.id || crypto.randomUUID(),
                order: i
              }));
              set({
                slides: validSlides,
                activeSlideId: validSlides[0].id
              });
            } else {
              const defaultSlide = {
                id: crypto.randomUUID(),
                layout: 'title_content',
                title: 'No Slides Found',
                content: 'This presentation was generated before slide metadata tracking was enabled! You can still download the .pptx file, but it cannot be rendered in this visual editor.',
                order: 0,
              };
              set({ slides: [defaultSlide], activeSlideId: defaultSlide.id });
            }
            showToast('Presentation loaded into editor', 'success');
          }
        } catch (error) {
          showToast('Failed to load presentation summary', 'error');
        }
      },
      
      createPresentation: async (sessionId = null) => {
        const state = get();
        
        if (!state.title.trim()) {
          showToast('Please enter a presentation title', 'warning');
          throw new Error('Title is required');
        }
        
        set({ isSaving: true });
        
        try {
          const data = {
            title: state.title.trim(),
            subtitle: state.subtitle?.trim(),
            template: state.template,
            color_scheme: state.colorScheme,
            slides: state.slides.map(({ id, ...slide }) => {
              let layout = slide.layout;
              if (layout === 'quote') layout = 'section_header';
              if (layout === 'comparison') layout = 'two_content';
              return { ...slide, layout };
            }),
            session_id: sessionId || undefined,
            author: state.author?.trim() || undefined,
            company: state.company?.trim() || undefined,
          };
          
          const response = await pptAPI.createPresentation(data);
          set({ currentPresentation: response });
          await get().loadMyPresentations();
          showToast('Presentation created successfully!', 'success');
          return response;
        } catch (error: any) {
          const message = error.response?.data?.detail || error.message || 'Failed to create presentation';
          showToast(message, 'error');
          throw error;
        } finally {
          set({ isSaving: false });
        }
      },
      
      generateWithAI: async (sessionId = null) => {
        const state = get();
        
        if (!state.aiTopic.trim()) {
          showToast('Please enter a topic for AI generation', 'warning');
          throw new Error('Topic is required');
        }
        
        set({ isGenerating: true });
        
        try {
          const data = {
            topic: state.aiTopic.trim(),
            slide_count: state.aiSlideCount,
            template: state.template,
            color_scheme: state.colorScheme,
            audience: state.aiAudience,
            key_points: state.aiKeyPoints.length > 0 ? state.aiKeyPoints : undefined,
            session_id: sessionId || undefined,
            model: state.selectedModel,
            include_images: state.aiIncludeImages,
          };
          
          const response = await pptAPI.generateWithAI(data);
          
          if (response.slides) {
            const slidesWithIds = response.slides.map((slide: any, index: number) => ({
              ...slide,
              id: crypto.randomUUID(),
              order: index,
            }));
            set({ 
              slides: slidesWithIds,
              title: response.title || state.aiTopic,
              subtitle: response.subtitle || '',
              activeSlideId: slidesWithIds[0]?.id || null,
            });
          }
          
          set({ currentPresentation: response });
          await get().loadMyPresentations();
          showToast('AI presentation generated successfully!', 'success');
          return response;
        } catch (error: any) {
          const message = error.response?.data?.detail || error.message || 'Failed to generate presentation';
          showToast(message, 'error');
          throw error;
        } finally {
          set({ isGenerating: false });
        }
      },
      
      downloadPresentation: async (pptId, filename) => {
        try {
          await pptAPI.downloadPresentation(pptId, filename);
          showToast('Download started!', 'success');
        } catch (error) {
          showToast('Failed to download presentation', 'error');
        }
      },
      
      deletePresentation: async (pptId) => {
        try {
          await pptAPI.deletePresentation(pptId);
          set((state) => ({
            myPresentations: state.myPresentations.filter((p) => p.id !== pptId),
          }));
          showToast('Presentation deleted', 'success');
        } catch (error) {
          showToast('Failed to delete presentation', 'error');
        }
      },
      
      clonePresentation: async (pptId) => {
        try {
          const response = await pptAPI.clonePresentation(pptId);
          await get().loadMyPresentations();
          showToast('Presentation cloned successfully!', 'success');
          return response;
        } catch (error) {
          showToast('Failed to clone presentation', 'error');
        }
      },
      
      // Reset
      resetPresentation: () => {
        const defaultSlide = createDefaultSlide(0);
        set({
          title: '',
          subtitle: '',
          slides: [defaultSlide],
          activeSlideId: defaultSlide.id,
          currentPresentation: null,
          aiTopic: '',
          aiKeyPoints: [],
        });
      },
      
      // Preview
      togglePreview: () => set((state) => ({ showPreview: !state.showPreview })),
      setShowPreview: (showPreview) => set({ showPreview }),
    }),
    {
      name: 'nexus-ppt-maker-storage',
      partialize: (state) => ({
        template: state.template,
        colorScheme: state.colorScheme,
        author: state.author,
        company: state.company,
        selectedModel: state.selectedModel,
      }),
    }
  )
);

export default usePPTMakerStore;
