/**
 * ResumeForge Keyboard Shortcuts Hook
 * Production-grade keyboard navigation
 */
import { useEffect, useCallback } from 'react';
import { useResumeStore } from './useResumeStore';
import { SectionType } from './types';

export const useKeyboardShortcuts = () => {
  const { toggleSidebar, setActiveSection, activeSection } = useResumeStore();

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Cmd/Ctrl + B: Toggle sidebar
    if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
      e.preventDefault();
      toggleSidebar();
    }

    // Cmd/Ctrl + 1-7: Navigate sections
    if ((e.metaKey || e.ctrlKey) && e.key >= '1' && e.key <= '7') {
      e.preventDefault();
      const sections: SectionType[] = ['personal_info', 'experience', 'education', 'projects', 'skills', 'preview', 'generate'];
      const index = parseInt(e.key) - 1;
      if (sections[index]) {
        setActiveSection(sections[index]);
      }
    }

    // Escape: Close any modals or go back
    if (e.key === 'Escape') {
      // Could be used to close modals, cancel editing, etc.
    }
  }, [toggleSidebar, setActiveSection]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
};

export default useKeyboardShortcuts;
