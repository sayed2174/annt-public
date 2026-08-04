import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, MapPin, Plus } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { DragGrid } from '../DragGrid';
import { cn } from '../cn';
import { useSettingsStore } from '../../../stores/settingsStore';
import type { ExperienceEntry } from '../types';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const ExperienceForm: React.FC = () => {
  const { resumeData, addExperience, updateExperience, removeExperience, reorderExperience } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    addExperience({ company: '', title: '', location: '', start_date: '', end_date: '', description: '', technologies: [] });
  };

  const experienceItems = resumeData.experience.map((exp) => ({
    id: exp.id,
    content: editingId === exp.id ? (
      <ExperienceEditor
        experience={exp}
        isDark={isDark}
        onSave={(updates) => { updateExperience(exp.id, updates); setEditingId(null); }}
        onCancel={() => setEditingId(null)}
      />
    ) : (
      <ExperiencePreview experience={exp} isDark={isDark} onEdit={() => setEditingId(exp.id)} />
    ),
  }));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Work Experience</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Add your professional experience. Drag to reorder.</p>
      </motion.div>

      <DragGrid
        items={experienceItems}
        onReorder={(ids) => reorderExperience(ids)}
        onRemove={(id) => removeExperience(id)}
        onEdit={(id) => setEditingId(id)}
        onAdd={handleAdd}
        addLabel="Add Experience"
        emptyState={
          <div className={cn("text-center py-12 rounded-2xl border border-dashed", isDark ? "bg-white/5 border-white/10" : "bg-white border-slate-300 shadow-sm")}>
            <Briefcase className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <p className={isDark ? "text-slate-400" : "text-slate-500"}>No experience entries yet</p>
          </div>
        }
      />
    </div>
  );
};

const ExperiencePreview: React.FC<{ experience: ExperienceEntry; isDark: boolean; onEdit: () => void }> = ({ experience, isDark, onEdit }) => (
  <div onClick={onEdit} className="cursor-pointer">
    <div className="flex items-start justify-between">
      <div>
        <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{experience.title || 'Position Title'}</h3>
        <p className="text-blue-500 text-sm font-medium">{experience.company || 'Company Name'}</p>
      </div>
      <span className="text-xs text-slate-500">{experience.start_date} - {experience.end_date || 'Present'}</span>
    </div>
    {experience.location && (
      <p className={cn("text-sm mt-1 flex items-center gap-1", isDark ? "text-slate-400" : "text-slate-600")}>
        <MapPin className="w-3 h-3" />{experience.location}
      </p>
    )}
    {experience.description && (
      <p className={cn("text-sm mt-3 line-clamp-3", isDark ? "text-slate-300" : "text-slate-700")}>{experience.description}</p>
    )}
    {experience.technologies.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {experience.technologies.map((tech) => (
          <span key={tech} className="px-2 py-0.5 text-xs rounded-md bg-blue-500/20 text-blue-300">{tech}</span>
        ))}
      </div>
    )}
  </div>
);

const ExperienceEditor: React.FC<{
  experience: ExperienceEntry;
  isDark: boolean;
  onSave: (updates: Partial<ExperienceEntry>) => void;
  onCancel: () => void;
}> = ({ experience, isDark, onSave, onCancel }) => {
  const [formData, setFormData] = useState(experience);
  const [techInput, setTechInput] = useState('');

  const handleAddTech = () => {
    if (techInput.trim() && !formData.technologies.includes(techInput.trim())) {
      setFormData({ ...formData, technologies: [...formData.technologies, techInput.trim()] });
      setTechInput('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Job Title</label>
          <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className={getInputClasses(isDark)} placeholder="Senior Developer" />
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Company</label>
          <input type="text" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} className={getInputClasses(isDark)} placeholder="Tech Corp" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Location</label>
          <input type="text" value={formData.location || ''} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className={getInputClasses(isDark)} placeholder="City, State" />
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Start Date</label>
          <input type="text" value={formData.start_date} onChange={(e) => setFormData({ ...formData, start_date: e.target.value })} className={getInputClasses(isDark)} placeholder="YYYY-MM" />
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>End Date</label>
          <input type="text" value={formData.end_date || ''} onChange={(e) => setFormData({ ...formData, end_date: e.target.value })} className={getInputClasses(isDark)} placeholder="YYYY-MM or present" />
        </div>
      </div>
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Description (STAR Method)</label>
        <textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          className={cn(getInputClasses(isDark), 'resize-none')}
          rows={4}
          placeholder="• Situation: Context&#10;• Task: Your responsibility&#10;• Action: What you did&#10;• Result: Quantified outcome"
        />
      </div>
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Technologies</label>
        <div className="flex gap-2">
          <input type="text" value={techInput} onChange={(e) => setTechInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTech())} className={getInputClasses(isDark)} placeholder="Add technology..." />
          <button onClick={handleAddTech} className="px-3 py-2 rounded-lg bg-blue-500/20 text-blue-500 font-bold hover:bg-blue-500/30 transition-colors"><Plus className="w-4 h-4" /></button>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {formData.technologies.map((tech) => (
            <span key={tech} className="px-2 py-1 text-xs rounded-md bg-blue-500/20 text-blue-300 flex items-center gap-1">
              {tech}
              <button onClick={() => setFormData({ ...formData, technologies: formData.technologies.filter((t) => t !== tech) })} className="hover:text-red-400">×</button>
            </span>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
        <button onClick={() => onSave(formData)} className="px-4 py-2 rounded-lg text-sm bg-blue-500 text-white hover:bg-blue-600 transition-colors">Save</button>
      </div>
    </div>
  );
};

export default ExperienceForm;
