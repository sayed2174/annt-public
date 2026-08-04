import React, { useState } from 'react';
import { motion, Reorder, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, GripVertical, CheckCircle } from 'lucide-react';
import { useResumeStore } from '../useResumeStore';
import { useSettingsStore } from '../../../stores/settingsStore';
import { SmartCard } from '../SmartCard';
import { cn } from '../cn';

interface StringListFormProps {
  title: string;
  description: string;
  items: string[];
  setItems: (items: string[]) => void;
  placeholder?: string;
  icon?: React.ReactNode;
}

export const StringListForm: React.FC<StringListFormProps> = ({ title, description, items, setItems, placeholder, icon }) => {
  const { isDark } = useSettingsStore();
  const [newItem, setNewItem] = useState('');

  const handleAdd = () => {
    if (newItem.trim()) {
      setItems([...items, newItem.trim()]);
      setNewItem('');
    }
  };

  const handleRemove = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h2 className={cn("text-2xl font-bold mb-2 flex items-center gap-2", isDark ? "text-white" : "text-slate-900")}>
          {icon} {title}
        </h2>
        <p className={isDark ? "text-slate-400" : "text-slate-600"}>{description}</p>
      </motion.div>

      <SmartCard id={`list-${title.toLowerCase()}`} index={0}>
        <div className="space-y-4">
          <div className="flex gap-2">
            <input 
              type="text" 
              value={newItem} 
              onChange={(e) => setNewItem(e.target.value)} 
              onKeyDown={handleKeyDown}
              placeholder={placeholder || "Add new item..."} 
              className="flex-1 rf-input" 
            />
            <button 
              onClick={handleAdd}
              disabled={!newItem.trim()}
              className="px-6 py-3 rounded-xl rf-btn rf-btn-primary font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Plus className="w-5 h-5" /> Add
            </button>
          </div>

          <div className="pt-4">
            <AnimatePresence>
              {items.length === 0 ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn("text-center py-8 rounded-xl border border-dashed", isDark ? "border-slate-800 text-slate-500" : "border-slate-200 text-slate-400")}>
                  No items added yet.
                </motion.div>
              ) : (
                <Reorder.Group axis="y" values={items} onReorder={setItems} className="space-y-2">
                  {items.map((item, index) => (
                    <Reorder.Item key={item + index} value={item} className={cn("flex items-center gap-3 p-3 rounded-xl border bg-opacity-50", isDark ? "bg-slate-800 border-slate-700" : "bg-slate-50 border-slate-200")}>
                      <GripVertical className={cn("w-5 h-5 cursor-grab active:cursor-grabbing", isDark ? "text-slate-600" : "text-slate-400")} />
                      <div className={cn("flex-1 font-medium", isDark ? "text-slate-200" : "text-slate-800")}>{item}</div>
                      <button onClick={() => handleRemove(index)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              )}
            </AnimatePresence>
          </div>
        </div>
      </SmartCard>
    </div>
  );
};
