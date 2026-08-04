import React, { Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Toaster } from 'sonner';
import { Sidebar } from './Sidebar';
import { AgentStatusPanel } from './AgentStatusPanel';
import { useResumeStore } from './useResumeStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';
import { ErrorBoundary } from './ErrorBoundary';
import { useAutoSave } from './useAutoSave';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';
import './resume-forger.css';

const PersonalInfoForm = lazy(() => import('./sections/PersonalInfoForm'));
const ExperienceForm = lazy(() => import('./sections/ExperienceForm'));
const EducationForm = lazy(() => import('./sections/EducationForm'));
const ProjectsForm = lazy(() => import('./sections/ProjectsForm'));
const SkillsForm = lazy(() => import('./sections/SkillsForm'));
const JobDescriptionForm = lazy(() => import('./sections/JobDescriptionForm'));
const PreviewSection = lazy(() => import('./sections/PreviewSection'));
const GenerateSection = lazy(() => import('./sections/GenerateSection'));
const ImportSection = lazy(() => import('./sections/ImportSection'));
const JobRecommendations = lazy(() => import('./sections/JobRecommendations'));
const VolunteerForm = lazy(() => import('./sections/VolunteerForm'));
const ContentDesignerForm = lazy(() => import('./sections/ContentDesignerForm'));

const StringListForm = lazy(() => import('./sections/StringListForm').then(m => ({ default: m.StringListForm })));
const SectionShuffler = lazy(() => import('./sections/SectionShuffler'));

const SectionWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Suspense fallback={<div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500" /></div>}>
    {children}
  </Suspense>
);

export const ResumeForger: React.FC<{ isDark?: boolean }> = ({ isDark: isDarkProp }) => {
  const { 
    activeSection, 
    setActiveSection, 
    resumeData, 
    setCertifications, 
    setLanguages, 
    setAwards 
  } = useResumeStore();
  const { isDark: isDarkStore } = useSettingsStore(); const accentColor = "var(--accent)";
  const isDark = isDarkProp !== undefined ? isDarkProp : isDarkStore;

  // Initialize hooks
  useAutoSave();
  useKeyboardShortcuts();

  const renderSection = () => {
    switch (activeSection) {
      case 'personal_info': return <SectionWrapper><PersonalInfoForm /></SectionWrapper>;
      case 'experience': return <SectionWrapper><ExperienceForm /></SectionWrapper>;
      case 'education': return <SectionWrapper><EducationForm /></SectionWrapper>;
      case 'projects': return <SectionWrapper><ProjectsForm /></SectionWrapper>;
      case 'skills': return <SectionWrapper><SkillsForm /></SectionWrapper>;
      case 'certifications': return (
        <SectionWrapper>
          <StringListForm 
            title="Certifications" 
            description="Add your professional certifications and licenses." 
            items={resumeData.certifications || []} 
            setItems={setCertifications} 
          />
        </SectionWrapper>
      );
      case 'languages': return (
        <SectionWrapper>
          <StringListForm 
            title="Languages" 
            description="List languages you speak and your proficiency level." 
            items={resumeData.languages || []} 
            setItems={setLanguages} 
          />
        </SectionWrapper>
      );
      case 'awards': return (
        <SectionWrapper>
          <StringListForm 
            title="Awards & Honors" 
            description="Highlight your major awards and academic or professional honors." 
            items={resumeData.awards || []} 
            setItems={setAwards} 
          />
        </SectionWrapper>
      );
      case 'volunteer': return <SectionWrapper><VolunteerForm /></SectionWrapper>;
      case 'shuffler': return <SectionWrapper><SectionShuffler /></SectionWrapper>;
      case 'job_description': return <SectionWrapper><JobDescriptionForm /></SectionWrapper>;
      case 'preview': return <SectionWrapper><PreviewSection /></SectionWrapper>;
      case 'generate': return <SectionWrapper><GenerateSection /></SectionWrapper>;
      case 'import': return <SectionWrapper><ImportSection /></SectionWrapper>;
      case 'designer': return <SectionWrapper><ContentDesignerForm /></SectionWrapper>;
      case 'recommendations': return <SectionWrapper><JobRecommendations /></SectionWrapper>;
      default: return <SectionWrapper><PersonalInfoForm /></SectionWrapper>;
    }
  };

  return (
    <ErrorBoundary>
      <div className="resume-forger-studio flex w-full h-full relative overflow-hidden">
        {/* Ambient background glows */}
        <div className="rf-ambient-glow rf-glow-1" />
        <div className="rf-ambient-glow rf-glow-2" />

        <Toaster position="top-right" theme={isDark ? "dark" : "light"} />
        
        <Sidebar activeSection={activeSection} setActiveSection={setActiveSection as any} />

        <main className="flex-1 overflow-y-auto relative z-10">
          <div className="p-6 lg:p-8 max-w-5xl mx-auto">
            <header className="mb-8">
              <h1 className="text-4xl font-extrabold mb-2 tracking-tight rf-header-title">
                ResumeForger
              </h1>
              <p className="text-sm font-medium text-[var(--text-secondary)] flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                AI-Powered Resume Multi-Agent Pipeline
              </p>
            </header>

            <AnimatePresence mode="wait">
              <motion.div key={activeSection} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                {renderSection()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        <AgentStatusPanel />
      </div>
    </ErrorBoundary>
  );
};

export default ResumeForger;
