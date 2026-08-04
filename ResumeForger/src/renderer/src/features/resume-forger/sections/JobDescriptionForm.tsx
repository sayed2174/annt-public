import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Building2, List, Sparkles, Plus, X, Link2, Loader2, Globe, Brain, TrendingUp } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';
import { rfApiService } from '../rfApi';
import { toast } from 'sonner';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const JobDescriptionForm: React.FC = () => {
  const { jobDescription, setJobDescription } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [reqSkillInput, setReqSkillInput] = useState('');
  const [prefSkillInput, setPrefSkillInput] = useState('');
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [matchScore, setMatchScore] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const addRequiredSkill = () => {
    if (reqSkillInput.trim() && !jobDescription.required_skills.includes(reqSkillInput.trim())) {
      setJobDescription({ required_skills: [...jobDescription.required_skills, reqSkillInput.trim()] });
      setReqSkillInput('');
    }
  };

  const addPreferredSkill = () => {
    if (prefSkillInput.trim() && !jobDescription.preferred_skills.includes(prefSkillInput.trim())) {
      setJobDescription({ preferred_skills: [...jobDescription.preferred_skills, prefSkillInput.trim()] });
      setPrefSkillInput('');
    }
  };

  const handleScrape = useCallback(async () => {
    if (!scrapeUrl.trim()) return;
    setIsScraping(true);
    try {
      const data = await rfApiService.scrapeJob(scrapeUrl);
      setJobDescription({
        title: data.title || '',
        company: data.company || '',
        description: data.description || '',
        required_skills: data.required_skills || [],
        preferred_skills: data.preferred_skills || [],
      });
      setScrapeUrl('');
    } catch (error) {
      console.error(error);
    } finally {
      setIsScraping(false);
    }
  }, [scrapeUrl, setJobDescription]);

  const handleAnalyzeMatch = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      // For now using the mock match score as per previous logic, but ready for API integration
      setTimeout(() => { 
        setIsAnalyzing(false); 
        setMatchScore(85); 
        toast.info("Match analysis complete!");
      }, 1000);
    } catch (error) {
      setIsAnalyzing(false);
    }
  }, []);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Target className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Target Job Description</h2>
            <p className={isDark ? "text-slate-400" : "text-slate-600"}>Paste job details or import from URL</p>
          </div>
        </div>
      </motion.div>

      <SmartCard id="url-scraper" index={0}>
        <div className="space-y-3">
          <label className={cn("block text-sm font-medium", isDark ? "text-slate-400" : "text-slate-700")}>Import from Job Posting URL</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input type="url" value={scrapeUrl} onChange={(e) => setScrapeUrl(e.target.value)} placeholder="https://linkedin.com/jobs/view/..." className={cn(getInputClasses(isDark), 'pl-12')} />
            </div>
            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleScrape} disabled={isScraping} className="px-4 py-3 rounded-xl flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              {isScraping ? <Loader2 className="w-5 h-5 animate-spin" /> : <Globe className="w-5 h-5" />}
              <span className="hidden sm:inline">Import</span>
            </motion.button>
          </div>
          <p className={cn("text-xs", isDark ? "text-slate-500" : "text-slate-500")}>Supports: LinkedIn, Indeed, Glassdoor, Greenhouse, Lever</p>
        </div>
      </SmartCard>

      <SmartCard id="jd-main" index={1}>
        <div className="space-y-6">
          {/* Universal Resume Toggle */}
          <div className="flex items-center gap-2 pb-2">
            <input
              type="checkbox"
              id="is-universal"
              checked={jobDescription.is_universal || false}
              onChange={(e) => {
                const val = e.target.checked;
                setJobDescription({ 
                  is_universal: val,
                  company: val ? '' : jobDescription.company
                });
              }}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
            />
            <label htmlFor="is-universal" className={cn("text-sm font-semibold select-none cursor-pointer", isDark ? "text-slate-350" : "text-slate-700")}>
              Generate a Universal High-Impact Resume (Maximize shortlisting for target role across all top employers)
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Job Title</label>
              <div className="relative"><Target className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" /><input type="text" value={jobDescription.title} onChange={(e) => setJobDescription({ title: e.target.value })} placeholder="Senior Software Engineer" className={cn(getInputClasses(isDark), 'pl-12')} /></div>
            </div>
            <div>
              <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Company (Optional for Universal)</label>
              <div className="relative">
                <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input 
                  type="text" 
                  value={jobDescription.company || ''} 
                  onChange={(e) => setJobDescription({ company: e.target.value })} 
                  disabled={jobDescription.is_universal}
                  placeholder="Company Name (Leave blank for Universal)" 
                  className={cn(getInputClasses(isDark), 'pl-12', jobDescription.is_universal && 'opacity-60 cursor-not-allowed')} 
                />
              </div>
            </div>
          </div>
          <div>
            <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Job Description</label>
            <div className="relative"><List className="absolute left-4 top-4 w-5 h-5 text-slate-500" /><textarea value={jobDescription.description} onChange={(e) => setJobDescription({ description: e.target.value })} placeholder="Paste the full job description here..." rows={8} className={cn(getInputClasses(isDark), 'pl-12 resize-none')} /></div>
            <div className="flex justify-between mt-1.5">
              <span className={cn("text-xs", isDark ? "text-slate-500" : "text-slate-500")}>{jobDescription.description.length} characters</span>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={handleAnalyzeMatch} disabled={isAnalyzing || !jobDescription.description} className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1 font-medium"><Brain className="w-3 h-3" />{isAnalyzing ? 'Analyzing...' : 'Analyze Match'}</motion.button>
            </div>
          </div>
          
          <AnimatePresence>
            {matchScore !== null && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className={cn("p-4 rounded-xl border", isDark ? "bg-gradient-to-r from-blue-500/20 to-purple-500/20 border-blue-500/30" : "bg-blue-50 border-blue-200 shadow-sm")}>
                <div className="flex items-center gap-3"><TrendingUp className="w-5 h-5 text-blue-500" />
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1"><span className={cn("text-sm font-medium", isDark ? "text-white" : "text-slate-900")}>Resume Match Score</span><span className="text-lg font-bold text-blue-600">{matchScore}%</span></div>
                    <div className={cn("h-2 rounded-full overflow-hidden", isDark ? "bg-slate-700" : "bg-slate-200")}><motion.div initial={{ width: 0 }} animate={{ width: `${matchScore}%` }} className="h-full bg-gradient-to-r from-blue-500 to-purple-500" /></div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div>
            <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Required Skills</label>
            <div className="flex gap-2">
              <input type="text" value={reqSkillInput} onChange={(e) => setReqSkillInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addRequiredSkill())} placeholder="Add required skill..." className={getInputClasses(isDark)} />
              <button onClick={addRequiredSkill} className="px-4 py-3 rounded-xl bg-red-500/20 text-red-500 font-bold hover:bg-red-500/30 transition-colors"><Plus className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {jobDescription.required_skills.map((skill) => (
                <motion.span key={skill} initial={{ scale: 0 }} animate={{ scale: 1 }} className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-600 font-medium text-sm flex items-center gap-2">{skill}
                  <button onClick={() => setJobDescription({ required_skills: jobDescription.required_skills.filter((s) => s !== skill) })} className="hover:text-red-500"><X className="w-3 h-3" /></button>
                </motion.span>
              ))}
            </div>
          </div>
          <div>
            <label className={cn("block text-sm font-medium mb-1.5", isDark ? "text-slate-400" : "text-slate-700")}>Preferred Skills</label>
            <div className="flex gap-2">
              <input type="text" value={prefSkillInput} onChange={(e) => setPrefSkillInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addPreferredSkill())} placeholder="Add preferred skill..." className={getInputClasses(isDark)} />
              <button onClick={addPreferredSkill} className="px-4 py-3 rounded-xl bg-amber-500/20 text-amber-500 font-bold hover:bg-amber-500/30 transition-colors"><Plus className="w-5 h-5" /></button>
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {jobDescription.preferred_skills.map((skill) => (
                <motion.span key={skill} initial={{ scale: 0 }} animate={{ scale: 1 }} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-600 font-medium text-sm flex items-center gap-2">{skill}
                  <button onClick={() => setJobDescription({ preferred_skills: jobDescription.preferred_skills.filter((s) => s !== skill) })} className="hover:text-amber-500"><X className="w-3 h-3" /></button>
                </motion.span>
              ))}
            </div>
          </div>
        </div>
      </SmartCard>
    </div>
  );
};

export default JobDescriptionForm;
