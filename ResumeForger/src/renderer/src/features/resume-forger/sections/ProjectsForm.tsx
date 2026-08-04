import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FolderGit2, Link2, Code2, ExternalLink, Plus, X } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { DragGrid } from '../DragGrid';
import { cn } from '../cn';
import type { ProjectEntry } from '../types';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const ProjectsForm: React.FC = () => {
  const { resumeData, addProject, updateProject, removeProject, reorderProjects } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => addProject({ name: '', description: '', technologies: [], link: '' });

  const projectItems = resumeData.projects.map((proj) => ({
    id: proj.id,
    content: editingId === proj.id ? (
      <ProjectEditor project={proj} isDark={isDark} onSave={(updates) => { updateProject(proj.id, updates); setEditingId(null); }} onCancel={() => setEditingId(null)} />
    ) : (
      <ProjectPreview project={proj} isDark={isDark} onEdit={() => setEditingId(proj.id)} />
    ),
  }));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Projects</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Showcase your portfolio and side projects</p>
      </motion.div>
      <DragGrid items={projectItems} onReorder={(ids) => reorderProjects(ids)} onRemove={(id) => removeProject(id)} onEdit={(id) => setEditingId(id)} onAdd={handleAdd} addLabel="Add Project"
        emptyState={<div className={cn("text-center py-12 rounded-2xl border border-dashed", isDark ? "bg-white/5 border-white/10" : "bg-white border-slate-300 shadow-sm")}><FolderGit2 className={cn("w-12 h-12 mx-auto mb-4", isDark ? "text-slate-600" : "text-slate-400")} /><p className={isDark ? "text-slate-400" : "text-slate-500"}>No projects added yet</p></div>} />
    </div>
  );
};

const ProjectPreview: React.FC<{ project: ProjectEntry; isDark: boolean; onEdit: () => void }> = ({ project, isDark, onEdit }) => (
  <div onClick={onEdit} className="cursor-pointer">
    <div className="flex items-center gap-2">
      <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{project.name || 'Project Name'}</h3>
      {project.link && <a href={project.link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-500 hover:text-blue-600"><ExternalLink className="w-4 h-4" /></a>}
    </div>
    {project.description && <p className={cn("text-sm mt-2 line-clamp-2", isDark ? "text-slate-300" : "text-slate-700")}>{project.description}</p>}
    {project.technologies.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {project.technologies.map((tech) => <span key={tech} className="px-2 py-0.5 text-xs rounded-md bg-emerald-500/20 text-emerald-600 font-medium">{tech}</span>)}
      </div>
    )}
  </div>
);

const ProjectEditor: React.FC<{ project: ProjectEntry; isDark: boolean; onSave: (updates: Partial<ProjectEntry>) => void; onCancel: () => void }> = ({ project, isDark, onSave, onCancel }) => {
  const [formData, setFormData] = useState(project);
  const [techInput, setTechInput] = useState('');

  const handleAddTech = () => {
    if (techInput.trim() && !formData.technologies.includes(techInput.trim())) {
      setFormData({ ...formData, technologies: [...formData.technologies, techInput.trim()] });
      setTechInput('');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Project Name</label>
        <div className="relative"><FolderGit2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="E-commerce Platform" /></div>
      </div>
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Project URL</label>
        <div className="relative"><Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="url" value={formData.link || ''} onChange={(e) => setFormData({ ...formData, link: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="https://github.com/username/project" /></div>
      </div>
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Description</label>
        <div className="relative"><Code2 className="absolute left-3 top-3 w-4 h-4 text-slate-500" /><textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10 resize-none')} rows={3} placeholder="Describe the project..." /></div>
      </div>
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Technologies</label>
        <div className="flex gap-2">
          <input type="text" value={techInput} onChange={(e) => setTechInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTech())} className={getInputClasses(isDark)} placeholder="React, Node.js..." />
          <button onClick={handleAddTech} className="px-3 py-2 rounded-lg bg-emerald-500/20 text-emerald-600 font-bold hover:bg-emerald-500/30 transition-colors"><Plus className="w-4 h-4" /></button>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {formData.technologies.map((tech) => (
            <span key={tech} className="px-2 py-1 text-xs rounded-md bg-emerald-500/20 text-emerald-600 font-medium flex items-center gap-1">
              {tech}<button onClick={() => setFormData({ ...formData, technologies: formData.technologies.filter((t) => t !== tech) })} className="hover:text-red-500"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
        <button onClick={() => onSave(formData)} className="px-4 py-2 rounded-lg text-sm bg-emerald-500 text-white hover:bg-emerald-600 transition-colors">Save</button>
      </div>
    </div>
  );
};

export default ProjectsForm;
