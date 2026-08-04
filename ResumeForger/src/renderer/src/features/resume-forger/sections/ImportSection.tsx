import { useState } from 'react';
import { motion } from 'framer-motion';
import { Upload, FileText, Sparkles, ArrowRight } from 'lucide-react';
import { ResumeImportModal } from '../ResumeImportModal';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';
import { useSettingsStore } from '../../../stores/settingsStore';

export const ImportSection: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isDark } = useSettingsStore(); const accentColor = "var(--accent)";

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Import Resume</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-500"}>Quickly import your existing resume using AI extraction</p>
      </motion.div>

      <SmartCard id="import-main" index={0}>
        <div className="text-center py-8">
          <div 
            className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg"
            style={{ background: `linear-gradient(135deg, ${accentColor}, ${accentColor}dd)` }}
          >
            <Upload className="w-10 h-10 text-white" />
          </div>
          <h3 className={cn("text-xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Import Your Existing Resume</h3>
          <p className={cn("max-w-md mx-auto mb-6", isDark ? "text-slate-400" : "text-slate-500")}>
            Our AI will automatically extract your work experience, education, skills, 
            and contact information from your PDF, Word document, or LinkedIn export.
          </p>

          <motion.button 
            whileHover={{ scale: 1.02 }} 
            whileTap={{ scale: 0.98 }} 
            onClick={() => setIsModalOpen(true)} 
            className={cn('px-8 py-4 rounded-xl text-white font-semibold flex items-center gap-2 mx-auto transition-all hover:opacity-90 shadow-md')}
            style={{ backgroundColor: accentColor }}
          >
            <Sparkles className="w-5 h-5" />Upload Resume<ArrowRight className="w-5 h-5" />
          </motion.button>
        </div>

        <div className={cn("grid grid-cols-3 gap-4 mt-8 pt-8 border-t", isDark ? "border-white/10" : "border-slate-200")}>
          {[
            { icon: FileText, title: 'PDF & Word', desc: 'Upload your existing document' },
            { icon: Sparkles, title: 'AI Extraction', desc: 'Automatically parses sections' },
            { icon: Upload, title: 'LinkedIn Export', desc: 'Import your LinkedIn JSON' },
          ].map((feature) => (
            <div key={feature.title} className="text-center">
              <feature.icon className="w-8 h-8 mx-auto mb-3" style={{ color: accentColor }} />
              <h4 className={cn("text-sm font-medium mb-1", isDark ? "text-white" : "text-slate-800")}>{feature.title}</h4>
              <p className={cn("text-xs", isDark ? "text-slate-500" : "text-slate-500")}>{feature.desc}</p>
            </div>
          ))}
        </div>
      </SmartCard>

      <SmartCard id="import-tips" index={1}>
        <h3 className={cn("text-sm font-bold mb-4", isDark ? "text-slate-300" : "text-slate-900")}>Tips for Best Results</h3>
        <ul className="space-y-3">
          {[
            'Use standard resume formats (chronological or functional)',
            'Ensure text is selectable (not an image/PDF scan)',
            'Include clear section headers (Experience, Education, Skills)',
            'LinkedIn exports work best with the "Full Profile" export option',
            'Review and verify extracted information after import',
          ].map((tip, idx) => (
            <li key={idx} className={cn("flex items-start gap-3 text-sm", isDark ? "text-slate-400" : "text-slate-600 font-medium")}>
              <span className={cn("w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold", isDark ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-600 shadow-sm")}>{idx + 1}</span>
              {tip}
            </li>
          ))}
        </ul>
      </SmartCard>

      <ResumeImportModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
};

export default ImportSection;
