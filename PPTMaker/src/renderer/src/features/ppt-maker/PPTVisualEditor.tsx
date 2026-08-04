/**
 * 🎨 PPT Visual Editor - Main Canvas Component for Visual PowerPoint Creation
 * Production Grade Presentation Builder
 */

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette,
  Layout,
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Download,
  Save,
  Grid,
  History,
  RefreshCw,
  Loader2,
  Presentation,
  Settings,
  Sparkles,
  MessageSquare,
  Send,
  Zap
} from 'lucide-react';
import { usePPTMakerStore } from '../../stores/pptMakerStore';
import { useAIStore } from '../../stores/aiStore';
import { useEditorStore } from '../../stores/editorStore';
import PPTSlideEditor from './PPTSlideEditor';
import PPTTemplates from './PPTTemplates';
import { showToast } from '../../utils/toast';
import './ppt-maker.css';

interface TabButtonProps {
  icon: React.ComponentType<any>
  label: string
  isActive: boolean
  onClick: () => void
  isDark: boolean
}

const TabButton: React.FC<TabButtonProps> = ({ icon: Icon, label, isActive, onClick, isDark }) => (
  <motion.button
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
      isActive
        ? isDark
          ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
          : 'bg-blue-50 text-blue-600 border border-blue-200'
        : isDark
        ? 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`}
  >
    <Icon className="w-4 h-4" />
    <span>{label}</span>
  </motion.button>
);

interface SlideThumbnailProps {
  slide: any
  index: number
  isActive: boolean
  isDark: boolean
  onClick: () => void
  onDelete: () => void
  onDuplicate: () => void
  onMove: (direction: 'up' | 'down') => void
}

const SlideThumbnail: React.FC<SlideThumbnailProps> = ({ slide, index, isActive, isDark, onClick, onDelete, onDuplicate, onMove }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className={`group relative p-3 rounded-xl border-2 cursor-pointer transition-all ${
      isActive
        ? isDark
          ? 'border-blue-500 bg-blue-500/10'
          : 'border-blue-500 bg-blue-50'
        : isDark
        ? 'border-white/10 bg-white/5 hover:border-white/20'
        : 'border-gray-200 bg-white hover:border-gray-300'
    }`}
    onClick={onClick}
  >
    {/* Slide Number */}
    <div className={`absolute -top-2 -left-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
      isActive
        ? 'bg-blue-500 text-white'
        : isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-600'
    }`}>
      {index + 1}
    </div>
    
    {/* Mini Preview */}
    <div className={`aspect-video rounded-lg mb-2 flex flex-col p-2 ${
      isDark ? 'bg-gray-800' : 'bg-gray-100'
    }`}>
      <div className={`text-[8px] font-bold truncate mb-1 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
        {slide.title || 'Untitled'}
      </div>
      <div className={`text-[6px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
        {slide.layout?.replace('_', ' ')}
      </div>
    </div>
    
    {/* Actions */}
    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1">
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => { e.stopPropagation(); onMove('up'); }}
        className={`p-1 rounded ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-white hover:bg-gray-100'} shadow-lg`}
        disabled={index === 0}
      >
        <ChevronUp className="w-3 h-3" />
      </motion.button>
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
        className={`p-1 rounded ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-white hover:bg-gray-100'} shadow-lg`}
      >
        <Copy className="w-3 h-3" />
      </motion.button>
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className={`p-1 rounded ${isDark ? 'bg-red-500/20 hover:bg-red-500/30 text-red-400' : 'bg-red-50 hover:bg-red-100 text-red-500'} shadow-lg`}
      >
        <Trash2 className="w-3 h-3" />
      </motion.button>
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => { e.stopPropagation(); onMove('down'); }}
        className={`p-1 rounded ${isDark ? 'bg-gray-700 hover:bg-gray-600' : 'bg-white hover:bg-gray-100'} shadow-lg`}
      >
        <ChevronDown className="w-3 h-3" />
      </motion.button>
    </div>
  </motion.div>
);

interface PPTVisualEditorProps {
  isDark?: boolean
  sessionId?: string | null
}

export const PPTVisualEditor: React.FC<PPTVisualEditorProps> = ({ isDark = true, sessionId = null }) => {
  const [activeTab, setActiveTab] = useState('slides');
  const [showTemplates, setShowTemplates] = useState(false);
  
  const [agentMode, setAgentMode] = useState<'serverless' | 'backend'>(() => {
    const mode = localStorage.getItem('PPT_AGENT_MODE') || localStorage.getItem('WORD_AGENT_MODE')
    return (mode as 'serverless' | 'backend') || 'serverless'
  });

  const toggleAgentMode = () => {
    const nextMode = agentMode === 'serverless' ? 'backend' : 'serverless';
    localStorage.setItem('PPT_AGENT_MODE', nextMode);
    localStorage.setItem('WORD_AGENT_MODE', nextMode);
    setAgentMode(nextMode);
    showToast(`Switched PPT Maker to ${nextMode === 'serverless' ? 'Serverless (Local Engine)' : 'FastAPI Backend'} mode`, 'info');
  };

  const {
    title,
    subtitle,
    template,
    colorScheme,
    slides,
    author,
    company,
    
    // State
    activeSlideId,
    isSaving,
    isGenerating,
    currentPresentation,
    templates,
    colorSchemes,
    slideLayouts,
    myPresentations,
    
    // Actions
    setTitle,
    setSubtitle,
    setAuthor,
    setCompany,
    addSlide,
    removeSlide,
    duplicateSlide,
    moveSlide,
    updateSlide,
    setActiveSlide,
    createPresentation,
    downloadPresentation,
    resetPresentation,
    loadTemplates,
    loadColorSchemes,
    loadSlideLayouts,
    loadMyPresentations,
    loadPresentation,
    deletePresentation,
  } = usePPTMakerStore();
  
  const { activeTabPath } = useEditorStore();
  
  const getPptIdFromPath = (path: string | null): string | null => {
    if (!path) return null;
    if (path.startsWith('ppt-maker-')) {
      return path.replace('ppt-maker-', '');
    }
    if (path.endsWith('.pptjson') || path.endsWith('.pptx') || path.endsWith('.ppt') || path.includes('.awms/ppt') || path.includes('.awms\\ppt') || path.includes('ppt_maker')) {
      const filename = path.split(/[/\\]/).pop() || '';
      return filename.replace(/\.(pptjson|pptx|ppt|json)$/, '');
    }
    return null;
  };
  
  const pptId = getPptIdFromPath(activeTabPath);
  
  useEffect(() => {
    if (pptId && currentPresentation?.id !== pptId) {
      loadPresentation(pptId);
    }
  }, [pptId, currentPresentation?.id, loadPresentation]);
  
  useEffect(() => {
    loadTemplates();
    loadColorSchemes();
    loadSlideLayouts();
    loadMyPresentations();
  }, [loadTemplates, loadColorSchemes, loadSlideLayouts, loadMyPresentations]);
  
  useEffect(() => {
    if (!activeSlideId && slides.length > 0) {
      setActiveSlide(slides[0].id);
    }
  }, [slides, activeSlideId, setActiveSlide]);
  
  const activeSlide = slides.find((s) => s.id === activeSlideId);
  
  const handleCreate = async () => {
    if (localStorage.getItem('WORD_AGENT_MODE') === 'serverless') {
      const { useFileStore } = await import('../../stores/fileStore');
      const wsPath = useFileStore.getState().workspacePath;
      if (!wsPath) {
        showToast('Please open a workspace first to save presentations', 'warning');
        return;
      }
    }

    try {
      const result = await createPresentation(sessionId);
      if (localStorage.getItem('WORD_AGENT_MODE') === 'serverless' && result) {
        try {
          const { savePresentationToWorkspace } = await import('../../services/serverlessPptxEngine');
          await savePresentationToWorkspace({
            ...result,
            slides: slides,
            subtitle: subtitle,
          });
        } catch { /* workspace save optional */ }
      }
    } catch (error) {
      // Error handled in store
    }
  };
  
  const handleDownload = async () => {
    const filename = `${title || currentPresentation?.title || 'presentation'}.pptx`;
    
    if (localStorage.getItem('WORD_AGENT_MODE') === 'serverless') {
      try {
        const { generatePptxBlob, downloadPptxBlob } = await import('../../services/serverlessPptxEngine');
        const blob = await generatePptxBlob({
          title: title || 'Presentation',
          subtitle: subtitle || '',
          template: template || 'business',
          colorScheme: colorScheme || 'corporate',
          slides: slides,
          author: author,
          company: company,
        });
        await downloadPptxBlob(blob, filename);
        showToast('PPTX downloaded!', 'success');
      } catch (e: any) {
        showToast(`Download failed: ${e.message}`, 'error');
      }
      return;
    }

    if (currentPresentation) {
      downloadPresentation(currentPresentation.id, filename);
    } else {
      showToast('No presentation to download. Save first.', 'warning');
    }
  };
  
  const [slideAiQuery, setSlideAiQuery] = useState('');

  const handleSlideAiQuery = async () => {
    if (!slideAiQuery.trim() || !activeSlide) return;
    
    try {
      showToast('AI refining slide...', 'info');
      const state = usePPTMakerStore.getState();
      const data = {
        presentation_id: currentPresentation?.id,
        query: `Modify slide "${activeSlide.title || 'selected slide'}": ${slideAiQuery.trim()}`,
        active_slide_id: activeSlide.id,
        slides: slides,
        title: title,
        subtitle: subtitle,
        template: template,
        color_scheme: colorScheme,
        session_id: sessionId || undefined,
        model: state.selectedModel,
        provider: useAIStore.getState().availableModels?.find((m: any) => m.id === state.selectedModel)?.provider,
        include_images: state.aiIncludeImages,
      };

      const { pptAPI } = await import('../../services/pptService');
      const response = await pptAPI.refineWithAIStream(data);
      if (!response.ok) throw new Error('Refine request failed');

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      if (reader) {
        const { parseSSEData } = await import('../../utils/streamingParser');
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let eventEndIndex: number;
          while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
            const eventBlock = buffer.slice(0, eventEndIndex);
            buffer = buffer.slice(eventEndIndex + 2);
            const lines = eventBlock.split('\n');
            for (const line of lines) {
              const event = parseSSEData(line);
              if (event?.type === 'done' && event.presentation) {
                const ppt = event.presentation;
                usePPTMakerStore.setState({
                  title: ppt.title,
                  subtitle: ppt.subtitle || '',
                  slides: ppt.slides?.map((s: any, idx: number) => ({
                    ...s,
                    id: s.id || crypto.randomUUID(),
                    order: idx
                  })) || [],
                  currentPresentation: ppt,
                });
                setSlideAiQuery('');
                showToast('Slide refined with AI!', 'success');
              }
            }
          }
        }
      }
    } catch (e: any) {
      showToast(e.message || 'Failed to refine slide', 'error');
    }
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset? All unsaved changes will be lost.')) {
      resetPresentation();
      showToast('Presentation reset', 'info');
    }
  };
  
  return (
    <div className={`ppt-maker-studio h-full flex flex-col ${isDark ? 'bg-[#0d1117]' : 'bg-gray-50'}`}>
      {/* Header */}
      <div className={`flex items-center justify-between px-6 py-4 border-b ${
        isDark ? 'border-[#30363d]' : 'border-gray-200'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl ${isDark ? 'bg-orange-500/20' : 'bg-orange-100'}`}>
            <Presentation className={`w-6 h-6 ${isDark ? 'text-orange-400' : 'text-orange-600'}`} />
          </div>
          <div>
            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
              PPT Creator Studio
            </h1>
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              Customize slide layout and design
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleAgentMode}
            title={agentMode === 'serverless' ? 'Mode: Serverless (100% Client-Side Local AI Engine)' : 'Mode: FastAPI Backend API Server'}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium text-xs border transition-colors ${
              agentMode === 'serverless'
                ? 'bg-green-500/10 text-green-400 border-green-500/30 hover:bg-green-500/20'
                : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30 hover:bg-indigo-500/20'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{agentMode === 'serverless' ? 'Serverless' : 'FastAPI Backend'}</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowTemplates(true)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              isDark
                ? 'bg-white/5 text-gray-300 hover:bg-white/10'
                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            <Layout className="w-4 h-4" />
            <span>Templates</span>
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleReset}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              isDark
                ? 'bg-white/5 text-gray-300 hover:bg-white/10'
                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reset</span>
          </motion.button>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCreate}
            disabled={isSaving}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              isDark
                ? 'bg-blue-500 text-white hover:bg-blue-600'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSaving ? 'Saving...' : 'Save'}</span>
          </motion.button>
          
          {currentPresentation && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleDownload}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
                isDark
                  ? 'bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30'
                  : 'bg-green-100 text-green-700 border border-green-200 hover:bg-green-200'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </motion.button>
          )}
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Slides Panel */}
        <div className={`w-72 shrink-0 border-r flex flex-col ${
          isDark ? 'border-[#30363d] bg-[#0d1117]' : 'border-gray-200 bg-white'
        }`}>
          {/* Tabs */}
          <div className="flex gap-1 p-3 border-b border-inherit overflow-x-auto whitespace-nowrap flex-nowrap" style={{scrollbarWidth: 'none', msOverflowStyle: 'none'}}>
            <TabButton
              icon={Grid}
              label="Slides"
              isActive={activeTab === 'slides'}
              onClick={() => setActiveTab('slides')}
              isDark={isDark}
            />
            <TabButton
              icon={History}
              label="History"
              isActive={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              isDark={isDark}
            />
            <TabButton
              icon={Settings}
              label="Settings"
              isActive={activeTab === 'settings'}
              onClick={() => setActiveTab('settings')}
              isDark={isDark}
            />
          </div>
          
          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-3">
            <AnimatePresence mode="wait">
              {activeTab === 'slides' ? (
                <motion.div
                  key="slides"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {/* Add Slide Button */}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => addSlide()}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed transition-colors ${
                      isDark
                        ? 'border-gray-700 text-gray-400 hover:border-blue-500/50 hover:text-blue-400'
                        : 'border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600'
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                    <span className="font-medium">Add Slide</span>
                  </motion.button>
                  
                  {/* Slides List */}
                  <div className="space-y-3">
                    <AnimatePresence>
                      {slides.map((slide, index) => (
                        <SlideThumbnail
                          key={slide.id}
                          slide={slide}
                          index={index}
                          isActive={slide.id === activeSlideId}
                          isDark={isDark}
                          onClick={() => setActiveSlide(slide.id)}
                          onDelete={() => removeSlide(slide.id)}
                          onDuplicate={() => duplicateSlide(slide.id)}
                          onMove={(direction) => moveSlide(slide.id, direction)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              ) : activeTab === 'settings' ? (
                <motion.div
                  key="settings"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-4"
                >
                  {/* Presentation Title */}
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      Presentation Title *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Enter title..."
                      className={`w-full px-3 py-2 rounded-lg border ${
                        isDark
                          ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                      } focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                    />
                  </div>
                  
                  {/* Subtitle */}
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Enter subtitle..."
                      className={`w-full px-3 py-2 rounded-lg border ${
                        isDark
                          ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                      } focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                    />
                  </div>
                  
                  {/* Author */}
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      Author
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Your name..."
                      className={`w-full px-3 py-2 rounded-lg border ${
                        isDark
                          ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                      } focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                    />
                  </div>
                  
                  {/* Company */}
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                      Company
                    </label>
                    <input
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Company name..."
                      className={`w-full px-3 py-2 rounded-lg border ${
                        isDark
                          ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                      } focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                    />
                  </div>
                  
                  {/* Template Info */}
                  <div className={`p-3 rounded-lg ${isDark ? 'bg-white/5' : 'bg-gray-50'}`}>
                    <p className={`text-xs font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                      Current Template
                    </p>
                    <div className="flex items-center gap-2">
                      <Layout className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                      <span className={`text-sm capitalize ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {template}
                      </span>
                    </div>
                  </div>
                  
                  {/* Color Scheme Info */}
                  <div className={`p-3 rounded-lg ${isDark ? 'bg-white/5' : 'bg-gray-50'}`}>
                    <p className={`text-xs font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                      Color Scheme
                    </p>
                    <div className="flex items-center gap-2">
                      <Palette className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                      <span className={`text-sm capitalize ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                        {colorScheme}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="history"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {myPresentations.length === 0 ? (
                    <div className="text-center p-4">
                      <History className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No presentations yet</p>
                    </div>
                  ) : (
                    myPresentations.map((ppt) => (
                      <div 
                        key={ppt.id} 
                        onClick={() => {
                          loadPresentation(ppt.id);
                          setActiveTab('slides');
                        }}
                        className={`p-3 rounded-xl border cursor-pointer hover:border-purple-500 transition-colors ${
                          isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
                        } flex flex-col gap-2`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="min-w-0 pr-2">
                            <h4 className={`text-sm font-medium truncate ${isDark ? 'text-gray-200' : 'text-gray-900'}`}>{ppt.title || 'Untitled'}</h4>
                            <p className={`text-xs truncate mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                              {new Date(ppt.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>
                            {ppt.slide_count} slides
                          </span>
                        </div>
                        <div className="flex gap-2 mt-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadPresentation(ppt.id, ppt.filename);
                            }}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              isDark ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30' : 'bg-green-50 text-green-600 hover:bg-green-100'
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </button>
                          <button
                            onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm('Delete this presentation?')) {
                                    deletePresentation(ppt.id);
                                }
                            }}
                            className={`px-2 py-1.5 rounded-lg transition-colors ${
                              isDark ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' : 'bg-red-50 text-red-500 hover:bg-red-100'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        
        {/* Main Editor Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeSlide ? (
            <>
              {/* Quick AI Slide Query Bar */}
              <div className={`px-4 py-2.5 border-b flex items-center gap-3 ${
                isDark ? 'bg-[#161b22] border-[#30363d]' : 'bg-white border-gray-200'
              }`}>
                <Sparkles className="w-4 h-4 text-purple-400 shrink-0 animate-pulse" />
                <input
                  type="text"
                  placeholder={`Ask AI to refine Slide ${slides.findIndex(s => s.id === activeSlide.id) + 1} (e.g. 'Add 3 bullet points about architecture')...`}
                  value={slideAiQuery}
                  onChange={(e) => setSlideAiQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && slideAiQuery.trim()) {
                      handleSlideAiQuery();
                    }
                  }}
                  disabled={isGenerating}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-xs border ${
                    isDark
                      ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-purple-500'
                      : 'bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-400 focus:border-purple-500'
                  } focus:outline-none`}
                />
                <button
                  onClick={handleSlideAiQuery}
                  disabled={isGenerating || !slideAiQuery.trim()}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    isDark
                      ? 'bg-purple-600 text-white hover:bg-purple-700'
                      : 'bg-purple-600 text-white hover:bg-purple-700'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Refine Slide</span>
                </button>
              </div>
              <PPTSlideEditor
                slide={activeSlide}
                isDark={isDark}
                slideLayouts={slideLayouts}
                onUpdate={(updates) => updateSlide(activeSlide.id, updates)}
              />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Presentation className={`w-16 h-16 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                <p className={`text-lg font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  Select a slide to edit
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Templates Modal */}
      <AnimatePresence>
        {showTemplates && (
          <PPTTemplates
            isDark={isDark}
            templates={templates}
            colorSchemes={colorSchemes}
            onClose={() => setShowTemplates(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default PPTVisualEditor;
