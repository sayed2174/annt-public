import React from 'react';
import { FileText, Briefcase, GraduationCap, Code2, Wrench, Sparkles, Wand2, Upload, LayoutPanelLeft, Shield, Globe, Award, HeartHandshake, Layers } from 'lucide-react';
import { cn } from './cn';
import { useResumeStore } from './useResumeStore';
import { useSettingsStore } from '../../stores/settingsStore';

import { SectionType } from './types';

interface SidebarProps { activeSection: string; setActiveSection: (id: SectionType) => void; className?: string; }

export const Sidebar: React.FC<SidebarProps> = ({ activeSection, setActiveSection, className }) => {
  const { generatedResume } = useResumeStore();
  const { isDark } = useSettingsStore();

  const surfaceClass = 'bg-[var(--bg-secondary)] border-[var(--border-subtle)]';
  const textClass = 'text-[var(--text-primary)]';
  const mutedClass = 'text-[var(--text-tertiary)]';

  const menuGroups = [
    {
      title: 'Tools',
      items: [
        { id: 'import', label: 'Import Resume', icon: Upload, isNew: true },
        { id: 'shuffler', label: 'Layout Shuffler', icon: Layers, isNew: true },
        { id: 'designer', label: 'Content Designer', icon: Sparkles, isNew: true },
        { id: 'generate', label: 'AI Generator', icon: Wand2, highlight: true },
      ] as any[],
    },
    {
      title: 'Setup',
      items: [
        { id: 'job_description', label: 'Job Description', icon: Target, isTarget: true },
      ] as any[],
    },
    {
      title: 'Content',
      items: [
        { id: 'personal_info', label: 'Personal Info', icon: FileText },
        { id: 'experience', label: 'Experience', icon: Briefcase },
        { id: 'education', label: 'Education', icon: GraduationCap },
        { id: 'projects', label: 'Projects', icon: Code2 },
        { id: 'skills', label: 'Skills', icon: Wrench },
        { id: 'certifications', label: 'Certifications', icon: Award },
        { id: 'languages', label: 'Languages', icon: Globe },
        { id: 'awards', label: 'Awards', icon: Award },
        { id: 'volunteer', label: 'Volunteer', icon: HeartHandshake },
      ] as any[],
    },
    {
      title: 'Results',
      items: [
        { id: 'recommendations', label: 'Job Recommendations', icon: Globe, isNew: true },
        { id: 'preview', label: 'Preview & Export', icon: LayoutPanelLeft, isResult: true, count: generatedResume ? 1 : 0 },
      ] as any[],
    },
  ];

  function Target(props: any) {
    return <Shield {...props} />;
  }

  return (
    <div className={cn('w-64 flex flex-col h-full border-r shrink-0', surfaceClass, className)}>
      <div className="p-6 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg rf-logo-icon"
            style={{ 
              background: `linear-gradient(135deg, var(--accent), var(--accent-hover))`,
            }}
          >
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className={cn("text-lg font-extrabold tracking-tight", textClass)}>Resume Forger</h1>
            <p className={cn("text-[9px] font-bold uppercase tracking-wider", mutedClass)}>Multi-Agent AI Engine</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-6 px-4 space-y-8 scrollbar-hide">
        {menuGroups.map((group) => (
          <div key={group.title} className="space-y-2">
            <h3 className={cn("text-xs font-semibold uppercase tracking-wider px-3 mb-2", mutedClass)}>{group.title}</h3>
            <nav className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = activeSection === item.id;
                
                return (
                  <button 
                    key={item.id} 
                    onClick={() => setActiveSection(item.id)} 
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group rf-sidebar-btn', 
                      isActive ? (item.highlight ? 'rf-sidebar-btn--highlight' : 'rf-sidebar-btn--active') : 'text-[var(--text-secondary)]'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon 
                        className={cn('w-4 h-4 transition-colors', isActive ? 'text-white' : 'text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]')}
                      />
                      <span className="font-medium">{item.label}</span>
                    </div>
                    {item.isNew && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider rf-new-badge">
                        New
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="p-4 border-t mt-auto border-[var(--border-subtle)]">
        <button
          onClick={() => {
            if (window.confirm("Are you sure you want to clear all resume and job data? This cannot be undone.")) {
              useResumeStore.getState().resetStore();
            }
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 rf-clear-btn"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          Clear All Data
        </button>
      </div>
    </div>
  );
};
