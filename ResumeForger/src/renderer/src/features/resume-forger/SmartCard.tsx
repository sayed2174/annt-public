/**
 * SmartCard - Reusable card with glassmorphic effects and animations
 */
import React from 'react';
import { motion } from 'framer-motion';
import { X, Pencil, GripVertical } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';

interface SmartCardProps {
  id: string;
  index: number;
  isDragging?: boolean;
  dragHandleProps?: Record<string, unknown>;
  onRemove?: () => void;
  onEdit?: () => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  glowColor?: string;
}

export const SmartCard: React.FC<SmartCardProps> = ({
  id,
  index,
  isDragging,
  dragHandleProps,
  onRemove,
  onEdit,
  children,
  className,
  style,
  glowColor,
}) => {
  const { isDark } = useSettingsStore();
  const activeGlow = glowColor || `rgba(var(--accent-rgb), ${isDark ? 0.15 : 0.08})`;
  
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: isDragging ? 0.5 : 1, y: 0, scale: isDragging ? 1.02 : 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2, delay: index * 0.05, layout: { duration: 0.2 } }}
      style={{ 
        ...style, 
        boxShadow: isDragging 
          ? `0 20px 40px ${activeGlow}, 0 0 0 1px rgba(var(--accent-rgb), 0.3)` 
          : undefined 
      }}
      className={cn(
        'relative group rf-card rounded-2xl p-5 transition-all duration-300',
        isDragging && 'z-50 ring-2 ring-offset-2',
        isDragging && isDark && 'ring-offset-slate-900',
        isDragging && !isDark && 'ring-offset-white',
        className
      )}
    >
      {dragHandleProps && (
        <div
          {...(dragHandleProps as any)}
          className="rf-card-drag-handle cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-5 h-5 text-slate-500" />
        </div>
      )}

      <div className="rf-card-actions">
        {onEdit && (
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className={cn("p-1.5 rounded-lg transition-colors", isDark ? "bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white" : "bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-900")}
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
        {onRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className={cn("p-1.5 rounded-lg transition-colors", isDark ? "bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-400" : "bg-red-50 hover:bg-red-100 text-red-400")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={cn("rf-card-content", dragHandleProps && 'rf-card-content--with-handle')}>
        {children}
      </div>

      <div
        className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          background: `radial-gradient(600px circle at 50% 50%, ${activeGlow}, transparent 40%)`,
        }}
      />
    </motion.div>
  );
};

export default SmartCard;
