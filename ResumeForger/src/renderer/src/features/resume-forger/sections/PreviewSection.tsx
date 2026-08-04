import React, { useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, Download, Printer, FileJson, CheckCircle2, Mail, Phone, MapPin, Linkedin, Globe, Briefcase, GraduationCap, FolderGit2, Wrench, Award, ExternalLink, FileText, Palette, ChevronDown, Loader2 } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';
import { exportAsJSON, exportAsMarkdown, copyToClipboard } from '../export';
import { invoke } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';
import { toast } from 'sonner';
import { API_URL } from '../../../services/apiClient';

const RF_PREFIX = '/rf/api/v1';

const TEMPLATES = [
  { id: 'modern', name: 'Modern Professional', description: 'Clean, contemporary design' },
  { id: 'modern_photo', name: 'Modern (with Photo)', description: 'Modern design with profile picture' },
  { id: 'elegant_photo', name: 'Elegant Photo', description: 'Corporate layout with headshot' },
  { id: 'classic', name: 'Classic Traditional', description: 'Timeless formal layout' },
  { id: 'minimal', name: 'Minimalist', description: 'Simple whitespace-focused' },
  { id: 'technical', name: 'Technical', description: 'Optimized for tech roles' },
  { id: 'creative', name: 'Creative Bold', description: 'Indigo-purple gradient heading' },
  { id: 'executive', name: 'Executive Leadership', description: 'Elegant Georgia font, gold accents' },
];

export const PreviewSection: React.FC = () => {
  const { resumeData, lastOptimizationMetadata } = useResumeStore();
  const { isDark } = useSettingsStore();
  const resumeRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('modern');
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'markdown' | 'json'>('preview');

  // displayData always points to resumeData to enable live editing
  const displayData = resumeData;

  const { personal_info, experience, education, projects, skills, certifications } = displayData;

  const handleExportPDF = useCallback(async () => {
    setIsExporting(true);
    try {
      const isServerless = localStorage.getItem('RESUME_AGENT_MODE') === 'serverless' || true;
      if (isServerless) {
        const { downloadServerlessResumePDF } = await import('../../../services/serverlessResumeEngine');
        await downloadServerlessResumePDF(resumeData as any, undefined, { template: selectedTemplate });
        toast.success('PDF export completed');
        return;
      }

      const response = await fetch(`${API_URL}${RF_PREFIX}/resume/export/pdf?template=${selectedTemplate}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resumeData),
      });

      if (!response.ok) throw new Error('PDF generation failed');

      const isTauri = typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__;
      const defaultFilename = `resume-${(personal_info.full_name || 'untitled').replace(/\s+/g, '-').toLowerCase()}.pdf`;

      if (isTauri) {
        const filePath = await save({
          filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
          defaultPath: defaultFilename,
        });

        if (filePath) {
          const arrayBuffer = await response.arrayBuffer();
          const uint8Array = new Uint8Array(arrayBuffer);
          await invoke('fs_write_binary_file', { path: filePath, data: Array.from(uint8Array) });
          toast.success('PDF saved successfully');
        }
      } else {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = defaultFilename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('PDF downloaded');
      }
    } catch (error: any) {
      console.error(error);
      toast.error(`PDF export failed: ${error?.message || error}`);
    } finally {
      setIsExporting(false);
    }
  }, [resumeData, selectedTemplate, personal_info.full_name]);

  const handlePrint = async () => {
    try {
      const { downloadServerlessResumePDF } = await import('../../../services/serverlessResumeEngine');
      await downloadServerlessResumePDF(resumeData as any, undefined, { template: selectedTemplate });
    } catch {
      window.print();
    }
  };


  const hasContent = personal_info.full_name || experience.length > 0 || education.length > 0;
 
  if (!hasContent) {
    return (
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h2 className="text-2xl font-bold mb-2 text-[var(--text-primary)]">Preview</h2>
          <p className="text-[var(--text-secondary)]">View and export your resume</p>
        </motion.div>
        <div className="text-center py-20 rounded-2xl border border-dashed">
          <Eye className="w-16 h-16 mx-auto mb-4 text-[var(--accent)] opacity-85" />
          <p className="text-lg font-bold text-[var(--text-primary)]">No content to preview yet</p>
          <p className="text-[var(--text-secondary)] text-sm mt-2">Fill in your personal info, experience, and other sections first</p>
        </div>
      </div>
    );
  }
 
  const markdownContent = exportAsMarkdown(displayData);
 
  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold mb-2 text-[var(--text-primary)]">Preview & Export</h2>
          <p className="text-[var(--text-secondary)]">Review your resume and export in multiple formats</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button onClick={() => setShowTemplateMenu(!showTemplateMenu)} className="px-4 py-2 rounded-xl flex items-center gap-2 rf-btn rf-btn-secondary text-sm">
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline capitalize font-medium">{selectedTemplate}</span>
              <ChevronDown className="w-4 h-4" />
            </button>
            <AnimatePresence>
              {showTemplateMenu && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} 
                  animate={{ opacity: 1, y: 0 }} 
                  exit={{ opacity: 0, y: 10 }} 
                  className="rf-dropdown-menu"
                >
                  {TEMPLATES.map((template) => (
                    <button 
                      key={template.id} 
                      onClick={() => { setSelectedTemplate(template.id); setShowTemplateMenu(false); }} 
                      className={cn(
                        'rf-dropdown-item', 
                        selectedTemplate === template.id && 'rf-dropdown-item--active'
                      )}
                    >
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{template.name}</p>
                      <p className="text-xs text-[var(--text-tertiary)]">{template.description}</p>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
 
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={handlePrint} className="px-4 py-2 rounded-xl rf-btn rf-btn-secondary text-sm"><Printer className="w-4 h-4" /></motion.button>
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => exportAsJSON(displayData)} className="px-4 py-2 rounded-xl rf-btn rf-btn-secondary text-sm"><FileJson className="w-4 h-4" /></motion.button>
          
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={handleExportPDF} disabled={isExporting} className="px-4 py-2 rounded-xl flex items-center gap-2 rf-btn rf-btn-primary text-sm font-semibold disabled:opacity-50">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Export PDF
          </motion.button>
        </div>
      </motion.div>
 
      <div className="flex gap-2 p-1 rounded-xl w-fit bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
        {[{ id: 'preview', label: 'Preview', icon: Eye }, { id: 'markdown', label: 'Markdown', icon: FileText }, { id: 'json', label: 'JSON', icon: FileJson }].map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={cn('px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-all', activeTab === tab.id ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]')}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {lastOptimizationMetadata && (
        <SmartCard id="ats-score" index={0}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center', lastOptimizationMetadata.ats_score >= 90 ? 'bg-[var(--success-muted)] text-[var(--success)]' : 'bg-[var(--warning-muted)] text-[var(--warning)]')}>
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-[var(--text-primary)]">AI-Optimized Resume</h3>
                <p className="text-sm text-[var(--text-secondary)]">Generated with {lastOptimizationMetadata.refinement_loops} refinement loop{lastOptimizationMetadata.refinement_loops !== 1 ? 's' : ''}</p>
              </div>
            </div>
            <div className="text-right">
              <span className={cn('text-2xl font-bold', lastOptimizationMetadata.ats_score >= 90 ? 'text-[var(--success)]' : 'text-[var(--warning)]')}>{lastOptimizationMetadata.ats_score}%</span>
              <p className="text-xs text-[var(--text-tertiary)]">ATS Score</p>
            </div>
          </div>
        </SmartCard>
      )}

      <AnimatePresence mode="wait">
        {activeTab === 'preview' && (
          <motion.div key="preview" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <ResumePreview ref={resumeRef} data={displayData} atsScore={lastOptimizationMetadata?.ats_score} template={selectedTemplate} />
          </motion.div>
        )}
        {activeTab === 'markdown' && (
          <motion.div key="markdown" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <SmartCard id="markdown-view" index={0}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-[var(--text-primary)]">Markdown Format</h3>
                <button onClick={() => copyToClipboard(markdownContent)} className="text-sm text-[var(--accent)] hover:opacity-80 font-bold transition-opacity">Copy to Clipboard</button>
              </div>
              <pre className="p-4 rounded-xl overflow-x-auto text-sm font-mono bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-subtle)]">{markdownContent}</pre>
            </SmartCard>
          </motion.div>
        )}
        {activeTab === 'json' && (
          <motion.div key="json" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
            <SmartCard id="json-view" index={0}>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-[var(--text-primary)]">JSON Format</h3>
                <button onClick={() => copyToClipboard(JSON.stringify(displayData, null, 2))} className="text-sm text-[var(--accent)] hover:opacity-80 font-bold transition-opacity">Copy to Clipboard</button>
              </div>
              <pre className="p-4 rounded-xl overflow-x-auto text-sm font-mono max-h-96 overflow-y-auto bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-subtle)]">{JSON.stringify(displayData, null, 2)}</pre>
            </SmartCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ResumePreview = React.forwardRef<HTMLDivElement, { data: any; atsScore?: number; template: string }>(({ data, atsScore, template }, ref) => {
  const { personal_info, experience, education, projects, skills, certifications } = data;

  const templateStyles = React.useMemo(() => {
    switch (template) {
      case 'classic':
        return {
          fontFamily: "'Times New Roman', Times, serif",
          fontSize: '11pt',
          color: '#000000',
          headerClass: 'text-center border-b border-black pb-4 mb-6',
          nameClass: 'text-2xl font-bold uppercase tracking-wider',
          contactClass: 'text-sm mt-2 flex justify-center gap-4 flex-wrap text-slate-700',
          sectionTitleClass: 'text-sm font-bold uppercase border-b border-black mb-4 pb-0.5 tracking-wide',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-bold text-[11pt]',
          itemSubtitleClass: 'italic text-slate-700',
          descriptionClass: 'mt-2 text-sm text-slate-900',
          skillsContainer: 'space-y-1',
          skillItemClass: 'text-sm text-slate-800',
          itemWrapperClass: 'mb-4',
          preStyle: 'font-serif'
        };
      case 'minimal':
        return {
          fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
          fontSize: '10pt',
          color: '#333333',
          headerClass: 'mb-6',
          nameClass: 'text-3xl font-light tracking-tight text-black',
          contactClass: 'text-xs text-slate-500 mt-2 flex gap-4 flex-wrap',
          sectionTitleClass: 'text-xs font-semibold text-black uppercase tracking-widest border-none mb-3 pb-0',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-semibold text-black',
          itemSubtitleClass: 'text-slate-650',
          descriptionClass: 'mt-1 text-sm text-slate-600',
          skillsContainer: 'flex flex-wrap gap-2',
          skillItemClass: 'px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded-full',
          itemWrapperClass: 'mb-6',
          preStyle: 'font-sans'
        };
      case 'technical':
        return {
          fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
          fontSize: '9.5pt',
          color: '#212529',
          headerClass: 'bg-slate-50 p-4 border-l-4 border-slate-700 mb-6',
          nameClass: 'text-2xl font-bold text-slate-900',
          contactClass: 'text-xs text-slate-500 mt-2 flex gap-4 flex-wrap',
          sectionTitleClass: 'text-xs font-bold text-slate-800 bg-slate-100 px-3 py-1.5 rounded mb-3 border-none',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-bold text-slate-900',
          itemSubtitleClass: 'text-slate-700',
          descriptionClass: 'mt-2 text-xs text-slate-700 border-l-2 border-slate-200 pl-3',
          skillsContainer: 'grid grid-cols-2 sm:grid-cols-3 gap-2',
          skillItemClass: 'bg-slate-50 p-2 rounded border border-slate-100 text-xs',
          itemWrapperClass: 'mb-4 pl-2',
          preStyle: 'font-mono'
        };
      case 'creative':
        return {
          fontFamily: "'Outfit', 'Helvetica Neue', Arial, sans-serif",
          fontSize: '10pt',
          color: '#1e1b4b',
          headerClass: 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white p-8 rounded-t-xl mb-6 relative overflow-hidden',
          nameClass: 'text-4xl font-extrabold tracking-tight text-white',
          contactClass: 'text-xs text-indigo-100 mt-3 flex gap-4 flex-wrap',
          sectionTitleClass: 'text-sm font-extrabold uppercase tracking-widest text-indigo-600 border-b-2 border-indigo-100 pb-1 mb-4',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-extrabold text-indigo-950 text-base',
          itemSubtitleClass: 'font-semibold text-purple-700',
          descriptionClass: 'mt-2 text-sm text-indigo-900/80',
          skillsContainer: 'flex flex-wrap gap-2',
          skillItemClass: 'px-2.5 py-1 text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg font-medium',
          itemWrapperClass: 'mb-6',
          preStyle: 'font-sans'
        };
      case 'executive':
        return {
          fontFamily: "Georgia, serif",
          fontSize: '10.5pt',
          color: '#0f172a',
          headerClass: 'border-b-4 double border-amber-600 pb-6 mb-6 text-center',
          nameClass: 'text-3xl font-serif font-black uppercase tracking-wider text-slate-900',
          contactClass: 'text-xs text-slate-500 mt-2.5 flex justify-center gap-4 flex-wrap font-sans uppercase tracking-widest font-semibold',
          sectionTitleClass: 'text-xs font-bold font-sans uppercase tracking-widest border-b border-amber-600 pb-1 mb-4 text-amber-700',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-bold text-slate-900 text-base font-serif',
          itemSubtitleClass: 'italic text-slate-700 font-serif',
          descriptionClass: 'mt-2 text-sm text-slate-800 leading-relaxed text-justify',
          skillsContainer: 'grid grid-cols-2 gap-2 text-sm',
          skillItemClass: 'border-l-2 border-amber-600 pl-2 py-0.5 text-slate-700',
          itemWrapperClass: 'mb-5',
          preStyle: 'font-serif'
        };
      case 'modern_photo':
      case 'elegant_photo':
        return {
          fontFamily: template === 'elegant_photo' ? "Georgia, serif" : "'Helvetica Neue', Helvetica, Arial, sans-serif",
          fontSize: '10pt',
          color: '#2c3e50',
          headerClass: 'border-b-2 border-slate-200 pb-4 mb-6 flex items-center gap-6',
          nameClass: 'text-3xl font-bold text-slate-900',
          contactClass: 'text-xs text-slate-500 mt-2 flex gap-4 flex-wrap',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-4 text-slate-800',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-bold text-slate-900',
          itemSubtitleClass: 'font-medium text-slate-700',
          descriptionClass: 'mt-2 text-sm text-slate-600',
          skillsContainer: 'flex flex-wrap gap-1.5',
          skillItemClass: 'px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded',
          itemWrapperClass: 'mb-4',
          preStyle: 'font-sans'
        };
      case 'modern':
      default:
        return {
          fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
          fontSize: '10pt',
          color: '#2c3e50',
          headerClass: 'border-b-2 border-slate-200 pb-4 mb-6',
          nameClass: 'text-3xl font-bold text-slate-950',
          contactClass: 'text-xs text-slate-500 mt-2 flex gap-4 flex-wrap',
          sectionTitleClass: 'text-sm font-bold uppercase tracking-wider border-b border-slate-200 pb-1 mb-4 text-slate-800',
          itemHeaderClass: 'flex justify-between items-baseline',
          itemTitleClass: 'font-bold text-slate-900',
          itemSubtitleClass: 'font-medium text-slate-700',
          descriptionClass: 'mt-2 text-sm text-slate-600',
          skillsContainer: 'flex flex-wrap gap-1.5',
          skillItemClass: 'px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded',
          itemWrapperClass: 'mb-4',
          preStyle: 'font-sans'
        };
    }
  }, [template]);

  return (
    <div 
      ref={ref} 
      className={cn('bg-white', 'rounded-xl overflow-hidden', 'shadow-2xl', 'print:shadow-none print:rounded-none text-slate-900')}
      style={{ fontFamily: templateStyles.fontFamily, color: templateStyles.color, fontSize: templateStyles.fontSize }}
    >
      <div className={templateStyles.headerClass}>
        {personal_info.photo_base64 && (template === 'modern_photo' || template === 'elegant_photo') && (
          <div className="flex-shrink-0">
            <img 
              src={personal_info.photo_base64} 
              alt={personal_info.full_name} 
              className={cn(
                "object-cover border shadow-sm",
                template === 'elegant_photo' ? "w-24 h-24 rounded-lg border-slate-300" : "w-24 h-24 rounded-full border-slate-200"
              )}
            />
          </div>
        )}
        <div className="flex-grow">
          <h1 className={templateStyles.nameClass}>{personal_info.full_name || 'Your Name'}</h1>
          {personal_info.summary && <p className="mt-3 text-slate-600 leading-relaxed italic">{personal_info.summary}</p>}
          <div className={templateStyles.contactClass}>
            {personal_info.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{personal_info.email}</span>}
            {personal_info.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{personal_info.phone}</span>}
            {personal_info.location && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{personal_info.location}</span>}
            {personal_info.linkedin && <a href={personal_info.linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-600 hover:underline"><Linkedin className="w-3.5 h-3.5" />LinkedIn</a>}
            {personal_info.portfolio && <a href={personal_info.portfolio} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-600 hover:underline"><Globe className="w-3.5 h-3.5" />Portfolio</a>}
          </div>
        </div>
      </div>
      <div className="p-8 space-y-6">
        {experience.length > 0 && (
          <section>
            <h2 className={templateStyles.sectionTitleClass}><Briefcase className="w-4 h-4 inline mr-2 align-text-bottom" />Experience</h2>
            <div className="space-y-4">
              {experience.map((exp: any) => (
                <div key={exp.id} className={templateStyles.itemWrapperClass}>
                  <div className={templateStyles.itemHeaderClass}>
                    <div>
                      <h3 className={templateStyles.itemTitleClass}>{exp.title}</h3>
                      <p className={templateStyles.itemSubtitleClass}>{exp.company}</p>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">{exp.start_date} – {exp.end_date || 'Present'}</span>
                  </div>
                  {exp.location && <p className="text-xs text-slate-400 mt-0.5">{exp.location}</p>}
                  {exp.description && <div className={templateStyles.descriptionClass + " whitespace-pre-line"}>{exp.description}</div>}
                  {exp.technologies && exp.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {exp.technologies.map((tech: string) => (
                        <span key={tech} className="px-2 py-0.5 text-xs bg-slate-50 border border-slate-100 text-slate-500 rounded">{tech}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        {education.length > 0 && (
          <section>
            <h2 className={templateStyles.sectionTitleClass}><GraduationCap className="w-4 h-4 inline mr-2 align-text-bottom" />Education</h2>
            <div className="space-y-3">
              {education.map((edu: any) => (
                <div key={edu.id} className={templateStyles.itemHeaderClass + " " + templateStyles.itemWrapperClass}>
                  <div>
                    <h3 className={templateStyles.itemTitleClass}>{edu.institution}</h3>
                    <p className={templateStyles.itemSubtitleClass}>{edu.degree}{edu.field && `, ${edu.field}`}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 font-medium">
                      {edu.start_date ? `${edu.start_date} – ${edu.end_date || 'Present'}` : edu.graduation_date}
                    </span>
                    {edu.gpa && <p className="text-xs text-slate-500 mt-0.5">GPA: {typeof edu.gpa === 'number' ? edu.gpa.toFixed(2) : edu.gpa}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {projects.length > 0 && (
          <section>
            <h2 className={templateStyles.sectionTitleClass}><FolderGit2 className="w-4 h-4 inline mr-2 align-text-bottom" />Projects</h2>
            <div className="space-y-3">
              {projects.map((proj: any) => (
                <div key={proj.id} className={templateStyles.itemWrapperClass}>
                  <div className="flex items-center gap-2">
                    <h3 className={templateStyles.itemTitleClass}>{proj.name}</h3>
                    {proj.link && <a href={proj.link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-750"><ExternalLink className="w-3.5 h-3.5" /></a>}
                  </div>
                  {proj.description && <p className={templateStyles.descriptionClass}>{proj.description}</p>}
                  {proj.technologies && proj.technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {proj.technologies.map((tech: string) => (
                        <span key={tech} className="px-2 py-0.5 text-xs bg-slate-50 border border-slate-100 text-slate-500 rounded">{tech}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        {skills.length > 0 && (
          <section>
            <h2 className={templateStyles.sectionTitleClass}><Wrench className="w-4 h-4 inline mr-2 align-text-bottom" />Skills</h2>
            <div className={templateStyles.skillsContainer}>
              {skills.map((skillCategory: any) => (
                <div key={skillCategory.category} className={templateStyles.skillItemClass}>
                  <span className="font-bold text-slate-700">{skillCategory.category}: </span>
                  <span className="text-slate-600">{skillCategory.skills.join(', ')}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {certifications && certifications.length > 0 && (
          <section>
            <h2 className={templateStyles.sectionTitleClass}><Award className="w-4 h-4 inline mr-2 align-text-bottom" />Certifications</h2>
            <ul className="list-disc list-inside text-sm text-slate-600">
              {certifications.map((cert: string, idx: number) => <li key={idx} className="mb-0.5">{cert}</li>)}
            </ul>
          </section>
        )}
      </div>
      {atsScore && (
        <div className="absolute top-4 right-4 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-bold print:hidden">ATS: {atsScore}%</div>
      )}
      <style>{`@media print {
        @page {
          size: A4;
          margin: 10mm 12mm;
          @top-left { content: ""; }
          @top-right { content: ""; }
          @bottom-left { content: ""; }
          @bottom-right { content: ""; }
        }
        body { background: white !important; }
        header, footer, .no-print { display: none !important; }
      }`}</style>

    </div>
  );
});

ResumePreview.displayName = 'ResumePreview';

export default PreviewSection;
