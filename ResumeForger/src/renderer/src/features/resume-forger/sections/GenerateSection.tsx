import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Brain, CheckCircle2, ChevronDown, ChevronUp, RefreshCw, AlertCircle, Play, Settings, Database, Loader2, Cpu } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { useSSE } from '../useSSE';
import { SmartCard } from '../SmartCard';
import { CompanyResearchPanel } from '../CompanyResearchPanel';
import { ResearchSourcesPanel } from '../ResearchSourcesPanel';
import { ModelSelector } from '../ModelSelector';
import rfApi from '../rfApi';
import { cn } from '../cn';
import { toast } from 'sonner';
import type { GeneratedResume } from '../types';

export const GenerateSection: React.FC = () => {
  const { 
    resumeData, jobDescription, setGeneratedResume, setJobDescription,
    primaryModel, setPrimaryModel, 
    fallbackModel, setFallbackModel,
    availableModels, fetchAvailableModels,
    isGenerating, startGeneration,
    researchSources, setActiveSection
  } = useResumeStore();
  const { isDark } = useSettingsStore(); const accentColor = "var(--accent)";
  
  const { startStream, stopStream, connectionState } = useSSE({
    onComplete: (data) => {
      if (data && data.optimized_content) {
        // Merge optimized content with full resume structure
        const optimizedResume: GeneratedResume = {
          ...data.optimized_content,
          metadata: {
            ats_score: data.ats_review?.score || data.ats_review?.overall_score || 0,
            keyword_integration_score: 0,
            star_method_compliance: 0,
            refinement_loops: data.refinement_loops || 0,
            action_verbs_used: data.action_verbs_used || [],
            generated_at: data.generated_at || new Date().toISOString()
          }
        };
        setGeneratedResume(optimizedResume);
        setActiveSection('preview');
        toast.success('Resume generated and optimized!');
      } else {
        console.error('Invalid response data:', data);
        toast.error('Received invalid response from server');
      }
    },
    onError: (error) => {
      console.error('Generation error:', error);
      toast.error(`Generation failed: ${error}`);
    }
  });
  const isStreaming = connectionState === 'connecting' || connectionState === 'connected';
  
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [focusAreas, setFocusAreas] = useState<string>('');
  const [toneMode, setToneMode] = useState<'professional' | 'energetic' | 'technical' | 'executive'>('professional');
  
  const hasMinData = resumeData.personal_info.full_name && resumeData.experience.length > 0;

  // Fetch available models on mount
  useEffect(() => {
    fetchAvailableModels();
  }, [fetchAvailableModels]);
  
  const handleGenerate = async () => {
    if (!hasMinData) {
      toast.error('Please fill in personal info and at least one experience entry.');
      return;
    }
    
    try {
      startGeneration();
      
      const requestData = {
        resume_data: resumeData,
        job_description: jobDescription,
        llm_config: { primary: primaryModel, fallback: fallbackModel, temperature: 0.7, tone: toneMode },
        research_config: { enable_company_research: !jobDescription.is_universal, enable_role_research: true },
        optimization_params: { target_ats_score: 90, max_refinement_loops: 2, focus_areas: focusAreas.split(',').map(s => s.trim()).filter(Boolean) }
      };

      const { job_id } = await rfApi.submitGeneration(requestData as any);
      startStream(job_id);
      // Wait for stream to naturally end and set generated resume via store
      // Assuming useSSE triggers store updates directly on end
    } catch (error) {
      console.error(error);
      const { setIsGenerating } = useResumeStore.getState();
      setIsGenerating(false);
      toast.error('Generation failed');
    }
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex justify-between items-center">
        <div>
          <h2 className={cn("text-2xl font-bold mb-2 flex items-center gap-2", isDark ? "text-white" : "text-slate-900")}>
            <Sparkles className="w-6 h-6" style={{ color: accentColor }} />
            AI Resume Generator
          </h2>
          <p className={isDark ? "text-slate-400" : "text-slate-600"}>Generate a tailored resume combining deep research and expert strategy</p>
        </div>
      </motion.div>

      <SmartCard id="gen-controls" index={0} className="border-t-4" style={{ borderTopColor: accentColor }}>
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1 space-y-6">
            <div className={cn("p-4 rounded-xl border space-y-4", isDark ? "bg-slate-900/50 border-white/5" : "bg-slate-50 border-slate-200")}>
              <div className="flex items-center justify-between">
                <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>Generation Settings</h3>
                <button onClick={() => setShowConfig(!showConfig)} className="text-xs hover:opacity-80 flex items-center gap-1 transition-opacity font-bold" style={{ color: accentColor }}>
                  <Settings className="w-3 h-3" /> Config
                </button>
              </div>
              
              {/* Universal Resume Toggle */}
              <div className="flex items-center gap-2 pt-1 pb-1">
                <input
                  type="checkbox"
                  id="is-universal-gen"
                  checked={jobDescription.is_universal || false}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setJobDescription({ 
                      is_universal: val,
                      company: val ? 'Universal (Broad Market Appeal)' : ''
                    });
                  }}
                  disabled={isGenerating || isStreaming}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                />
                <label htmlFor="is-universal-gen" className={cn("text-xs font-semibold select-none cursor-pointer", isDark ? "text-slate-350" : "text-slate-700")}>
                  Optimize as Universal Resume (Disable Company-Specific Targeting)
                </label>
              </div>
              
              <AnimatePresence>
                {showConfig && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className={cn("space-y-4 pt-4 border-t", isDark ? "border-white/10" : "border-slate-200")}>
                    {/* Model Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ModelSelector
                        models={availableModels}
                        selectedModel={primaryModel}
                        onSelect={setPrimaryModel}
                        label="Primary Model"
                        type="primary"
                        disabled={isGenerating || isStreaming}
                      />
                      <ModelSelector
                        models={availableModels}
                        selectedModel={fallbackModel}
                        onSelect={setFallbackModel}
                        label="Fallback Model"
                        type="fallback"
                        disabled={isGenerating || isStreaming}
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={cn("text-xs mb-1.5 block font-semibold uppercase tracking-wider", isDark ? "text-slate-400" : "text-slate-500")}>Tone Mode</label>
                        <select 
                          value={toneMode} 
                          onChange={(e) => setToneMode(e.target.value as any)} 
                          disabled={isGenerating || isStreaming}
                          className={cn(
                            "w-full px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all",
                            "focus:outline-none focus:ring-2 focus:ring-offset-1",
                            isDark 
                              ? "bg-slate-800 border-slate-700 text-white focus:border-blue-500 focus:ring-blue-500/20"
                              : "bg-white border-slate-200 text-slate-900 focus:border-blue-500 focus:ring-blue-500/20",
                            (isGenerating || isStreaming) && "opacity-50 cursor-not-allowed"
                          )}
                        >
                          <option value="professional">Professional & Balanced</option>
                          <option value="technical">Highly Technical</option>
                          <option value="energetic">Energetic & Action-Oriented</option>
                          <option value="executive">Executive & Strategic</option>
                        </select>
                      </div>
                      <div>
                        <label className={cn("text-xs mb-1.5 block font-semibold uppercase tracking-wider", isDark ? "text-slate-400" : "text-slate-500")}>Focus Areas</label>
                        <input 
                          type="text" 
                          value={focusAreas} 
                          onChange={(e) => setFocusAreas(e.target.value)} 
                          disabled={isGenerating || isStreaming}
                          placeholder="e.g., leadership, scale, cloud architecture" 
                          className={cn(
                            "w-full px-3 py-2.5 rounded-xl border-2 text-sm transition-all",
                            "focus:outline-none focus:ring-2 focus:ring-offset-1",
                            isDark 
                              ? "bg-slate-800 border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-blue-500/20"
                              : "bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-blue-500/20",
                            (isGenerating || isStreaming) && "opacity-50 cursor-not-allowed"
                          )} 
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            
            <motion.button 
              onClick={handleGenerate} 
              disabled={!hasMinData || isGenerating || isStreaming} 
              whileHover={!isGenerating && !isStreaming ? { scale: 1.02, y: -2 } : {}}
              whileTap={!isGenerating && !isStreaming ? { scale: 0.98 } : {}}
              className={cn(
                'w-full py-4 rounded-xl font-bold flex items-center justify-center gap-3 transition-all duration-300',
                isGenerating || isStreaming 
                  ? (isDark ? 'bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-slate-100 text-slate-400 cursor-not-allowed')
                  : cn(
                      'text-white shadow-xl hover:shadow-2xl',
                      isDark ? 'shadow-blue-500/30 hover:shadow-blue-500/50' : 'shadow-blue-500/20 hover:shadow-blue-500/40'
                    )
              )} 
              style={{ 
                background: !(isGenerating || isStreaming) 
                  ? `linear-gradient(135deg, ${accentColor}, ${accentColor}dd)` 
                  : undefined,
                boxShadow: !(isGenerating || isStreaming) 
                  ? `0 10px 40px -10px ${accentColor}60, 0 4px 12px -2px ${accentColor}30`
                  : undefined
              }}
            >
              {isGenerating || isStreaming ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
              {isGenerating || isStreaming ? 'Agents Iterating...' : 'Generate Optimized Resume'}
            </motion.button>
            
            {!hasMinData && (
              <motion.p 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-xs text-amber-500 text-center font-bold flex items-center justify-center gap-1"
              >
                <AlertCircle className="w-3 h-3" />
                Required data missing (Personal Info & Experience)
              </motion.p>
            )}
          </div>
          
          <div className={cn("flex-1 p-5 rounded-xl border backdrop-blur-sm transition-all duration-300", isDark ? "bg-slate-900/40 border-white/5 hover:border-white/10" : "bg-slate-50 border-slate-200 hover:border-slate-300")}>
            <h3 className={cn("font-bold mb-4 flex items-center gap-2", isDark ? "text-white" : "text-slate-900")}>
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", isDark ? "bg-blue-500/20" : "bg-blue-100")}>
                <Database className="w-4 h-4" style={{ color: accentColor }} />
              </div>
              Knowledge Base Status
            </h3>
            <ul className="space-y-3">
              {[
                { label: 'Personal Information', value: !!resumeData.personal_info.full_name },
                { label: 'Experience History', value: resumeData.experience.length > 0, count: resumeData.experience.length },
                { label: 'Skill Taxonomy', value: resumeData.skills.length > 0, count: resumeData.skills.reduce((acc, s) => acc + s.skills.length, 0) },
                { label: 'Target Job Description', value: !!jobDescription.title || !!jobDescription.text },
              ].map((item, idx) => (
                <motion.li 
                  key={idx} 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex items-center justify-between text-sm p-2 rounded-lg transition-colors hover:bg-slate-500/5"
                >
                  <span className={cn("font-medium", isDark ? "text-slate-300" : "text-slate-700")}>{item.label}</span>
                  <div className="flex items-center gap-2">
                    {item.count !== undefined && (
                      <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold", isDark ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700")}>
                        {item.count} items
                      </span>
                    )}
                    {item.value ? (
                      <div className={cn("w-6 h-6 rounded-full flex items-center justify-center", isDark ? "bg-green-500/20" : "bg-green-100")}>
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      </div>
                    ) : (
                      <div className={cn("w-6 h-6 rounded-full flex items-center justify-center", isDark ? "bg-slate-800" : "bg-slate-200")}>
                        <AlertCircle className={cn("w-4 h-4", isDark ? "text-slate-600" : "text-slate-400")} />
                      </div>
                    )}
                  </div>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </SmartCard>

      {jobDescription.company_name && (
        <CompanyResearchPanel companyName={jobDescription.company_name} roleTitle={jobDescription.title} isVisible={true} />
      )}
      {researchSources.length > 0 && <ResearchSourcesPanel sources={researchSources} companyName={jobDescription.company_name} />}
    </div>
  );
};

export default GenerateSection;
