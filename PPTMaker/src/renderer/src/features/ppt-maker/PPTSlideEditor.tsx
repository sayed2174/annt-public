/**
 * 🎨 PPT Slide Editor - Individual Slide Editing Component
 * Production Grade Slide Content Editor
 */

import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Type,
  AlignLeft,
  Layout,
  Plus,
  X,
  GripVertical,
  ChevronDown,
  Heading,
  Square,
  Minus,
  Quote,
  Columns
} from 'lucide-react';
import { EditorSlideContent } from '../../stores/pptMakerStore';
import { SlideTemplate } from '../../services/pptService';
import './ppt-maker.css';

interface LayoutOptionProps {
  layout: any
  isActive: boolean
  isDark: boolean
  onClick: () => void
}

const LayoutOption: React.FC<LayoutOptionProps> = ({ layout, isActive, isDark, onClick }) => {
  const layouts: Record<string, { name: string, icon: React.ComponentType<any>, desc: string }> = {
    title: { name: 'Title', icon: Type, desc: 'Title & Subtitle' },
    title_content: { name: 'Title & Content', icon: AlignLeft, desc: 'Standard layout' },
    two_content: { name: 'Two Content', icon: Columns, desc: 'Two columns' },
    comparison: { name: 'Comparison', icon: Columns, desc: 'Compare concepts' },
    quote: { name: 'Quote', icon: Quote, desc: 'Large central quote' },
    section_header: { name: 'Section', icon: Heading, desc: 'Section divider' },
    title_only: { name: 'Title Only', icon: Minus, desc: 'Just title' },
    blank: { name: 'Blank', icon: Square, desc: 'Empty slide' },
  };
  
  const info = layouts[layout.id] || { name: layout.name, icon: Layout, desc: layout.description };
  const Icon = info.icon;
  
  return (
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
        isActive
          ? isDark
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-blue-500 bg-blue-50'
          : isDark
          ? 'border-gray-700 bg-gray-800 hover:border-gray-600'
          : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      <Icon className={`w-6 h-6 ${isActive ? (isDark ? 'text-blue-400' : 'text-blue-600') : isDark ? 'text-gray-400' : 'text-gray-500'}`} />
      <span className={`text-xs font-medium text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
        {info.name}
      </span>
    </motion.button>
  );
};

interface BulletPointEditorProps {
  points?: string[]
  isDark: boolean
  onChange: (points: string[]) => void
}

const BulletPointEditor: React.FC<BulletPointEditorProps> = ({ points = [], isDark, onChange }) => {
  const [newPoint, setNewPoint] = useState('');
  
  const handleAdd = useCallback(() => {
    if (newPoint.trim()) {
      onChange([...points, newPoint.trim()]);
      setNewPoint('');
    }
  }, [newPoint, points, onChange]);
  
  const handleRemove = useCallback((index: number) => {
    const newPoints = [...points];
    newPoints.splice(index, 1);
    onChange(newPoints);
  }, [points, onChange]);
  
  const handleUpdate = useCallback((index: number, value: string) => {
    const newPoints = [...points];
    newPoints[index] = value;
    onChange(newPoints);
  }, [points, onChange]);
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };
  
  return (
    <div className="space-y-4">
      {/* Existing Points */}
      <AnimatePresence>
        {points.map((point, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            layout
            className={`flex items-start gap-4 group relative`}
          >
            <GripVertical className={`w-5 h-5 absolute -left-6 top-1 opacity-0 group-hover:opacity-100 ${isDark ? 'text-gray-500' : 'text-gray-400'} cursor-move transition-opacity`} />
            <span className={`text-2xl md:text-3xl leading-none pt-0.5 ${isDark ? 'text-blue-400' : 'text-blue-500'}`}>•</span>
            <input
              type="text"
              value={point}
              onChange={(e) => handleUpdate(index, e.target.value)}
              className={`flex-1 bg-transparent border-none focus:outline-none text-xl md:text-2xl ${
                isDark ? 'text-gray-200' : 'text-gray-800'
              }`}
            />
            <button
              onClick={() => handleRemove(index)}
              className={`opacity-0 group-hover:opacity-100 p-1.5 rounded transition-all ${
                isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-100 text-red-500'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      
      {/* Add New Point */}
      <div className={`flex items-center gap-4 group mt-2 opacity-50 hover:opacity-100 transition-opacity`}>
        <span className={`text-2xl md:text-3xl leading-none pt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>+</span>
        <input
          type="text"
          value={newPoint}
          onChange={(e) => setNewPoint(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add bullet point..."
          className={`flex-1 bg-transparent border-none focus:outline-none text-xl md:text-2xl ${
            isDark ? 'text-gray-300 placeholder-gray-500' : 'text-gray-600 placeholder-gray-400'
          }`}
        />
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={handleAdd}
          disabled={!newPoint.trim()}
          className={`p-1.5 rounded transition-colors ${
            isDark
              ? 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 disabled:opacity-0'
              : 'bg-blue-100 text-blue-600 hover:bg-blue-200 disabled:opacity-0'
          }`}
        >
          <Plus className="w-5 h-5" />
        </motion.button>
      </div>
    </div>
  );
};

interface PPTSlideEditorProps {
  slide: EditorSlideContent & { totalSlides?: number } | null
  isDark?: boolean
  slideLayouts?: SlideTemplate[]
  onUpdate: (updates: Partial<EditorSlideContent>) => void
}

const PPTSlideEditor: React.FC<PPTSlideEditorProps> = ({ slide, isDark = true, slideLayouts = [], onUpdate }) => {
  const [showLayoutPicker, setShowLayoutPicker] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'notes'>('content');
  
  // Default layouts if none provided
  const layouts = slideLayouts.length > 0 ? slideLayouts : [
    { id: 'title', name: 'Title Slide', description: 'Title and subtitle layout', layout: 'title' },
    { id: 'title_content', name: 'Title & Content', description: 'Title with content area', layout: 'title_content' },
    { id: 'two_content', name: 'Two Content', description: 'Two-column layout', layout: 'two_content' },
    { id: 'comparison', name: 'Comparison', description: 'Compare two concepts', layout: 'comparison' },
    { id: 'quote', name: 'Quote', description: 'Large central quote', layout: 'blank' },
    { id: 'section_header', name: 'Section Header', description: 'Section divider slide', layout: 'section_header' },
    { id: 'title_only', name: 'Title Only', description: 'Just a title', layout: 'title_only' },
    { id: 'blank', name: 'Blank', description: 'Empty slide', layout: 'blank' },
  ];
  
  const handleLayoutChange = useCallback((layoutId: string) => {
    onUpdate({ layout: layoutId });
    setShowLayoutPicker(false);
  }, [onUpdate]);
  
  const renderContentEditor = useCallback(() => {
    if (!slide) return null;
    
    const SlideCanvas: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <div className={`w-full max-w-[1200px] mx-auto aspect-video rounded-xl shadow-2xl relative overflow-auto flex flex-col p-8 md:p-14 transition-all duration-300 ${
        isDark ? 'bg-gradient-to-br from-gray-800 to-gray-900 border border-gray-700/50 shadow-black/50' : 'bg-white border border-gray-200 shadow-gray-200/50'
      }`}>
        {children}
      </div>
    );
    
    switch (slide.layout) {
      case 'title':
        return (
          <SlideCanvas>
            <div className="m-auto w-full max-w-4xl text-center space-y-6 flex flex-col justify-center items-center">
              <input
                type="text"
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Click to add title"
                className={`w-full text-center text-5xl md:text-7xl font-extrabold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-2xl py-4`}
              />
              <input
                type="text"
                value={slide.subtitle || ''}
                onChange={(e) => onUpdate({ subtitle: e.target.value })}
                placeholder="Click to add subtitle"
                className={`w-full text-center text-2xl md:text-4xl font-light bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-400' : 'text-gray-600'} rounded-xl py-2`}
              />
            </div>
          </SlideCanvas>
        );
        
      case 'quote':
        return (
          <SlideCanvas>
            <div className="m-auto w-full max-w-4xl text-center flex flex-col justify-center items-center h-full gap-4">
              <Quote className={`w-16 h-16 opacity-20 ${isDark ? 'text-white' : 'text-black'}`} />
              <textarea
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Enter quote here..."
                rows={3}
                className={`w-full text-center text-4xl md:text-6xl font-serif italic bg-transparent border-none resize-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-2xl p-4`}
              />
              <input
                type="text"
                value={slide.subtitle || ''}
                onChange={(e) => onUpdate({ subtitle: e.target.value })}
                placeholder="- Author Name"
                className={`w-full text-center text-2xl font-medium bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-blue-400' : 'text-blue-600'} rounded-xl py-2`}
              />
            </div>
          </SlideCanvas>
        );
        
      case 'section_header':
        return (
          <SlideCanvas>
             <div className="mt-auto mb-16 w-full max-w-4xl text-left space-y-4">
               <div className={`w-24 h-2 mb-8 ${isDark ? 'bg-blue-500' : 'bg-blue-600'} rounded-full`} />
               <input
                 type="text"
                 value={slide.title || ''}
                 onChange={(e) => onUpdate({ title: e.target.value })}
                 placeholder="Click to add section title"
                 className={`w-full text-left text-5xl md:text-6xl font-bold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-xl py-2`}
               />
               <input
                 type="text"
                 value={slide.subtitle || ''}
                 onChange={(e) => onUpdate({ subtitle: e.target.value })}
                 placeholder="Click to add section subtitle"
                 className={`w-full text-left text-2xl font-light bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-400' : 'text-gray-500'} rounded-lg py-2`}
               />
             </div>
          </SlideCanvas>
        );
        
      case 'comparison':
        return (
          <SlideCanvas>
            <div className="flex-none mb-6 text-center">
              <input
                type="text"
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Click to add comparison title"
                className={`w-full text-center text-4xl font-bold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-xl py-2`}
              />
            </div>
            <div className="flex-1 grid grid-cols-2 gap-8 h-full">
              <div className="flex flex-col h-full border-r border-gray-500/20 pr-6">
                <input
                  type="text"
                  value={slide.subtitle || ''}
                  onChange={(e) => onUpdate({ subtitle: e.target.value })}
                  placeholder="Heading 1"
                  className={`w-full mb-4 text-3xl font-semibold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-blue-400' : 'text-blue-600'} rounded-lg py-2`}
                />
                <textarea
                  value={slide.content || ''}
                  onChange={(e) => onUpdate({ content: e.target.value })}
                  placeholder="Click to add content..."
                  className={`flex-1 w-full text-2xl resize-none bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-300' : 'text-gray-700'} rounded-lg p-2`}
                />
              </div>
              <div className="flex flex-col h-full pl-6">
                <input
                  type="text"
                  value={slide.content_2 || ''}
                  onChange={(e) => onUpdate({ content_2: e.target.value })}
                  placeholder="Heading 2"
                  className={`w-full mb-4 text-3xl font-semibold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-green-400' : 'text-green-600'} rounded-lg py-2`}
                />
                <textarea
                  value={slide.notes || ''}
                  onChange={(e) => onUpdate({ notes: e.target.value })}
                  placeholder="Click to add content..."
                  className={`flex-1 w-full text-2xl resize-none bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-300' : 'text-gray-700'} rounded-lg p-2`}
                />
              </div>
            </div>
          </SlideCanvas>
        );
        
      case 'two_content':
        return (
          <SlideCanvas>
            <div className="flex-none mb-6">
              <input
                type="text"
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Click to add slide title"
                className={`w-full text-left text-4xl font-bold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-xl py-2`}
              />
            </div>
            <div className="flex-1 grid grid-cols-2 gap-8 h-full">
              <textarea
                value={slide.content || ''}
                onChange={(e) => onUpdate({ content: e.target.value })}
                placeholder="Left content block..."
                className={`w-full h-full text-2xl resize-none bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-300' : 'text-gray-700'} rounded-lg p-2`}
              />
              <textarea
                value={slide.content_2 || ''}
                onChange={(e) => onUpdate({ content_2: e.target.value })}
                placeholder="Right content block..."
                className={`w-full h-full text-2xl resize-none bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-300' : 'text-gray-700'} rounded-lg p-2`}
              />
            </div>
          </SlideCanvas>
        );
        
      case 'title_only':
        return (
          <SlideCanvas>
            <div className="mt-8 mx-auto w-full text-center">
              <input
                type="text"
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Click to add title"
                className={`w-full text-center text-5xl md:text-6xl font-bold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-xl py-4`}
              />
            </div>
          </SlideCanvas>
        );
        
      case 'blank':
        return (
          <SlideCanvas>
            <div className={`flex-1 flex flex-col items-center justify-center opacity-30 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              <Square className="w-24 h-24 mb-6" />
              <p className="text-2xl font-medium">Blank Canvas</p>
            </div>
          </SlideCanvas>
        );
        
      case 'title_content':
      default:
        return (
          <SlideCanvas>
            <div className="flex-none mb-6">
              <input
                type="text"
                value={slide.title || ''}
                onChange={(e) => onUpdate({ title: e.target.value })}
                placeholder="Click to add slide title"
                className={`w-full text-4xl font-bold bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-white' : 'text-gray-900'} rounded-xl py-2`}
              />
            </div>
            
            <div className="flex-1 flex flex-col h-full overflow-hidden">
              <textarea
                value={slide.content || ''}
                onChange={(e) => onUpdate({ content: e.target.value })}
                placeholder="Click to add paragraph content..."
                className={`flex-none w-full text-2xl resize-none bg-transparent border-none placeholder-gray-500/30 focus:outline-none focus:ring-0 transition-colors hover:bg-white/5 ${isDark ? 'text-gray-300' : 'text-gray-700'} rounded-lg p-2`}
                style={{ minHeight: slide.content ? '120px' : '60px' }}
              />
              
              <div className="flex-1 mt-4">
                <BulletPointEditor
                  points={slide.bullet_points}
                  isDark={isDark}
                  onChange={(points) => onUpdate({ bullet_points: points })}
                />
              </div>
            </div>
          </SlideCanvas>
        );
    }
  }, [slide, isDark, onUpdate]);
  
  if (!slide) {
    return (
      <div className={`flex-1 flex items-center justify-center ${isDark ? 'bg-[#0d1117]' : 'bg-gray-50'}`}>
        <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No slide selected</p>
      </div>
    );
  }
  
  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className={`relative z-30 flex items-center justify-between px-6 py-3 border-b ${
        isDark ? 'border-white/10' : 'border-gray-200'
      }`}>
        <div className="flex items-center gap-4">
          {/* Layout Selector */}
          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowLayoutPicker(!showLayoutPicker)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                isDark
                  ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Layout className="w-4 h-4" />
              <span className="capitalize">{slide.layout?.replace(/_/g, ' ') || 'Title & Content'}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showLayoutPicker ? 'rotate-180' : ''}`} />
            </motion.button>
            
            {/* Layout Dropdown */}
            <AnimatePresence>
              {showLayoutPicker && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className={`absolute top-full left-0 mt-2 p-3 rounded-xl shadow-2xl z-50 w-80 ${
                    isDark ? 'bg-gray-800 border border-gray-700' : 'bg-white border border-gray-200'
                  }`}
                >
                  <p className={`text-xs font-medium mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                    Choose Layout
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {layouts.map((layout) => (
                      <LayoutOption
                        key={layout.id}
                        layout={layout}
                        isActive={slide.layout === layout.id}
                        isDark={isDark}
                        onClick={() => handleLayoutChange(layout.id)}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {/* Tab Switcher */}
          <div className={`flex rounded-lg p-1 ${isDark ? 'bg-gray-800' : 'bg-gray-100'}`}>
            <button
              onClick={() => setActiveTab('content')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeTab === 'content'
                  ? isDark
                    ? 'bg-gray-700 text-white'
                    : 'bg-white text-gray-900 shadow-sm'
                  : isDark
                  ? 'text-gray-400 hover:text-gray-300'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Content
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeTab === 'notes'
                  ? isDark
                    ? 'bg-gray-700 text-white'
                    : 'bg-white text-gray-900 shadow-sm'
                  : isDark
                  ? 'text-gray-400 hover:text-gray-300'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Notes
            </button>
          </div>
        </div>
        
        {/* Slide Info */}
        <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
          Slide {(slide.order || 0) + 1} of {slide.totalSlides || '?'}
        </div>
      </div>
      
      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6">
        <AnimatePresence mode="wait">
          {activeTab === 'content' ? (
            <motion.div
              key="content"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-[1250px] mx-auto flex flex-col items-center justify-center min-h-[calc(100vh-240px)]"
            >
              {renderContentEditor()}
            </motion.div>
          ) : (
            <motion.div
              key="notes"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="max-w-3xl mx-auto"
            >
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                  Speaker Notes
                </label>
                <p className={`text-sm mb-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                  These notes are only visible to the presenter during the slideshow.
                </p>
                <textarea
                  value={slide.notes || ''}
                  onChange={(e) => onUpdate({ notes: e.target.value })}
                  placeholder="Add speaker notes..."
                  rows={10}
                  className={`w-full px-4 py-3 rounded-xl border resize-none ${
                    isDark
                      ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                      : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                  } focus:outline-none focus:ring-2 focus:ring-blue-500/20`}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default PPTSlideEditor;
