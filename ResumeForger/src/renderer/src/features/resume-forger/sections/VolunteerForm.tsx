import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, MapPin, Plus } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { DragGrid } from '../DragGrid';
import { cn } from '../cn';
import { useSettingsStore } from '../../../stores/settingsStore';
import type { ExperienceEntry } from '../types';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

export const VolunteerForm: React.FC = () => {
  const { resumeData, addVolunteer, updateVolunteer, removeVolunteer, reorderVolunteer } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    addVolunteer({ company: '', title: '', location: '', start_date: '', end_date: '', description: '', technologies: [] });
  };

  const volunteerItems = (resumeData.volunteer || []).map((v) => ({
    id: v.id,
    content: editingId === v.id ? (
      <VolunteerEditor
        volunteer={v}
        isDark={isDark}
        onSave={(updates) => { updateVolunteer(v.id, updates); setEditingId(null); }}
        onCancel={() => setEditingId(null)}
      />
    ) : (
      <VolunteerPreview volunteer={v} isDark={isDark} onEdit={() => setEditingId(v.id)} />
    ),
  }));

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Volunteer Experience</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Add your community service and volunteer work. Drag to reorder.</p>
      </motion.div>

      <DragGrid
        items={volunteerItems}
        onReorder={(ids) => reorderVolunteer(ids)}
        onRemove={(id) => removeVolunteer(id)}
        onEdit={(id) => setEditingId(id)}
        onAdd={handleAdd}
        addLabel="Add Volunteer Work"
        emptyState={
          <div className={cn("text-center py-12 rounded-2xl border border-dashed", isDark ? "bg-white/5 border-white/10" : "bg-white border-slate-300 shadow-sm")}>
            <Heart className="w-12 h-12 text-blue-400 mx-auto mb-4" />
            <p className={isDark ? "text-slate-400" : "text-slate-500"}>No volunteer entries yet</p>
          </div>
        }
      />
    </div>
  );
};

const VolunteerPreview: React.FC<{ volunteer: ExperienceEntry; isDark: boolean; onEdit: () => void }> = ({ volunteer, isDark, onEdit }) => (
  <div onClick={onEdit} className="cursor-pointer">
    <div className="flex items-start justify-between">
      <div>
        <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{volunteer.title || 'Role'}</h3>
        <p className="text-blue-500 text-sm font-medium">{volunteer.company || 'Organization'}</p>
      </div>
      <span className="text-xs text-slate-500">{volunteer.start_date} - {volunteer.end_date || 'Present'}</span>
    </div>
    {volunteer.location && (
      <p className={cn("text-sm mt-1 flex items-center gap-1", isDark ? "text-slate-400" : "text-slate-600")}>
        <MapPin className="w-3 h-3" />{volunteer.location}
      </p>
    )}
    {volunteer.description && (
      <p className={cn("text-sm mt-3 line-clamp-3", isDark ? "text-slate-300" : "text-slate-700")}>{volunteer.description}</p>
    )}
  </div>
);

const VolunteerEditor: React.FC<{
  volunteer: ExperienceEntry;
  isDark: boolean;
  onSave: (updates: Partial<ExperienceEntry>) => void;
  onCancel: () => void;
}> = ({ volunteer, isDark, onSave, onCancel }) => {
  const [formData, setFormData] = useState(volunteer);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Role Title</label>
          <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className={getInputClasses(isDark)} placeholder="Volunteer Coordinator" />
        </div>
        <div>
          <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Organization</label>
          <input type="text" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} className={getInputClasses(isDark)} placeholder="Non-profit Organization" />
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
        <label className={cn("text-xs mb-1 block font-medium", isDark ? "text-slate-400" : "text-slate-600")}>Impact Description</label>
        <textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          className={cn(getInputClasses(isDark), 'resize-none')}
          rows={4}
          placeholder="Describe your contributions and the impact you made..."
        />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
        <button onClick={() => onSave(formData)} className="px-4 py-2 rounded-lg text-sm bg-blue-500 text-white hover:bg-blue-600 transition-colors">Save</button>
      </div>
    </div>
  );
};

export default VolunteerForm;
