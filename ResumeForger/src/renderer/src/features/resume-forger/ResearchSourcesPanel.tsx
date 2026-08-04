import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe, ExternalLink, Database, Shield, ChevronDown, ChevronUp,
  Search, FileText, Sparkles, TrendingUp
} from 'lucide-react';
import { cn } from './cn';
import { useSettingsStore } from '../../stores/settingsStore';
import rfApi from './rfApi';
import type { WebSource } from './types';

interface ResearchSourcesPanelProps {
  sources: WebSource[];
  companyName?: string;
  confidenceScore?: number;
  isLoading?: boolean;
  className?: string;
}

type TabType = 'sources' | 'data' | 'history';

export const ResearchSourcesPanel: React.FC<ResearchSourcesPanelProps> = ({
  sources,
  companyName,
  confidenceScore = 0,
  isLoading = false,
  className,
}) => {
  const { isDark } = useSettingsStore(); const accentColor = "var(--accent)";
  const [activeTab, setActiveTab] = useState<TabType>('sources');
  const [expandedSource, setExpandedSource] = useState<number | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [learnings, setLearnings] = useState<any>(null);

  useEffect(() => {
    if (companyName) {
      loadHistory();
      loadLearnings();
    }
  }, [companyName]);

  const loadHistory = async () => {
    try {
      const data = await rfApi.getGenerationHistory(companyName, 10);
      setHistory(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
  };

  const loadLearnings = async () => {
    try {
      // Note: getLearnings might not exist on service yet, but we'll try to use it if available
      // @ts-ignore
      if (rfApi.getLearnings) {
        // @ts-ignore
        const data = await rfApi.getLearnings(companyName);
        setLearnings(data);
      }
    } catch { /* ignore */ }
  };

  // Group sources by type
  const sourcesByType = sources.reduce<Record<string, WebSource[]>>((acc, src) => {
    const type = src.source_type || 'search';
    if (!acc[type]) acc[type] = [];
    acc[type].push(src);
    return acc;
  }, {});

  const tabs: { id: TabType; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'sources', label: 'Sources', icon: Globe, count: sources.length },
    { id: 'data', label: 'Extracted Data', icon: Database },
    { id: 'history', label: 'Past Learnings', icon: TrendingUp, count: history.length },
  ];

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "rounded-2xl border p-6",
          isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-sm"
        )}
      >
        <div className="flex items-center gap-3 mb-4">
          <Globe className={cn("w-5 h-5 animate-pulse", isDark ? "text-cyan-400" : "text-cyan-500")} />
          <span className={cn("font-medium", isDark ? "text-white" : "text-slate-900")}>Gathering research sources...</span>
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className={cn("h-3 rounded animate-pulse", isDark ? "bg-white/10" : "bg-slate-100")} style={{ width: `${60 + i * 15}%` }} />
          ))}
        </div>
      </motion.div>
    );
  }

  if (!sources.length && !history.length) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-2xl border overflow-hidden transition-all',
        isDark ? 'bg-white/5 backdrop-blur-xl border-white/10' : 'bg-white border-slate-200 shadow-lg',
        className
      )}
    >
      {/* Header with confidence gauge */}
      <div className={cn("p-4 border-b", isDark ? "border-white/10" : "border-slate-100")}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-cyan-500/20">
              <Shield className="w-5 h-5 text-cyan-500" />
            </div>
            <div>
              <h4 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>Research Intelligence</h4>
              <p className={cn("text-xs", isDark ? "text-gray-500" : "text-slate-500")}>
                {sources.length} sources analyzed
                {companyName && <span> for <span className="text-cyan-500 font-medium">{companyName}</span></span>}
              </p>
            </div>
          </div>

          {/* Confidence Badge */}
          {confidenceScore > 0 && (
            <div className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border',
              confidenceScore >= 80 ? 'bg-green-500/20 text-green-300 border-green-500/30' :
              confidenceScore >= 50 ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' :
              'bg-red-500/20 text-red-300 border-red-500/30'
            )}>
              <div className={cn(
                'w-2 h-2 rounded-full',
                confidenceScore >= 80 ? 'bg-green-400' :
                confidenceScore >= 50 ? 'bg-yellow-400' : 'bg-red-400'
              )} />
              {Math.round(confidenceScore)}% Confidence
            </div>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div className={cn("flex border-b", isDark ? "border-white/10" : "border-slate-100")}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-all',
              activeTab === tab.id
                ? 'text-cyan-500 border-b-2 border-cyan-500 bg-cyan-500/5'
                : (isDark ? 'text-gray-500 hover:text-gray-300 hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50')
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className={cn("px-1.5 py-0.5 rounded-full text-[10px]", isDark ? "bg-white/10" : "bg-slate-100")}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="p-4 max-h-96 overflow-y-auto scrollbar-hide">
        <AnimatePresence mode="wait">
          {/* Sources Tab */}
          {activeTab === 'sources' && (
            <motion.div
              key="sources"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-2"
            >
              {Object.entries(sourcesByType).map(([type, typeSources]) => (
                <div key={type} className="space-y-2">
                  <div className={cn("text-xs font-semibold uppercase tracking-wider flex items-center gap-2", isDark ? "text-gray-500" : "text-slate-500")}>
                    {type === 'search' && <Search className="w-3 h-3" />}
                    {type === 'scrape' && <FileText className="w-3 h-3" />}
                    {type === 'news' && <Sparkles className="w-3 h-3" />}
                    {type} ({typeSources.length})
                  </div>
                  {typeSources.map((source, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className={cn("rounded-lg border overflow-hidden", isDark ? "bg-white/5 border-white/5" : "bg-slate-50 border-slate-100")}
                    >
                      <button
                        onClick={() => setExpandedSource(expandedSource === idx ? null : idx)}
                        className={cn("w-full p-3 flex items-start gap-3 text-left transition-colors", isDark ? "hover:bg-white/5" : "hover:bg-white")}
                      >
                        <Globe className="w-4 h-4 text-cyan-400 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className={cn("text-sm truncate", isDark ? "text-white" : "text-slate-900 font-medium")}>
                            {source.title || source.url}
                          </p>
                          {source.snippet && (
                            <p className={cn("text-xs mt-1 line-clamp-2", isDark ? "text-gray-500" : "text-slate-500")}>
                              {source.snippet}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {source.url && (
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className={cn("p-1 rounded transition-colors", isDark ? "hover:bg-white/10 text-gray-500 hover:text-cyan-400" : "hover:bg-slate-100 text-slate-400 hover:text-cyan-600")}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {expandedSource === idx
                            ? <ChevronUp className="w-4 h-4 text-gray-500" />
                            : <ChevronDown className="w-4 h-4 text-gray-500" />}
                        </div>
                      </button>

                      <AnimatePresence>
                        {expandedSource === idx && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="px-3 pb-3"
                          >
                            <div className={cn("p-2 rounded text-xs space-y-1", isDark ? "bg-white/5" : "bg-white border border-slate-100 shadow-sm")}>
                              <p className={isDark ? "text-gray-400" : "text-slate-500"}>
                                <span className={isDark ? "text-gray-600" : "text-slate-400 font-bold uppercase tracking-tight text-[10px]"}>URL:</span>{' '}
                                <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-cyan-500 hover:underline break-all font-medium">
                                  {source.url}
                                </a>
                              </p>
                              {source.query_used && (
                                <p className={isDark ? "text-gray-400" : "text-slate-500"}>
                                  <span className={isDark ? "text-gray-600" : "text-slate-400 font-bold uppercase tracking-tight text-[10px]"}>Query:</span> "{source.query_used}"
                                </p>
                              )}
                              {source.fetched_at && (
                                <p className={isDark ? "text-gray-400" : "text-slate-500"}>
                                  <span className={isDark ? "text-gray-600" : "text-slate-400 font-bold uppercase tracking-tight text-[10px]"}>Fetched:</span>{' '}
                                  {new Date(source.fetched_at).toLocaleString()}
                                </p>
                              )}
                              {source.data_extracted && Object.keys(source.data_extracted).length > 0 && (
                                <div>
                                  <span className={cn("block mb-1 font-bold uppercase tracking-tight text-[10px]", isDark ? "text-gray-600" : "text-slate-400")}>Extracted Intelligence:</span>
                                  <pre className={cn("text-[10px] rounded p-2 overflow-x-auto font-mono scrollbar-hide", isDark ? "text-gray-500 bg-black/20" : "text-slate-600 bg-slate-50")}>
                                    {JSON.stringify(source.data_extracted, null, 2).slice(0, 500)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </div>
              ))}

              {sources.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Globe className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No sources collected yet</p>
                </div>
              )}
            </motion.div>
          )}

          {/* Extracted Data Tab */}
          {activeTab === 'data' && (
            <motion.div
              key="data"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {sources.filter(s => s.data_extracted && Object.keys(s.data_extracted).length > 0).map((source, idx) => (
                <div key={idx} className={cn("rounded-lg p-3", isDark ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                  <div className="flex items-center gap-2 mb-2">
                    <Database className="w-3 h-3 text-purple-500" />
                    <span className={cn("text-xs font-bold truncate", isDark ? "text-white" : "text-slate-900")}>
                      {source.title || source.url?.slice(0, 50)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(source.data_extracted || {}).map(([key, value]) => (
                      <span
                        key={key}
                        className={cn("px-2 py-1 rounded-full text-[10px] font-medium border", isDark ? "bg-purple-500/20 text-purple-300 border-purple-500/20" : "bg-purple-50 text-purple-600 border-purple-100 shadow-sm")}
                      >
                        {key}: {typeof value === 'string' ? value.slice(0, 30) : JSON.stringify(value).slice(0, 30)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              {sources.filter(s => s.data_extracted && Object.keys(s.data_extracted).length > 0).length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Database className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No extracted data available</p>
                </div>
              )}
            </motion.div>
          )}

          {/* History / Learnings Tab */}
          {activeTab === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* Learnings */}
              {learnings && learnings.total_patterns > 0 && (
                <div className={cn("rounded-xl p-4 border", isDark ? "bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/20 shadow-2xl shadow-purple-500/5" : "bg-gradient-to-r from-purple-50 to-blue-50 border-purple-100 shadow-sm")}>
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-purple-500" />
                    <span className={cn("text-sm font-bold", isDark ? "text-white" : "text-slate-900")}>
                      Agent Intelligence ({learnings.total_patterns} patterns learned)
                    </span>
                  </div>

                  {learnings.top_keywords?.length > 0 && (
                    <div className="mb-3">
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1.5", isDark ? "text-gray-500" : "text-slate-400")}>Dominant Industry Keywords</span>
                      <div className="flex flex-wrap gap-1.5">
                        {learnings.top_keywords.slice(0, 10).map((kw: any, i: number) => (
                          <span key={i} className={cn("px-2 py-1 rounded-full text-[10px] font-bold border", isDark ? "bg-green-500/20 text-green-300 border-green-500/20" : "bg-green-50 text-green-700 border-green-100")}>
                            {kw.keyword} ({kw.avg_score}%)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {learnings.top_action_verbs?.length > 0 && (
                    <div>
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1.5", isDark ? "text-gray-500" : "text-slate-400")}>High-Performance Action Verbs</span>
                      <div className="flex flex-wrap gap-1.5">
                        {learnings.top_action_verbs.slice(0, 8).map((v: any, i: number) => (
                          <span key={i} className={cn("px-2 py-1 rounded-full text-[10px] font-bold border", isDark ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/20" : "bg-cyan-50 text-cyan-700 border-cyan-100")}>
                            {v.verb}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Past Generations */}
              {history.length > 0 && (
                <div>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-2", isDark ? "text-gray-500" : "text-slate-400")}>Strategic Generation History</span>
                  <div className="space-y-2">
                    {history.map((gen, i) => (
                      <div key={i} className={cn("rounded-lg p-3 flex items-center justify-between", isDark ? "bg-white/5" : "bg-white border border-slate-100 shadow-sm")}>
                        <div className="flex-1 min-w-0 pr-4">
                          <p className={cn("text-sm font-bold truncate", isDark ? "text-white" : "text-slate-900")}>{gen.role_title || 'Unknown Role'}</p>
                          <p className={cn("text-[10px] truncate", isDark ? "text-gray-500" : "text-slate-500 font-medium")}>
                            {gen.company_name} • {gen.execution_time}s • {gen.model_used}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className={cn(
                            'text-lg font-black',
                            gen.ats_score >= 80 ? 'text-green-500' :
                            gen.ats_score >= 60 ? 'text-yellow-500' : 'text-red-500'
                          )}>
                            {gen.ats_score}%
                          </span>
                          <span className={cn(
                            'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-tight',
                            gen.status === 'completed' ? (isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-50 text-green-700') :
                            (isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-50 text-red-700')
                          )}>
                            {gen.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!learnings?.total_patterns && history.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-medium">No strategic intelligence gathered yet</p>
                  <p className="text-xs mt-1 opacity-60">AI agents synthesize patterns from each generation to improve future results</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default ResearchSourcesPanel;
