import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { GraduationCap, School, Calendar, Award, BookOpen } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { DragGrid } from '../DragGrid';
import { cn } from '../cn';
import type { EducationEntry } from '../types';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const EducationForm: React.FC = () => {
  const { resumeData, addEducation, updateEducation, removeEducation } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => addEducation({ institution: '', degree: '', field: '', start_date: '', end_date: '', graduation_date: '', gpa: undefined });

  const educationItems = resumeData.education.map((edu) => ({
    id: edu.id,
    content: editingId === edu.id ? (
      <EducationEditor education={edu} isDark={isDark} onSave={(updates) => { updateEducation(edu.id, updates); setEditingId(null); }} onCancel={() => setEditingId(null)} />
    ) : (
      <EducationPreview education={edu} isDark={isDark} onEdit={() => setEditingId(edu.id)} />
    ),
  }));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Education</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Add your academic background and credentials</p>
      </motion.div>
      <DragGrid items={educationItems} onReorder={() => {}} onRemove={(id) => removeEducation(id)} onEdit={(id) => setEditingId(id)} onAdd={handleAdd} addLabel="Add Education"
        emptyState={<div className={cn("text-center py-12 rounded-2xl border border-dashed", isDark ? "bg-white/5 border-white/10" : "bg-white border-slate-300 shadow-sm")}><GraduationCap className={cn("w-12 h-12 mx-auto mb-4", isDark ? "text-slate-600" : "text-slate-400")} /><p className={isDark ? "text-slate-400" : "text-slate-500"}>No education entries yet</p></div>} />
    </div>
  );
};

const EducationPreview: React.FC<{ education: EducationEntry; isDark: boolean; onEdit: () => void }> = ({ education, isDark, onEdit }) => (
  <div onClick={onEdit} className="cursor-pointer">
    <div className="flex items-start justify-between">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
          <School className="w-5 h-5 text-purple-500" />
        </div>
        <div>
          <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{education.institution || 'Institution Name'}</h3>
          <p className="text-purple-500 text-sm font-medium">{education.degree || 'Degree'}{education.field && ` in ${education.field}`}</p>
        </div>
      </div>
      <div className="text-right">
        {(education.start_date || education.graduation_date) && (
          <span className={cn("text-xs flex items-center gap-1", isDark ? "text-slate-500" : "text-slate-500")}>
            <Calendar className="w-3 h-3" />
            {education.start_date ? `${education.start_date} - ${education.end_date || 'Present'}` : education.graduation_date}
          </span>
        )}
        {education.gpa && <p className="text-xs text-blue-500 mt-1 font-medium">GPA: {education.gpa.toFixed(2)}</p>}
      </div>
    </div>
  </div>
);

const EducationEditor: React.FC<{ education: EducationEntry; isDark: boolean; onSave: (updates: Partial<EducationEntry>) => void; onCancel: () => void }> = ({ education, isDark, onSave, onCancel }) => {
  const [formData, setFormData] = useState(education);
  return (
    <div className="space-y-4">
      <div>
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Institution</label>
        <div className="relative"><School className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.institution} onChange={(e) => setFormData({ ...formData, institution: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="University Name" /></div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Degree</label>
          <div className="relative"><Award className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.degree} onChange={(e) => setFormData({ ...formData, degree: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="Bachelor of Science" /></div>
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Field of Study</label>
          <div className="relative"><BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.field || ''} onChange={(e) => setFormData({ ...formData, field: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="Computer Science" /></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Start Date</label>
          <div className="relative"><Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.start_date || ''} onChange={(e) => setFormData({ ...formData, start_date: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="YYYY-MM" /></div>
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>End Date</label>
          <div className="relative"><Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.end_date || ''} onChange={(e) => setFormData({ ...formData, end_date: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="YYYY-MM or Present" /></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Graduation Date (Optional)</label>
          <div className="relative"><Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" /><input type="text" value={formData.graduation_date || ''} onChange={(e) => setFormData({ ...formData, graduation_date: e.target.value })} className={cn(getInputClasses(isDark), 'pl-10')} placeholder="YYYY-MM" /></div>
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>GPA (Optional)</label>
          <input type="number" step="0.01" min="0" max="4" value={formData.gpa || ''} onChange={(e) => setFormData({ ...formData, gpa: e.target.value ? parseFloat(e.target.value) : undefined })} className={getInputClasses(isDark)} placeholder="3.50" />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
        <button onClick={() => onSave(formData)} className="px-4 py-2 rounded-lg text-sm bg-blue-500 text-white hover:bg-blue-600 transition-colors">Save</button>
      </div>
    </div>
  );
};

export default EducationForm;
