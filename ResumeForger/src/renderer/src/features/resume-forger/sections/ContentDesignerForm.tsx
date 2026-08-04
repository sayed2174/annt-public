import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Brain, Loader2, Play, Settings, Shield } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { useSSE } from '../useSSE';
import { SmartCard } from '../SmartCard';
import { ModelSelector } from '../ModelSelector';
import rfApi from '../rfApi';
import { cn } from '../cn';
import { toast } from 'sonner';
import type { GeneratedResume } from '../types';

export const ContentDesignerForm: React.FC = () => {
  const { 
    resumeData, setGeneratedResume, setJobDescription,
    primaryModel, setPrimaryModel, 
    fallbackModel, setFallbackModel,
    availableModels, fetchAvailableModels,
    isGenerating, startGeneration,
    setActiveSection
  } = useResumeStore();
  const { isDark } = useSettingsStore();
  const accentColor = "var(--accent)";

  const [targetRole, setTargetRole] = useState('');
  const [targetCompany, setTargetCompany] = useState('');
  const [isUniversal, setIsUniversal] = useState(false);
  const [toneMode, setToneMode] = useState<'professional' | 'energetic' | 'technical' | 'executive'>('professional');
  const [focusSkills, setFocusSkills] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  const { startStream, connectionState } = useSSE({
    onComplete: (data) => {
      if (data && data.optimized_content) {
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
        toast.success('Resume rewritten and designed successfully!');
      } else {
        console.error('Invalid response data:', data);
        toast.error('Received invalid response from server');
      }
    },
    onError: (error) => {
      console.error('Generation error:', error);
      toast.error(`Design tailoring failed: ${error}`);
    }
  });

  const isStreaming = connectionState === 'connecting' || connectionState === 'connected';

  useEffect(() => {
    fetchAvailableModels();
  }, [fetchAvailableModels]);

  const handleDesignRewrite = async () => {
    if (!resumeData.personal_info.full_name) {
      toast.error('Please enter your full name in the Personal Info section first.');
      return;
    }
    if (!targetRole.trim()) {
      toast.error('Please specify a target role to design your content around.');
      return;
    }

    try {
      startGeneration();

      const mockJobDescription = {
        title: targetRole,
        company: isUniversal ? '' : (targetCompany || ''),
        description: `Tailor and rewrite my resume content to make it look exceptionally attractive for a role as a ${targetRole}. Focus heavily on highlighting the following key skills: ${focusSkills || 'core professional competencies'}. Write with a ${toneMode} tone.`,
        required_skills: focusSkills.split(',').map(s => s.trim()).filter(Boolean),
        preferred_skills: [],
        is_universal: isUniversal
      };

      // Set the job description in store
      setJobDescription(mockJobDescription);

      const requestData = {
        resume_data: resumeData,
        job_description: mockJobDescription,
        llm_config: { primary: primaryModel, fallback: fallbackModel, temperature: 0.7, tone: toneMode },
        research_config: { enable_company_research: !isUniversal, enable_role_research: true },
        optimization_params: { target_ats_score: 95, max_refinement_loops: 2, focus_areas: [targetRole] }
      };

      const { job_id } = await rfApi.submitGeneration(requestData as any);
      startStream(job_id);
      toast.info('Design and rewrite pipeline started...');
    } catch (error: any) {
      console.error(error);
      const { setIsGenerating } = useResumeStore.getState();
      setIsGenerating(false);
      toast.error(error?.message || 'Rewrite pipeline failed to start');
    }
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className="text-2xl font-bold mb-2 flex items-center gap-2 text-[var(--text-primary)]">
          <Sparkles className="w-6 h-6 text-[var(--accent)]" />
          Resume Content Designer
        </h2>
        <p className="text-[var(--text-secondary)]">Rewrite and tailors your resume bullets and experience in a highly professional and attractive format for your target role</p>
      </motion.div>

      <SmartCard id="designer-form" index={0}>
        <div className="space-y-6">
          {/* Universal Resume Toggle */}
          <div className="flex items-center gap-2 pb-2">
            <input
              type="checkbox"
              id="is-universal-designer"
              checked={isUniversal}
              onChange={(e) => {
                const val = e.target.checked;
                setIsUniversal(val);
                if (val) setTargetCompany('');
              }}
              disabled={isGenerating || isStreaming}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
            />
            <label htmlFor="is-universal-designer" className={cn("text-sm font-semibold select-none cursor-pointer", isDark ? "text-slate-350" : "text-slate-700")}>
              Generate a Universal High-Impact Resume (Maximize shortlisting for target role across all top employers)
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5 text-[var(--text-secondary)]">Target Role / Title *</label>
              <div className="relative">
                <Brain className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input 
                  type="text" 
                  value={targetRole} 
                  onChange={(e) => setTargetRole(e.target.value)} 
                  placeholder="e.g. Senior Frontend Engineer" 
                  className="w-full px-4 py-3 rounded-xl rf-input pl-12" 
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5 text-[var(--text-secondary)]">Target Company (Optional)</label>
              <div className="relative">
                <Shield className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input 
                  type="text" 
                  value={isUniversal ? 'Universal (Broad Market Appeal)' : targetCompany} 
                  onChange={(e) => setTargetCompany(e.target.value)} 
                  disabled={isUniversal}
                  placeholder="e.g. Google" 
                  className={cn("w-full px-4 py-3 rounded-xl rf-input pl-12", isUniversal && "opacity-60 cursor-not-allowed")} 
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs mb-1.5 block font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Tone Mode</label>
              <select 
                value={toneMode} 
                onChange={(e) => setToneMode(e.target.value as any)} 
                disabled={isGenerating || isStreaming}
                className="w-full px-4 py-3 rounded-xl rf-input"
              >
                <option value="professional">Professional & Balanced</option>
                <option value="technical">Highly Technical & Analytical</option>
                <option value="executive">Executive, High Leadership & ROI</option>
                <option value="energetic">Energetic & Action-Oriented</option>
              </select>
            </div>
            <div>
              <label className="text-xs mb-1.5 block font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Configuration</label>
              <button 
                onClick={() => setShowConfig(!showConfig)} 
                className="w-full px-4 py-3 rounded-xl rf-btn rf-btn-secondary text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Settings className="w-4 h-4" />
                {showConfig ? 'Hide Advanced Config' : 'Show Advanced Config'}
              </button>
            </div>
          </div>

          {showConfig && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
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
            </motion.div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1.5 text-[var(--text-secondary)]">Key Skills / Competencies to Emphasize (Optional)</label>
            <textarea 
              value={focusSkills} 
              onChange={(e) => setFocusSkills(e.target.value)} 
              placeholder="e.g. React, Next.js, TypeScript, UI/UX, Web Performance (comma separated)" 
              rows={3} 
              className="w-full px-4 py-3 rounded-xl rf-input resize-none" 
            />
          </div>

          <div className="pt-4 flex justify-end">
            <button
              onClick={handleDesignRewrite}
              disabled={isGenerating || isStreaming || !targetRole.trim()}
              className="px-8 py-4 rounded-xl flex items-center gap-2 rf-btn rf-btn-primary disabled:opacity-50 disabled:cursor-not-allowed text-base font-bold shadow-lg"
            >
              {isGenerating || isStreaming ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Designing Content...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  Rewrite & Design Resume
                </>
              )}
            </button>
          </div>
        </div>
      </SmartCard>
    </div>
  );
};

export default ContentDesignerForm;
