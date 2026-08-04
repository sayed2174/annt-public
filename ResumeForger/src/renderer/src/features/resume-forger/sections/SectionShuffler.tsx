import React from 'react';
import { motion, Reorder } from 'framer-motion';
import { GripVertical, Layers, FileText, Briefcase, GraduationCap, Code2, Wrench, Award, Globe, HeartHandshake } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';

const SECTION_ICONS: Record<string, React.ReactNode> = {
  summary: <FileText className="w-5 h-5" />,
  experience: <Briefcase className="w-5 h-5" />,
  education: <GraduationCap className="w-5 h-5" />,
  skills: <Wrench className="w-5 h-5" />,
  projects: <Code2 className="w-5 h-5" />,
  certifications: <Award className="w-5 h-5 text-yellow-500" />,
  languages: <Globe className="w-5 h-5 text-blue-500" />,
  awards: <Award className="w-5 h-5 text-purple-500" />,
  volunteer: <HeartHandshake className="w-5 h-5 text-rose-500" />
};

const SECTION_LABELS: Record<string, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Technical Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  awards: 'Awards & Honors',
  volunteer: 'Volunteer Experience'
};

export const SectionShuffler: React.FC = () => {
  const { resumeData, setSectionOrder } = useResumeStore();
  const { isDark } = useSettingsStore();
  
  const order = resumeData.section_order || ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "awards", "volunteer"];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2 flex items-center gap-2", isDark ? "text-white" : "text-slate-900")}>
          <Layers className="w-6 h-6 text-indigo-500" /> Structure Shuffler
        </h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Drag and drop the layout blocks below to dynamically change the global order of your PDF render sequence! This gives you exact control over what sections render first.</p>
      </motion.div>

      <SmartCard id="section-shuffler" index={0}>
        <div className="px-2 py-4">
          <Reorder.Group axis="y" values={order} onReorder={setSectionOrder} className="space-y-3">
            {order.map((sectionId) => (
              <Reorder.Item key={sectionId} value={sectionId} className={cn(
                "flex items-center gap-4 p-4 rounded-xl border bg-opacity-75 transition-all shadow-sm", 
                isDark ? "bg-[#161b22] border-slate-700 hover:border-indigo-500/50" : "bg-white border-slate-200 hover:border-indigo-400"
              )}>
                <GripVertical className={cn("w-6 h-6 cursor-grab active:cursor-grabbing", isDark ? "text-slate-500" : "text-slate-400")} />
                <div className={cn("flex items-center justify-center p-2 rounded-lg", isDark ? "bg-slate-800" : "bg-slate-100")}>
                  {SECTION_ICONS[sectionId] || <Layers className="w-5 h-5" />}
                </div>
                <div className={cn("flex-1 text-lg font-bold", isDark ? "text-slate-200" : "text-slate-800")}>
                  {SECTION_LABELS[sectionId] || sectionId.toUpperCase()}
                </div>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        </div>
      </SmartCard>
    </div>
  );
};

export default SectionShuffler;
