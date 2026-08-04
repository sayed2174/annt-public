import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Cpu, Zap, Shield, Sparkles, Check, Server, Cloud, Brain } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';
import type { AIModel } from './useResumeStore';

interface ModelSelectorProps {
  models: AIModel[];
  selectedModel: string;
  onSelect: (modelId: string) => void;
  label?: string;
  type?: 'primary' | 'fallback';
  disabled?: boolean;
}

// Provider icon mapping
const providerIcons: Record<string, React.ReactNode> = {
  Google: <Sparkles className="w-4 h-4" />,
  OpenAI: <Brain className="w-4 h-4" />,
  Anthropic: <Shield className="w-4 h-4" />,
  Mistral: <Zap className="w-4 h-4" />,
  Groq: <Cpu className="w-4 h-4" />,
  Ollama: <Server className="w-4 h-4" />,
  default: <Cloud className="w-4 h-4" />,
};

// Provider color mapping for IDE theme integration
const providerColors: Record<string, { bg: string; border: string; text: string; glow: string }> = {
  Google: {
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    text: 'text-blue-400',
    glow: 'shadow-blue-500/20',
  },
  OpenAI: {
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    text: 'text-emerald-400',
    glow: 'shadow-emerald-500/20',
  },
  Anthropic: {
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/30',
    text: 'text-orange-400',
    glow: 'shadow-orange-500/20',
  },
  Mistral: {
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/30',
    text: 'text-purple-400',
    glow: 'shadow-purple-500/20',
  },
  Groq: {
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30',
    text: 'text-cyan-400',
    glow: 'shadow-cyan-500/20',
  },
  Ollama: {
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
    glow: 'shadow-amber-500/20',
  },
  default: {
    bg: 'bg-slate-500/10',
    border: 'border-slate-500/30',
    text: 'text-slate-400',
    glow: 'shadow-slate-500/20',
  },
};

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  models,
  selectedModel,
  onSelect,
  label = 'Select Model',
  type = 'primary',
  disabled = false,
}) => {
  const { isDark } = useSettingsStore(); const accentColor = "var(--accent)";
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isServerless, setIsServerless] = useState<boolean>(() => {
    return localStorage.getItem('RESUME_AGENT_MODE') !== 'backend';
  });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedModelData = models.find((m) => m.id === selectedModel);

  const toggleServerless = () => {
    const next = !isServerless;
    setIsServerless(next);
    localStorage.setItem('RESUME_AGENT_MODE', next ? 'serverless' : 'backend');
  };

  // Group models by provider
  const groupedModels = models.reduce((acc, model) => {
    const provider = model.provider || 'Other';
    if (!acc[provider]) acc[provider] = [];
    acc[provider].push(model);
    return acc;
  }, {} as Record<string, AIModel[]>);

  // Filter models based on search
  const filteredProviders = Object.entries(groupedModels).filter(([provider, providerModels]) => {
    const matchesSearch = provider.toLowerCase().includes(searchQuery.toLowerCase()) ||
      providerModels.some(m => 
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.id.toLowerCase().includes(searchQuery.toLowerCase())
      );
    return matchesSearch;
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getProviderStyle = (provider: string) => {
    return providerColors[provider] || providerColors.default;
  };

  const getProviderIcon = (provider: string) => {
    return providerIcons[provider] || providerIcons.default;
  };

  return (
    <div ref={dropdownRef} className="relative">
      {label && (
        <div className="flex items-center justify-between mb-2">
          <label className={cn(
            "text-xs font-semibold uppercase tracking-wider",
            isDark ? "text-slate-400" : "text-slate-600"
          )}>
            {label}
          </label>
          <button
            type="button"
            onClick={toggleServerless}
            className={cn(
              "px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border transition-all flex items-center gap-1",
              isServerless
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : "bg-slate-500/15 border-slate-500/40 text-slate-400"
            )}
            title="Toggle Serverless Client-Side Agent execution"
          >
            <Zap className="w-2.5 h-2.5" />
            {isServerless ? 'Serverless Mode' : 'Backend Mode'}
          </button>
        </div>
      )}
      
      {/* Selected Model Button */}
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "w-full px-4 py-3 rounded-xl border-2 transition-all duration-200 flex items-center gap-3",
          "hover:scale-[1.02] active:scale-[0.98]",
          isDark 
            ? "bg-slate-800/80 border-slate-700 hover:border-slate-600 text-white"
            : "bg-white border-slate-200 hover:border-slate-300 text-slate-900",
          disabled && "opacity-50 cursor-not-allowed hover:scale-100",
          isOpen && "ring-2 ring-offset-2",
          isOpen && isDark && "ring-blue-500/50 ring-offset-slate-900",
          isOpen && !isDark && "ring-blue-500/50 ring-offset-white"
        )}
        style={{
          boxShadow: isOpen ? `0 0 20px ${accentColor}20` : undefined,
          borderColor: isOpen ? accentColor : undefined,
        }}
      >
        {selectedModelData ? (
          <>
            <div className={cn(
              "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
              getProviderStyle(selectedModelData.provider).bg,
              getProviderStyle(selectedModelData.provider).text
            )}>
              {getProviderIcon(selectedModelData.provider)}
            </div>
            <div className="flex-1 text-left">
              <div className="font-semibold text-sm">{selectedModelData.name}</div>
              <div className={cn(
                "text-xs",
                isDark ? "text-slate-400" : "text-slate-500"
              )}>
                {selectedModelData.provider} • {selectedModelData.max_tokens?.toLocaleString()} tokens
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 text-left text-slate-400">
            Select a model...
          </div>
        )}
        <ChevronDown className={cn(
          "w-5 h-5 transition-transform duration-300",
          isOpen && "rotate-180",
          isDark ? "text-slate-400" : "text-slate-500"
        )} />
      </button>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className={cn(
              "absolute z-50 w-full mt-2 rounded-xl overflow-hidden shadow-2xl",
              "border backdrop-blur-xl",
              isDark 
                ? "bg-slate-900/95 border-slate-700/50"
                : "bg-white/95 border-slate-200/50"
            )}
            style={{
              boxShadow: isDark 
                ? `0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px ${accentColor}20`
                : `0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px ${accentColor}20`,
            }}
          >
            {/* Search Input */}
            <div className={cn(
              "p-3 border-b",
              isDark ? "border-slate-700/50" : "border-slate-200/50"
            )}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search models..."
                className={cn(
                  "w-full px-3 py-2 rounded-lg text-sm transition-all",
                  "focus:outline-none focus:ring-2",
                  isDark 
                    ? "bg-slate-800 text-white placeholder-slate-500 focus:ring-blue-500/30"
                    : "bg-slate-100 text-slate-900 placeholder-slate-400 focus:ring-blue-500/30"
                )}
              />
            </div>

            {/* Model Groups */}
            <div className="max-h-[320px] overflow-y-auto">
              {filteredProviders.length === 0 ? (
                <div className={cn(
                  "p-4 text-center text-sm",
                  isDark ? "text-slate-400" : "text-slate-500"
                )}>
                  No models found
                </div>
              ) : (
                filteredProviders.map(([provider, providerModels]) => (
                  <div key={provider}>
                    {/* Provider Header */}
                    <div className={cn(
                      "px-3 py-2 text-xs font-bold uppercase tracking-wider flex items-center gap-2",
                      isDark ? "bg-slate-800/50 text-slate-400" : "bg-slate-100/50 text-slate-600"
                    )}>
                      <span className={getProviderStyle(provider).text}>
                        {getProviderIcon(provider)}
                      </span>
                      {provider}
                    </div>
                    
                    {/* Provider Models */}
                    {providerModels.map((model) => (
                      <button
                        key={model.id}
                        onClick={() => {
                          onSelect(model.id);
                          setIsOpen(false);
                          setSearchQuery('');
                        }}
                        className={cn(
                          "w-full px-4 py-3 flex items-center gap-3 transition-all duration-150",
                          "hover:bg-slate-500/5",
                          selectedModel === model.id && getProviderStyle(provider).bg,
                          selectedModel === model.id && "border-l-2",
                          selectedModel === model.id && getProviderStyle(provider).border.replace('border-', 'border-l-')
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                          getProviderStyle(provider).bg,
                          getProviderStyle(provider).text
                        )}>
                          {selectedModel === model.id ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            getProviderIcon(provider)
                          )}
                        </div>
                        <div className="flex-1 text-left">
                          <div className={cn(
                            "font-medium text-sm",
                            isDark ? "text-slate-200" : "text-slate-800"
                          )}>
                            {model.name}
                          </div>
                          <div className={cn(
                            "text-xs",
                            isDark ? "text-slate-500" : "text-slate-500"
                          )}>
                            {model.max_tokens?.toLocaleString()} tokens
                            {model.is_default && (
                              <span className={cn(
                                "ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold",
                                isDark ? "bg-slate-700 text-slate-300" : "bg-slate-200 text-slate-600"
                              )}>
                                DEFAULT
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ModelSelector;
