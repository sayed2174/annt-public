/**
 * 🎨 PPT Templates - Template and Color Scheme Selection Modal
 * Production Grade Template Browser
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Check,
  Palette,
  Layout,
  Briefcase,
  GraduationCap,
  Lightbulb,
  Monitor,
  Minimize2,
  Rocket,
  FolderOpen,
  FileText,
  Search,
} from 'lucide-react';
import { usePPTMakerStore } from '../../stores/pptMakerStore';
import { TemplateInfo } from '../../services/pptService';
import './ppt-maker.css';

// Template icons mapping
const TEMPLATE_ICONS: Record<string, React.ComponentType<any>> = {
  business: Briefcase,
  academic: GraduationCap,
  creative: Lightbulb,
  tech: Monitor,
  minimal: Minimize2,
  pitch_deck: Rocket,
  portfolio: FolderOpen,
  report: FileText,
};

// Default color for scheme preview
const getSchemeColor = (schemeId: string): string => {
  const colors: Record<string, string> = {
    corporate: '#1E3A5F',
    creative: '#6B2D5C',
    minimal: '#212121',
    nature: '#2E7D32',
    sunset: '#E64A19',
    ocean: '#00695C',
    dark: '#1A237E',
    light: '#424242',
  };
  return colors[schemeId] || '#6366f1';
};

interface TemplateCardProps {
  template: TemplateInfo
  isSelected: boolean
  isDark: boolean
  onClick: () => void
}

const TemplateCard: React.FC<TemplateCardProps> = ({ template, isSelected, isDark, onClick }) => {
  const Icon = TEMPLATE_ICONS[template.id] || Layout;
  
  return (
    <motion.button
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`relative p-4 rounded-2xl border-2 text-left transition-all ${
        isSelected
          ? isDark
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-blue-500 bg-blue-50'
          : isDark
          ? 'border-gray-700 bg-gray-800 hover:border-gray-600'
          : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      {/* Selection Indicator */}
      {isSelected && (
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className={`absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center ${
            isDark ? 'bg-blue-500' : 'bg-blue-600'
          }`}
        >
          <Check className="w-4 h-4 text-white" />
        </motion.div>
      )}
      
      {/* Icon */}
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 ${
        isDark ? 'bg-gray-700' : 'bg-gray-100'
      }`}>
        <Icon className={`w-6 h-6 ${isDark ? 'text-gray-300' : 'text-gray-600'}`} />
      </div>
      
      {/* Info */}
      <h3 className={`font-semibold mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>
        {template.name}
      </h3>
      <p className={`text-sm line-clamp-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
        {template.description}
      </p>
      
      {/* Color Schemes Preview */}
      {template.color_schemes && template.color_schemes.length > 0 && (
        <div className="flex gap-1 mt-3">
          {template.color_schemes.slice(0, 4).map((scheme) => (
            <div
              key={scheme}
              className="w-4 h-4 rounded-full border border-white/20"
              style={{ backgroundColor: getSchemeColor(scheme) }}
              title={scheme}
            />
          ))}
          {template.color_schemes.length > 4 && (
            <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] ${
              isDark ? 'bg-gray-700 text-gray-400' : 'bg-gray-200 text-gray-500'
            }`}>
              +{template.color_schemes.length - 4}
            </div>
          )}
        </div>
      )}
    </motion.button>
  );
};

interface ColorSchemeCardProps {
  scheme: any
  isSelected: boolean
  isDark: boolean
  onClick: () => void
}

const ColorSchemeCard: React.FC<ColorSchemeCardProps> = ({ scheme, isSelected, isDark, onClick }) => (
  <motion.button
    whileHover={{ scale: 1.05 }}
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    className={`relative p-4 rounded-xl border-2 text-center transition-all ${
      isSelected
        ? isDark
          ? 'border-green-500 bg-green-500/10'
          : 'border-green-500 bg-green-50'
        : isDark
        ? 'border-gray-700 bg-gray-800 hover:border-gray-600'
        : 'border-gray-200 bg-white hover:border-gray-300'
    }`}
  >
    {/* Color Preview */}
    <div className="flex justify-center gap-1 mb-3">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        className="w-8 h-8 rounded-lg shadow-lg"
        style={{ backgroundColor: scheme.primary }}
      />
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.05 }}
        className="w-8 h-8 rounded-lg shadow-lg"
        style={{ backgroundColor: scheme.secondary }}
      />
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.1 }}
        className="w-8 h-8 rounded-lg shadow-lg"
        style={{ backgroundColor: scheme.accent }}
      />
    </div>
    
    {/* Name */}
    <span className={`text-sm font-medium capitalize ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
      {scheme.name}
    </span>
    
    {/* Selection Indicator */}
    {isSelected && (
      <motion.div 
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center ${
          isDark ? 'bg-green-500' : 'bg-green-600'
        }`}
      >
        <Check className="w-3 h-3 text-white" />
      </motion.div>
    )}
  </motion.button>
);

interface PPTTemplatesProps {
  isDark?: boolean
  templates?: TemplateInfo[]
  colorSchemes?: any[]
  onClose: () => void
}

const PPTTemplates: React.FC<PPTTemplatesProps> = ({ isDark = true, templates = [], colorSchemes = [], onClose }) => {
  const [activeTab, setActiveTab] = useState<'templates' | 'colors'>('templates');
  const [searchQuery, setSearchQuery] = useState('');
  
  const { 
    template: selectedTemplate, 
    colorScheme: selectedColorScheme, 
    setTemplate, 
    setColorScheme 
  } = usePPTMakerStore();
  
  // Filter templates based on search
  const filteredTemplates = useMemo(() => {
    if (!searchQuery.trim()) return templates;
    const query = searchQuery.toLowerCase();
    return templates.filter(t => 
      t.name.toLowerCase().includes(query) ||
      t.description?.toLowerCase().includes(query)
    );
  }, [templates, searchQuery]);
  
  const handleApply = () => {
    onClose();
  };
  
  // Default data if none provided
  const displayTemplates = filteredTemplates.length > 0 ? filteredTemplates : [
    { id: 'business', name: 'Business', description: 'Professional corporate style', color_schemes: ['corporate', 'minimal', 'dark'] },
    { id: 'academic', name: 'Academic', description: 'Educational and research focused', color_schemes: ['corporate', 'nature', 'light'] },
    { id: 'creative', name: 'Creative', description: 'Bold and artistic design', color_schemes: ['creative', 'sunset', 'ocean'] },
    { id: 'tech', name: 'Tech', description: 'Modern technology theme', color_schemes: ['dark', 'ocean', 'corporate'] },
    { id: 'minimal', name: 'Minimal', description: 'Clean and simple', color_schemes: ['minimal', 'light', 'corporate'] },
    { id: 'pitch_deck', name: 'Pitch Deck', description: 'Startup presentation style', color_schemes: ['sunset', 'creative', 'corporate'] },
    { id: 'portfolio', name: 'Portfolio', description: 'Showcase your work', color_schemes: ['creative', 'dark', 'minimal'] },
    { id: 'report', name: 'Report', description: 'Data-driven reporting', color_schemes: ['corporate', 'nature', 'light'] },
  ];
  
  const displayColorSchemes = colorSchemes.length > 0 ? colorSchemes : [
    { id: 'corporate', name: 'Corporate', primary: '#1E3A5F', secondary: '#4A90A4', accent: '#E8B339' },
    { id: 'creative', name: 'Creative', primary: '#6B2D5C', secondary: '#F18F01', accent: '#048A81' },
    { id: 'minimal', name: 'Minimal', primary: '#212121', secondary: '#757575', accent: '#BDBDBD' },
    { id: 'nature', name: 'Nature', primary: '#2E7D32', secondary: '#558B2F', accent: '#81C784' },
    { id: 'sunset', name: 'Sunset', primary: '#E64A19', secondary: '#F57C00', accent: '#FFB74D' },
    { id: 'ocean', name: 'Ocean', primary: '#00695C', secondary: '#00838F', accent: '#4DD0E1' },
    { id: 'dark', name: 'Dark', primary: '#1A237E', secondary: '#283593', accent: '#5C6BC0' },
    { id: 'light', name: 'Light', primary: '#424242', secondary: '#616161', accent: '#9E9E9E' },
  ];
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className={`relative w-full max-w-4xl max-h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col ${
          isDark ? 'bg-[#0d1117] border border-[#30363d]' : 'bg-white border border-gray-200'
        }`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${
          isDark ? 'border-[#30363d]' : 'border-gray-200'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${isDark ? 'bg-orange-500/20' : 'bg-orange-100'}`}>
              <Layout className={`w-5 h-5 ${isDark ? 'text-orange-400' : 'text-orange-600'}`} />
            </div>
            <div>
              <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                Templates & Themes
              </h2>
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                Choose a template and color scheme for your presentation
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className={`p-2 rounded-lg transition-colors ${
              isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
            }`}
          >
            <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
          </button>
        </div>
        
        {/* Tabs & Search */}
        <div className={`flex items-center justify-between px-6 py-3 border-b ${
          isDark ? 'border-[#30363d]' : 'border-gray-200'
        }`}>
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('templates')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'templates'
                  ? isDark
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'bg-blue-50 text-blue-600'
                  : isDark
                  ? 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Layout className="w-4 h-4" />
              <span>Templates</span>
            </button>
            <button
              onClick={() => setActiveTab('colors')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'colors'
                  ? isDark
                    ? 'bg-blue-500/20 text-blue-400'
                    : 'bg-blue-50 text-blue-600'
                  : isDark
                  ? 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Color Schemes</span>
            </button>
          </div>
          
          {/* Search */}
          {activeTab === 'templates' && (
            <div className="relative">
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${
                isDark ? 'text-gray-500' : 'text-gray-400'
              }`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className={`pl-9 pr-4 py-2 rounded-lg text-sm border ${
                  isDark
                    ? 'bg-gray-800 border-gray-700 text-white placeholder-gray-500 focus:border-blue-500'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-blue-500'
                } focus:outline-none`}
              />
            </div>
          )}
        </div>
        
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6" style={{ maxHeight: 'calc(85vh - 220px)' }}>
          <AnimatePresence mode="wait">
            {activeTab === 'templates' ? (
              <motion.div
                key="templates"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
              >
                {displayTemplates.map((template) => (
                  <TemplateCard
                    key={template.id}
                    template={template}
                    isSelected={selectedTemplate === template.id}
                    isDark={isDark}
                    onClick={() => setTemplate(template.id)}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="colors"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-4"
              >
                {displayColorSchemes.map((scheme) => (
                  <ColorSchemeCard
                    key={scheme.id}
                    scheme={scheme}
                    isSelected={selectedColorScheme === scheme.id}
                    isDark={isDark}
                    onClick={() => setColorScheme(scheme.id)}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Footer */}
        <div className={`flex items-center justify-between px-6 py-4 border-t ${
          isDark ? 'border-[#30363d] bg-[#161b22]' : 'border-gray-200 bg-gray-50'
        }`}>
          <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            Selected: <span className="font-medium capitalize">{selectedTemplate}</span> •{' '}
            <span className="font-medium capitalize">{selectedColorScheme}</span>
          </div>
          <div className="flex gap-3">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className={`px-4 py-2 rounded-lg font-medium ${
                isDark
                  ? 'text-gray-300 hover:bg-white/10'
                  : 'text-gray-700 hover:bg-gray-200'
              }`}
            >
              Cancel
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleApply}
              className={`px-6 py-2 rounded-lg font-medium ${
                isDark
                  ? 'bg-blue-500 text-white hover:bg-blue-600'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              Apply
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default PPTTemplates;
