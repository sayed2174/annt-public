/**
 * ResumeForge Drag-and-Drop Hook
 * Wrapper around @dnd-kit for smooth sortable lists
 */
import { useState, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface UseSortableListOptions<T extends { id: string }> {
  items: T[];
  onReorder: (items: T[]) => void;
}

interface UseSortableListReturn<T extends { id: string }> {
  sensors: ReturnType<typeof useSensors>;
  handleDragEnd: (event: DragEndEvent) => void;
  SortableProvider: React.FC<{ children: React.ReactNode }>;
  useSortableItem: (id: string) => any;
}

export function useSortableList<T extends { id: string }>(
  options: UseSortableListOptions<T>
): UseSortableListReturn<T> {
  const { items, onReorder } = options;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;

      if (over && active.id !== over.id) {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);

        const newItems = arrayMove(items, oldIndex, newIndex);
        onReorder(newItems);
      }
    },
    [items, onReorder]
  );

  const SortableProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );

  const useSortableItem = (id: string) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      zIndex: isDragging ? 50 : undefined,
    };

    return {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
      style,
    };
  };

  return {
    sensors,
    handleDragEnd,
    SortableProvider,
    useSortableItem,
  };
}

export { useSortable };
