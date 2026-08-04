/**
 * ResumeForge Job Recommendations Section
 * Full-page job recommendations view
 */
import React from 'react';
import { JobRecommendations as JobRecommendationsComponent } from '../JobRecommendations';
import { motion } from 'framer-motion';
import { Briefcase } from 'lucide-react';
import { useSettingsStore } from '../../../stores/settingsStore';
import { cn } from '../cn';

export const JobRecommendationsSection: React.FC = () => {
  const { isDark } = useSettingsStore();

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
            <Briefcase className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-slate-900")}>Job Recommendations</h2>
            <p className={isDark ? "text-slate-400" : "text-slate-500"}>AI-powered job matching across multiple sources</p>
          </div>
        </div>
      </motion.div>

      <JobRecommendationsComponent />
    </div>
  );
};

export default JobRecommendationsSection;
