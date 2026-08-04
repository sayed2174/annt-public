import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wrench, Plus, X, Zap, Brain, Terminal, Palette, Globe, Database, Cloud, Code } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';
import type { SkillCategory } from '../types';

const getInputClasses = (_isDark?: boolean) => 'rf-input';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Technical': Terminal, 'Programming': Code, 'Languages': Globe, 'Design': Palette,
  'Soft Skills': Brain, 'Tools': Wrench, 'Cloud': Cloud, 'Database': Database, 'Default': Zap,
};

export const SkillsForm: React.FC = () => {
  const { resumeData, addSkillCategory, updateSkillCategory, removeSkillCategory } = useResumeStore();
  const { isDark } = useSettingsStore();
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const handleAddCategory = () => {
    if (newCategoryName.trim()) {
      addSkillCategory({ category: newCategoryName.trim(), skills: [] });
      setNewCategoryName('');
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-slate-900")}>Skills</h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>Organize your skills by category for better ATS matching</p>
      </motion.div>

      {!isAdding ? (
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => setIsAdding(true)}
          className={cn("w-full py-4 px-6 flex items-center justify-center gap-2 border border-dashed rounded-2xl transition-all duration-300", 
            isDark ? "bg-white/5 border-white/20 text-slate-400 hover:text-white hover:border-blue-500/50" : "bg-white border-slate-300 text-slate-500 hover:text-slate-900 hover:border-blue-500 shadow-sm")}>
          <Plus className="w-5 h-5" /><span>Add Skill Category</span>
        </motion.button>
      ) : (
        <SmartCard id="new-category" index={0}>
          <div className="flex gap-2">
            <input type="text" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()} placeholder="Category name (e.g., Programming Languages)" className={getInputClasses(isDark)} autoFocus />
            <button onClick={handleAddCategory} className="px-4 py-2 rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors">Add</button>
            <button onClick={() => { setIsAdding(false); setNewCategoryName(''); }} className={cn("px-4 py-2 rounded-lg transition-colors", isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900")}>Cancel</button>
          </div>
        </SmartCard>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout">
          {resumeData.skills.map((skillCategory, index) => (
            <motion.div key={skillCategory.category} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ delay: index * 0.05 }}>
              <SkillCategoryCard
                category={skillCategory}
                isDark={isDark}
                isEditing={editingCategory === skillCategory.category}
                onEdit={() => setEditingCategory(skillCategory.category)}
                onSave={(updates) => { updateSkillCategory(skillCategory.category, updates); setEditingCategory(null); }}
                onCancel={() => setEditingCategory(null)}
                onRemove={() => removeSkillCategory(skillCategory.category)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {resumeData.skills.length === 0 && !isAdding && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn("p-4 rounded-xl border", isDark ? "bg-amber-500/10 border-amber-500/20" : "bg-amber-50 border-amber-200")}>
          <p className={cn("text-sm", isDark ? "text-amber-300" : "text-amber-700")}>💡 Tip: Group related skills together (e.g., "Programming Languages", "Frameworks", "Tools") for better ATS keyword matching.</p>
        </motion.div>
      )}
    </div>
  );
};

const SkillCategoryCard: React.FC<{
  category: SkillCategory; isDark: boolean; isEditing: boolean;
  onEdit: () => void; onSave: (updates: Partial<SkillCategory>) => void;
  onCancel: () => void; onRemove: () => void;
}> = ({ category, isDark, isEditing, onEdit, onSave, onCancel, onRemove }) => {
  const [formData, setFormData] = useState(category);
  const [skillInput, setSkillInput] = useState('');
  const Icon = CATEGORY_ICONS[category.category] || CATEGORY_ICONS['Default'];

  const handleAddSkill = () => {
    if (skillInput.trim() && !formData.skills.includes(skillInput.trim())) {
      setFormData({ ...formData, skills: [...formData.skills, skillInput.trim()] });
      setSkillInput('');
    }
  };

  if (isEditing) {
    return (
      <SmartCard id={`skill-${category.category}`} index={0}>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{category.category}</h3>
            <button onClick={onRemove} className={cn("p-1.5 rounded-lg transition-colors", isDark ? "text-slate-400 hover:text-red-400 hover:bg-red-500/10" : "text-slate-500 hover:text-red-600 hover:bg-red-50")}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex gap-2">
            <input type="text" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())} placeholder="Add skill..." className={getInputClasses(isDark)} autoFocus />
            <button onClick={handleAddSkill} className="px-3 py-2 rounded-lg bg-blue-500/20 text-blue-500 font-bold hover:bg-blue-500/30 transition-colors">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {formData.skills.map((skill) => (
              <motion.span key={skill} initial={{ scale: 0 }} animate={{ scale: 1 }} className="px-2 py-1 text-xs rounded-md bg-blue-500/20 text-blue-600 font-medium flex items-center gap-1">
                {skill}
                <button onClick={() => setFormData({ ...formData, skills: formData.skills.filter((s) => s !== skill) })} className="hover:text-red-500">
                  <X className="w-3 h-3" />
                </button>
              </motion.span>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => { setFormData(category); onCancel(); }} className={cn("px-3 py-1.5 rounded-lg text-xs transition-colors", isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900")}>Cancel</button>
            <button onClick={() => onSave(formData)} className="px-3 py-1.5 rounded-lg text-xs bg-blue-500 text-white hover:bg-blue-600 transition-colors font-medium">Save</button>
          </div>
        </div>
      </SmartCard>
    );
  }

  return (
    <SmartCard id={`skill-${category.category}`} index={0} onEdit={onEdit} onRemove={onRemove}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
          <Icon className="w-5 h-5 text-blue-500" />
        </div>
        <div className="flex-1">
          <h3 className={cn("font-semibold", isDark ? "text-white" : "text-slate-900")}>{category.category}</h3>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {category.skills.map((skill) => (
              <span key={skill} className={cn("px-2 py-0.5 text-xs rounded-md font-medium", isDark ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-700")}>
                {skill}
              </span>
            ))}
            {category.skills.length === 0 && <span className={cn("text-xs italic", isDark ? "text-slate-500" : "text-slate-400")}>No skills added</span>}
          </div>
        </div>
      </div>
    </SmartCard>
  );
};

export default SkillsForm;
