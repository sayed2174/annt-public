import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, Target, Users, TrendingUp, Award, AlertCircle, Sparkles,
  ChevronDown, ChevronUp, Briefcase, Code2, Heart
} from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';
import rfApi from './rfApi';

interface CompanyIntelligence {
  company_name: string;
  industry: string;
  company_size: string;
  stage: string;
  core_values: string[];
  culture_keywords: string[];
  work_environment: string;
  tech_stack: string[];
  engineering_culture: string;
  recent_news: Array<{ title: string; summary: string }>;
  growth_areas: string[];
  hiring_trends: string;
  valued_traits: string[];
  red_flags: string[];
  tone_match: string;
  emphasis_areas: string[];
  keyword_priorities: Record<string, number>;
}

interface RoleIntelligence {
  role_title: string;
  seniority_level: string;
  must_have_skills: string[];
  nice_to_have: string[];
  domain_expertise: string[];
  success_indicators: string[];
  common_backgrounds: string[];
  market_demand: string;
  salary_range: string;
  competition_level: string;
  resume_focus: string;
  experience_narrative: string;
  project_showcase: string[];
}

interface CompanyResearchPanelProps {
  companyName: string;
  roleTitle: string;
  isVisible: boolean;
}

export const CompanyResearchPanel: React.FC<CompanyResearchPanelProps> = ({
  companyName,
  roleTitle,
  isVisible
}) => {
  const { isDark } = useSettingsStore(); const accentColor = "var(--accent)";
  const [companyData, setCompanyData] = useState<CompanyIntelligence | null>(null);
  const [roleData, setRoleData] = useState<RoleIntelligence | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['overview']));

  useEffect(() => {
    if (isVisible && companyName) {
      fetchResearch();
    }
  }, [isVisible, companyName, roleTitle]);

  const fetchResearch = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const companyRes = await rfApi.researchCompany(companyName);
      let roleRes = null;
      if (roleTitle) {
        roleRes = await rfApi.researchRole(roleTitle, companyName);
      }
      
      setCompanyData(companyRes);
      setRoleData(roleRes);
    } catch (err) {
      setError('Failed to fetch company research');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  };

  const SectionHeader: React.FC<{
    icon: React.ReactNode;
    title: string;
    section: string;
    color?: string;
  }> = ({ icon, title, section, color = 'blue' }) => (
    <button
      onClick={() => toggleSection(section)}
      className={cn(
        'w-full flex items-center justify-between p-4 rounded-xl transition-all duration-300 group',
        isDark 
          ? `bg-${color}-500/10 hover:bg-${color}-500/20 shadow-lg shadow-black/20` 
          : `bg-${color}-50 hover:bg-${color}-100 border border-${color}-100`
      )}
    >
      <div className="flex items-center gap-3">
        <div className={cn(
          'p-2 rounded-lg',
          isDark ? `bg-${color}-500/20 text-${color}-400` : `bg-${color}-100 text-${color}-600`
        )}>
          {icon}
        </div>
        <span className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{title}</span>
      </div>
      {expandedSections.has(section) ? (
        <ChevronUp className={cn("w-5 h-5", isDark ? "text-gray-400 group-hover:text-white" : "text-slate-400 group-hover:text-slate-900")} />
      ) : (
        <ChevronDown className={cn("w-5 h-5", isDark ? "text-gray-400 group-hover:text-white" : "text-slate-400 group-hover:text-slate-900")} />
      )}
    </button>
  );

  const Tag: React.FC<{ children: React.ReactNode; color?: string }> = ({ 
    children, 
    color = 'blue' 
  }) => (
    <span className={cn(
      'px-3 py-1 rounded-full text-xs font-semibold border transition-colors',
      isDark 
        ? `bg-${color}-500/20 text-${color}-300 border-${color}-500/30` 
        : `bg-${color}-50 text-${color}-600 border-${color}-200`
    )}>
      {children}
    </span>
  );

  if (!isVisible) return null;

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "rounded-2xl border p-6",
          isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-xl"
        )}
      >
        <div className="flex items-center gap-3 mb-4">
          <Sparkles className="w-6 h-6 text-purple-500 animate-pulse" />
          <h3 className={cn("text-xl font-extrabold", isDark ? "text-white" : "text-slate-900")}>AI Intelligence Gathering...</h3>
        </div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className={cn("h-4 rounded-full animate-pulse", isDark ? "bg-white/10" : "bg-slate-100")} style={{ width: `${70 + i * 5}%` }} />
          ))}
        </div>
      </motion.div>
    );
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-red-500/10 backdrop-blur-xl rounded-2xl border border-red-500/30 p-6"
      >
        <div className="flex items-center gap-3 text-red-500">
          <AlertCircle className="w-6 h-6" />
          <p className="font-bold">{error}</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Dynamic Header */}
      <div className={cn(
        "rounded-2xl border p-6 transition-all",
        isDark 
          ? "bg-gradient-to-r from-purple-500/20 to-blue-500/20 border-white/10 shadow-2xl shadow-purple-500/5" 
          : "bg-gradient-to-r from-purple-50 to-blue-50 border-slate-200 shadow-lg"
      )}>
        <div className="flex items-center gap-3 mb-2">
          <Sparkles className="w-6 h-6 text-purple-600" />
          <h3 className={cn("text-xl font-black", isDark ? "text-white" : "text-slate-900")}>Company Intelligence</h3>
        </div>
        <p className={cn("font-medium", isDark ? "text-gray-400" : "text-slate-600")}>
          Deep analysis to maximize your shortlisting chances at <span className="text-purple-500 font-bold">{companyName}</span>
        </p>
      </div>

      {/* Basic Info */}
      <div className={cn(
        "rounded-2xl border overflow-hidden transition-all",
        isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
      )}>
        <SectionHeader
          icon={<Building2 className="w-5 h-5" />}
          title="Company Overview"
          section="overview"
          color="blue"
        />
        <AnimatePresence>
          {expandedSections.has('overview') && companyData && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="p-4 space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div className={cn("p-3 rounded-xl", isDark ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                  <span className={isDark ? "text-gray-400 text-xs" : "text-slate-500 text-xs font-bold uppercase tracking-wider"}>Industry</span>
                  <p className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{companyData.industry}</p>
                </div>
                <div className={cn("p-3 rounded-xl", isDark ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                  <span className={isDark ? "text-gray-400 text-xs" : "text-slate-500 text-xs font-bold uppercase tracking-wider"}>Size</span>
                  <p className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{companyData.company_size}</p>
                </div>
                <div className={cn("p-3 rounded-xl", isDark ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                  <span className={isDark ? "text-gray-400 text-xs" : "text-slate-500 text-xs font-bold uppercase tracking-wider"}>Stage</span>
                  <p className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{companyData.stage}</p>
                </div>
                <div className={cn("p-3 rounded-xl", isDark ? "bg-white/5" : "bg-slate-50 border border-slate-100")}>
                  <span className={isDark ? "text-gray-400 text-xs" : "text-slate-500 text-xs font-bold uppercase tracking-wider"}>Environment</span>
                  <p className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{companyData.work_environment}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Culture & Values */}
      <div className={cn(
        "rounded-2xl border overflow-hidden transition-all",
        isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
      )}>
        <SectionHeader
          icon={<Heart className="w-5 h-5" />}
          title="Culture & Values"
          section="culture"
          color="pink"
        />
        <AnimatePresence>
          {expandedSections.has('culture') && companyData && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="p-4 space-y-4"
            >
              <div>
                <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>Core Values</span>
                <div className="flex flex-wrap gap-2">
                  {companyData.core_values?.map((value, i) => (
                    <Tag key={i} color="pink">{value}</Tag>
                  ))}
                </div>
              </div>
              <div>
                <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>Culture Keywords</span>
                <div className="flex flex-wrap gap-2">
                  {companyData.culture_keywords?.map((keyword, i) => (
                    <Tag key={i} color="purple">{keyword}</Tag>
                  ))}
                </div>
              </div>
              <div className={cn(
                "p-3 rounded-xl border",
                isDark ? "bg-pink-500/10 border-pink-500/20" : "bg-pink-50 border-pink-100 shadow-inner"
              )}>
                <span className={cn("text-xs font-bold uppercase tracking-wider block mb-1", isDark ? "text-pink-300" : "text-pink-600")}>Recommended Tone</span>
                <p className={cn("font-medium", isDark ? "text-white" : "text-slate-800")}>{companyData.tone_match}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tech Stack */}
      <div className={cn(
        "rounded-2xl border overflow-hidden transition-all",
        isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
      )}>
        <SectionHeader
          icon={<Code2 className="w-5 h-5" />}
          title="Technology Stack"
          section="tech"
          color="cyan"
        />
        <AnimatePresence>
          {expandedSections.has('tech') && companyData && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="p-4 space-y-4"
            >
              <div className="flex flex-wrap gap-2">
                {companyData.tech_stack?.map((tech, i) => (
                  <Tag key={i} color="cyan">{tech}</Tag>
                ))}
              </div>
              <p className={cn("text-sm leading-relaxed", isDark ? "text-gray-300" : "text-slate-600")}>{companyData.engineering_culture}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Role Requirements */}
      {roleData && (
        <div className={cn(
          "rounded-2xl border overflow-hidden transition-all",
          isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
        )}>
          <SectionHeader
            icon={<Briefcase className="w-5 h-5" />}
            title={`Role Focus: ${roleData.role_title}`}
            section="role"
            color="green"
          />
          <AnimatePresence>
            {expandedSections.has('role') && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="p-4 space-y-4"
              >
                <div className="grid grid-cols-3 gap-3">
                  <div className={cn("p-3 rounded-xl text-center", isDark ? "bg-green-500/10" : "bg-green-50 border border-green-100")}>
                    <span className="text-green-500 text-2xl font-black">{roleData.seniority_level}</span>
                    <span className={cn("text-xs block font-bold uppercase", isDark ? "text-gray-400" : "text-green-700/60")}>Level</span>
                  </div>
                  <div className={cn("p-3 rounded-xl text-center", isDark ? "bg-yellow-500/10" : "bg-yellow-50 border border-yellow-100")}>
                    <span className="text-yellow-500 text-2xl font-black">{roleData.market_demand}</span>
                    <span className={cn("text-xs block font-bold uppercase", isDark ? "text-gray-400" : "text-yellow-700/60")}>Demand</span>
                  </div>
                  <div className={cn("p-3 rounded-xl text-center", isDark ? "bg-red-500/10" : "bg-red-50 border border-red-100")}>
                    <span className="text-red-500 text-2xl font-black">{roleData.competition_level}</span>
                    <span className={cn("text-xs block font-bold uppercase", isDark ? "text-gray-400" : "text-red-700/60")}>Competition</span>
                  </div>
                </div>
                
                <div>
                  <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>Critical Skills</span>
                  <div className="flex flex-wrap gap-2">
                    {roleData.must_have_skills?.map((skill, i) => (
                      <Tag key={i} color="green">{skill}</Tag>
                    ))}
                  </div>
                </div>
                
                <div>
                  <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>Success Indicators</span>
                  <ul className="space-y-2">
                    {roleData.success_indicators?.map((indicator, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <Award className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                        <span className={isDark ? "text-gray-300" : "text-slate-700 font-medium"}>{indicator}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                
                <div className={cn(
                  "p-3 rounded-xl border",
                  isDark ? "bg-green-500/10 border-green-500/20" : "bg-green-50 border-green-100"
                )}>
                  <span className={cn("text-xs font-bold uppercase tracking-wider block mb-1", isDark ? "text-green-300" : "text-green-700")}>Strategic Resume Focus</span>
                  <p className={cn("text-sm", isDark ? "text-white" : "text-slate-800")}>{roleData.resume_focus}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Hiring Intelligence */}
      <div className={cn(
        "rounded-2xl border overflow-hidden transition-all",
        isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
      )}>
        <SectionHeader
          icon={<Users className="w-5 h-5" />}
          title="Hiring Intelligence"
          section="hiring"
          color="orange"
        />
        <AnimatePresence>
          {expandedSections.has('hiring') && companyData && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="p-4 space-y-4"
            >
              <div>
                <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>Valued Human Traits</span>
                <div className="flex flex-wrap gap-2">
                  {companyData.valued_traits?.map((trait, i) => (
                    <Tag key={i} color="orange">{trait}</Tag>
                  ))}
                </div>
              </div>
              <div>
                <span className={isDark ? "text-gray-400 text-xs block mb-2" : "text-slate-500 text-xs font-bold uppercase tracking-wider block mb-2"}>High-Priority Emphasis Areas</span>
                <ul className="space-y-2">
                  {companyData.emphasis_areas?.map((area, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Target className="w-4 h-4 text-orange-500 flex-shrink-0" />
                      <span className={isDark ? "text-gray-300" : "text-slate-700 font-medium"}>{area}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {companyData.red_flags && companyData.red_flags.length > 0 && (
                <div className={cn(
                  "p-3 rounded-xl border font-medium",
                  isDark ? "bg-red-500/10 border-red-500/20 text-red-300" : "bg-red-50 border-red-100 text-red-700"
                )}>
                  <span className="text-xs font-black uppercase tracking-widest block mb-1">⚠️ Major Red Flags to Avoid</span>
                  <ul className="space-y-1">
                    {companyData.red_flags.map((flag, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <span className="mt-1.5 w-1 h-1 rounded-full bg-current flex-shrink-0" />
                        {flag}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Growth Areas */}
      {companyData && companyData.growth_areas && companyData.growth_areas.length > 0 && (
        <div className={cn(
          "rounded-2xl border overflow-hidden transition-all",
          isDark ? "bg-white/5 backdrop-blur-xl border-white/10" : "bg-white border-slate-200 shadow-md"
        )}>
          <SectionHeader
            icon={<TrendingUp className="w-5 h-5" />}
            title="Strategic Growth Areas"
            section="growth"
            color="emerald"
          />
          <AnimatePresence>
            {expandedSections.has('growth') && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="p-4"
              >
                <ul className="space-y-2">
                  {companyData.growth_areas.map((area, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <TrendingUp className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                      <span className={isDark ? "text-gray-300" : "text-slate-700 font-bold"}>{area}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export default CompanyResearchPanel;
