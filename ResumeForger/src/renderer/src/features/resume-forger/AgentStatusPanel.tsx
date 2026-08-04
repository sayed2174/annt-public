import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Brain, Sparkles, ScanLine, CheckCircle2, 
  X, Terminal, Clock, XCircle,
  Building2, Target, Globe, Loader2,
  ChevronDown, ChevronUp, AlertTriangle,
  LucideIcon
} from 'lucide-react';
import { useResumeStore } from './useResumeStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';

interface StageConfig {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  progressRange: [number, number];
}

const stages: StageConfig[] = [
  { id: 'company_research', label: 'Company Research', icon: Building2, color: 'text-purple-400', progressRange: [0, 20] },
  { id: 'strategist_analysis', label: 'Strategy Analysis', icon: Brain, color: 'text-blue-400', progressRange: [20, 35] },
  { id: 'content_generation', label: 'Content Generation', icon: Sparkles, color: 'text-cyan-400', progressRange: [35, 60] },
  { id: 'ats_review', label: 'ATS Optimization', icon: ScanLine, color: 'text-amber-400', progressRange: [60, 80] },
  { id: 'refinement_loop', label: 'Refinement', icon: Target, color: 'text-pink-400', progressRange: [80, 90] },
  { id: 'finalization', label: 'Finalization', icon: CheckCircle2, color: 'text-green-400', progressRange: [90, 100] },
];

interface AgentStatusPanelProps {
  className?: string;
  onCancel?: () => void;
  isStale?: boolean;
}

export const AgentStatusPanel: React.FC<AgentStatusPanelProps> = ({ className, onCancel, isStale }) => {
  const { agentStatus, eventLog, isGenerating, setIsGenerating, researchSources } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [showDetails, setShowDetails] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const currentStageIdx = stages.findIndex(s => s.id === agentStatus.stage);
  const currentStage = stages[currentStageIdx] || stages[0];
  const CurrentIcon = currentStage.icon;

  if (!isGenerating) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 50, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 50, scale: 0.9 }} className={cn('fixed bottom-6 right-6 z-50 w-[420px] backdrop-blur-xl border rounded-2xl shadow-2xl overflow-hidden', isDark ? 'bg-slate-900/95 border-white/10 shadow-black/50' : 'bg-white/95 border-slate-200 shadow-slate-200/50', className)}>
      <div className={cn("flex items-center justify-between px-4 py-3 border-b", isDark ? "border-white/10" : "border-slate-100")}>
        <div className="flex items-center gap-2">
          <div className={cn('w-2 h-2 rounded-full animate-pulse', currentStage.color.replace('text-', 'bg-'))} />
          <span className={cn("font-semibold text-sm", isDark ? "text-white" : "text-slate-900")}>AI Agents Working</span>
          {isStale && <span className="flex items-center gap-1 text-[10px] text-yellow-500 bg-yellow-500/10 px-2 py-0.5 rounded-full font-medium"><AlertTriangle className="w-3 h-3" /> Slow</span>}
        </div>
        <div className="flex items-center gap-1">
          {onCancel && <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500 hover:text-red-600 transition-colors text-xs flex items-center gap-1 font-medium"><XCircle className="w-4 h-4" /><span>Cancel</span></button>}
          <button onClick={() => setIsGenerating(false)} className={cn("p-1.5 rounded-lg transition-colors", isDark ? "hover:bg-white/10 text-slate-400 hover:text-white" : "hover:bg-slate-100 text-slate-500 hover:text-slate-900")}><X className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center gap-1 mb-3">
          {stages.map((stage, idx) => {
            const isActive = idx === currentStageIdx;
            const isComplete = idx < currentStageIdx;
            return (
              <div key={stage.id} className="flex-1 flex flex-col items-center">
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-500', isComplete ? (isDark ? 'bg-green-500/20' : 'bg-green-50') : isActive ? (isDark ? 'bg-white/10' : 'bg-slate-100') : (isDark ? 'bg-white/5' : 'bg-slate-50'))}>
                  {isComplete ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : isActive ? <Loader2 className={cn('w-4 h-4 animate-spin', stage.color)} /> : <stage.icon className="w-4 h-4 text-slate-400" />}
                </div>
                <span className={cn('text-[9px] mt-1 text-center leading-tight font-medium', isActive ? (isDark ? 'text-white' : 'text-slate-900') : isComplete ? 'text-green-500' : 'text-slate-400')}>{stage.label.split(' ')[0]}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-center gap-3 mb-3">
          <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', isDark ? 'bg-white/5' : 'bg-slate-100', currentStage.color)}><CurrentIcon className="w-5 h-5" /></div>
          <div className="flex-1">
            <p className={cn("text-sm font-bold capitalize", isDark ? "text-white" : "text-slate-900")}>{currentStage.label}</p>
            <p className={cn("text-xs line-clamp-1", isDark ? "text-slate-400" : "text-slate-500")}>{agentStatus.message}</p>
          </div>
          <span className={cn("text-lg font-bold", isDark ? "text-white" : "text-slate-900")}>{agentStatus.progress}%</span>
        </div>

        <div className={cn("h-2 rounded-full overflow-hidden mb-3", isDark ? "bg-slate-800" : "bg-slate-200")}>
          <motion.div className={cn('h-full rounded-full', currentStage.color.replace('text-', 'bg-'))} initial={{ width: 0 }} animate={{ width: `${agentStatus.progress}%` }} transition={{ duration: 0.5, ease: 'easeOut' }} />
        </div>

        {researchSources.length > 0 && (
          <div className="mb-3">
            <button onClick={() => setShowSources(!showSources)} className="flex items-center gap-2 text-xs text-cyan-400 hover:text-cyan-300 transition-colors w-full">
              <Globe className="w-3 h-3" /><span>{researchSources.length} sources discovered</span>
              {showSources ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
            </button>
            <AnimatePresence>
              {showSources && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 space-y-1 max-h-24 overflow-y-auto scrollbar-hide">
                  {researchSources.slice(-5).map((src: any, i: number) => (
                    <div key={i} className={cn("flex items-center gap-2 text-[10px] rounded px-2 py-1", isDark ? "text-gray-400 bg-white/5" : "text-slate-600 bg-slate-50 border border-slate-100")}>
                      <Globe className="w-2.5 h-2.5 text-cyan-500 flex-shrink-0" /><span className="truncate">{src.title || src.url}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <button onClick={() => setShowDetails(!showDetails)} className="flex items-center gap-2 text-xs text-gray-500 hover:text-gray-300 transition-colors w-full">
          <Terminal className="w-3 h-3" /><span>Activity Log ({eventLog.length} events)</span>
          {showDetails ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
        </button>

        <AnimatePresence>
          {showDetails && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 space-y-1 max-h-32 overflow-y-auto scrollbar-hide">
              {eventLog.slice(-8).map((event: any, index: number) => (
                <motion.div key={`${event.timestamp}-${index}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-start gap-2 text-[10px]">
                  <Clock className="w-2.5 h-2.5 text-slate-600 mt-0.5 flex-shrink-0" /><span className="text-slate-500">{event.message}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={cn("px-4 py-2 border-t", isDark ? "bg-white/5 border-white/10" : "bg-slate-50 border-slate-100")}>
        <div className={cn("flex items-center justify-between text-xs", isDark ? "text-slate-500" : "text-slate-400")}>
          <div className="flex items-center gap-2"><Terminal className="w-3 h-3" /><span>Multi-agent workflow active</span></div>
          {isStale && <span className="text-yellow-600 font-bold">No progress for 2+ min</span>}
        </div>
      </div>
    </motion.div>
  );
};

export default AgentStatusPanel;
