/**
 * DragGrid - Sortable grid with drag-and-drop functionality using @dnd-kit
 */
import React, { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { SmartCard } from './SmartCard';
import { cn } from './cn';

interface DragGridItem {
  id: string;
  content: React.ReactNode;
}

interface DragGridProps {
  items: DragGridItem[];
  onReorder: (ids: string[]) => void;
  onRemove?: (id: string) => void;
  onEdit?: (id: string) => void;
  onAdd?: () => void;
  addLabel?: string;
  className?: string;
  emptyState?: React.ReactNode;
}

const SortableItem: React.FC<{
  item: DragGridItem;
  index: number;
  onRemove?: (id: string) => void;
  onEdit?: (id: string) => void;
}> = ({ item, index, onRemove, onEdit }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style}>
      <SmartCard
        id={item.id}
        index={index}
        isDragging={isDragging}
        dragHandleProps={{ ...attributes, ...listeners }}
        onRemove={onRemove ? () => onRemove(item.id) : undefined}
        onEdit={onEdit ? () => onEdit(item.id) : undefined}
      >
        {item.content}
      </SmartCard>
    </div>
  );
};

export const DragGrid: React.FC<DragGridProps> = ({
  items,
  onReorder,
  onRemove,
  onEdit,
  onAdd,
  addLabel = 'Add Item',
  className,
  emptyState,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = items.findIndex((item) => item.id === active.id);
      const newIndex = items.findIndex((item) => item.id === over.id);
      const newItems = arrayMove(items, oldIndex, newIndex);
      onReorder(newItems.map((item) => item.id));
    }
    setActiveId(null);
  };

  const activeItem = items.find((item) => item.id === activeId);

  return (
    <div className={cn('space-y-4', className)}>
      {onAdd && (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onAdd}
          className={cn(
            'w-full py-4 px-6 flex items-center justify-center gap-2',
            'bg-white/5 hover:bg-white/10',
            'border border-dashed border-white/20 rounded-2xl',
            'text-slate-400 hover:text-white hover:border-blue-500/50',
            'transition-all duration-300'
          )}
        >
          <Plus className="w-5 h-5" />
          <span className="font-medium">{addLabel}</span>
        </motion.button>
      )}

      {items.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={(e: any) => setActiveId(e.active.id)}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {items.map((item, index) => (
                <SortableItem key={item.id} item={item} index={index} onRemove={onRemove} onEdit={onEdit} />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeItem ? (
              <SmartCard id={activeItem.id} index={0} isDragging className="shadow-2xl">
                {activeItem.content}
              </SmartCard>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        emptyState || (
          <div className="text-center py-12 bg-white/5 rounded-2xl border border-dashed border-white/10">
            <p className="text-slate-400">No items yet</p>
          </div>
        )
      )}
    </div>
  );
};

export default DragGrid;
