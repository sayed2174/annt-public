/**
 * ResumeForge Job Recommendations Component
 * AI-powered job matching with real-time scraping
 */
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Briefcase, MapPin, ExternalLink, Loader2, RefreshCw,
  TrendingUp, Building2, DollarSign, Globe, Filter,
  Sparkles, CheckCircle2, AlertCircle, Search
} from 'lucide-react';
import { rfApiService } from './rfApi';
import { useResumeStore } from './useResumeStore';
import { SmartCard } from './SmartCard';
import { cn } from './cn';
import { toast } from 'sonner';

interface JobRecommendation {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  url: string;
  match_score: number;
  remote_type: string | null;
  posted_date: string | null;
  salary_range: string | null;
  required_skills: string[];
  preferred_skills: string[];
  description_preview: string;
}

export const JobRecommendations: React.FC = () => {
  const { resumeData } = useResumeStore();
  const [recommendations, setRecommendations] = useState<JobRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filters, setFilters] = useState({
    remote_only: false,
    min_match_score: 0,
  });
  const [showFilters, setShowFilters] = useState(false);

  const fetchRecommendations = useCallback(async () => {
    if (!resumeData.personal_info.full_name) {
      toast.error('Please add your personal information first');
      return;
    }

    setIsLoading(true);
    try {
      const data = await rfApiService.getJobRecommendations(resumeData, {
        remote_only: filters.remote_only,
        location: resumeData.personal_info.location
      });

      setRecommendations(data.recommendations);
      toast.success(`Found ${data.total} matching jobs!`);
    } catch (error) {
      toast.error('Failed to fetch job recommendations');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }, [resumeData, filters.remote_only]);

  // Auto-fetch on mount if resume exists
  useEffect(() => {
    if ((resumeData?.experience || []).length > 0 && recommendations.length === 0) {
      fetchRecommendations();
    }
  }, []);

  const filteredJobs = recommendations.filter(job => 
    (job.match_score || 0) >= filters.min_match_score
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white mb-1">Recommended Jobs</h2>
          <p className="text-slate-400">AI-matched opportunities based on your resume</p>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'px-4 py-2 rounded-lg flex items-center gap-2',
              'bg-white/5 hover:bg-white/10 text-slate-300',
              'transition-colors',
              showFilters && 'bg-blue-500/20 text-blue-400'
            )}
          >
            <Filter className="w-4 h-4" />
            Filters
          </button>
          
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={fetchRecommendations}
            disabled={isLoading}
            className={cn(
              'px-4 py-2 rounded-lg flex items-center gap-2',
              'bg-blue-500 hover:bg-blue-600 text-white',
              'transition-colors',
              'disabled:opacity-50'
            )}
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {isLoading ? 'Searching...' : 'Refresh'}
          </motion.button>
        </div>
      </div>

      {/* Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <SmartCard id="filters" index={0}>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.remote_only}
                    onChange={(e) => setFilters({ ...filters, remote_only: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-300">Remote only</span>
                </label>
                
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-300">Min match:</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={filters.min_match_score}
                    onChange={(e) => setFilters({ ...filters, min_match_score: parseInt(e.target.value) })}
                    className="w-32"
                  />
                  <span className="text-sm text-blue-400 w-12">{filters.min_match_score}%</span>
                </div>
              </div>
            </SmartCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Job List */}
      {isLoading && recommendations.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-800/50 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filteredJobs.length > 0 ? (
        <div className="space-y-4">
          {filteredJobs.map((job, index) => (
            <JobCard key={job.id} job={job} index={index} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-slate-800/20 rounded-2xl border border-dashed border-white/10">
          <Search className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">No job recommendations yet</p>
          <p className="text-sm text-slate-500 mt-2">
            {recommendations.length === 0 
              ? 'Click refresh to find matching jobs' 
              : 'Try adjusting your filters'}
          </p>
        </div>
      )}
    </div>
  );
};

const JobCard: React.FC<{ job: JobRecommendation; index: number }> = ({ job, index }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [matchDetails, setMatchDetails] = useState<any>(null);

  const analyzeMatch = async () => {
    setIsAnalyzing(true);
    try {
      const { resumeData } = useResumeStore.getState();
      const data = await rfApiService.analyzeMatch(resumeData, job.description_preview);
      setMatchDetails(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <SmartCard id={job.id} index={index}>
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-white text-lg">{job.title}</h3>
                {job.remote_type && (
                  <span className="px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 text-xs">
                    {job.remote_type}
                  </span>
                )}
              </div>
              
              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
                <span className="flex items-center gap-1">
                  <Building2 className="w-4 h-4" />
                  {job.company}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {job.location}
                </span>
                {job.salary_range && (
                  <span className="flex items-center gap-1 text-green-400">
                    <DollarSign className="w-4 h-4" />
                    {job.salary_range}
                  </span>
                )}
              </div>
            </div>

            {/* Match Score */}
            <div className="text-right">
              <div className={cn(
                'w-14 h-14 rounded-xl flex items-center justify-center',
                job.match_score >= 80 ? 'bg-green-500/20' : 
                job.match_score >= 60 ? 'bg-blue-500/20' : 'bg-amber-500/20'
              )}>
                <span className={cn(
                  'text-lg font-bold',
                  job.match_score >= 80 ? 'text-green-400' : 
                  job.match_score >= 60 ? 'text-blue-400' : 'text-amber-400'
                )}>
                  {Math.round(job.match_score)}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Match</p>
            </div>
          </div>

          {/* Skills */}
          {(job.required_skills || []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {(job.required_skills || []).map((skill) => (
                <span
                  key={skill}
                  className="px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 text-xs"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}

          {/* Description Preview */}
          <p className="text-sm text-slate-400 line-clamp-2">
            {job.description_preview}
          </p>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Source: {job.source}</span>
              {job.posted_date && (
                <span className="text-xs text-slate-500">
                  Posted: {new Date(job.posted_date).toLocaleDateString()}
                </span>
              )}
            </div>
            
            <div className="flex gap-2">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={analyzeMatch}
                disabled={isAnalyzing}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-sm transition-colors"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <TrendingUp className="w-4 h-4" />
                )}
              </motion.button>
              
              <motion.a
                href={job.url || '#'}
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Apply
              </motion.a>
            </div>
          </div>

          {/* Match Analysis */}
          <AnimatePresence>
            {matchDetails && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-medium text-white">AI Match Analysis</span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-green-500/10">
                      <p className="text-xs text-green-400 mb-1">Matched Skills</p>
                      <p className="text-sm text-white">
                        {(matchDetails?.skill_analysis?.matched || matchDetails?.matching_skills || []).join(', ') || 'None'}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-500/10">
                      <p className="text-xs text-amber-400 mb-1">Missing Skills</p>
                      <p className="text-sm text-white">
                        {(matchDetails?.skill_analysis?.missing || matchDetails?.missing_skills || []).slice(0, 3).join(', ') || 'None'}
                      </p>
                    </div>
                  </div>
                  
                  {((matchDetails?.suggestions || matchDetails?.recommendations || []).length > 0) && (
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-slate-400 mb-1">Suggestions</p>
                      <ul className="text-sm text-slate-300 space-y-1">
                        {(matchDetails?.suggestions || matchDetails?.recommendations || []).map((s: string, i: number) => (
                          <li key={i} className="flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5" />
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </SmartCard>
    </motion.div>
  );
};

export default JobRecommendations;
