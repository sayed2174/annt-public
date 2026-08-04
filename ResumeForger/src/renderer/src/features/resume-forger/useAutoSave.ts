/**
 * ResumeForge Auto-Save Hook
 * Automatic persistence with debouncing and recovery
 */
import { useEffect, useRef, useCallback } from 'react';
import { useResumeStore } from './useResumeStore';
import { toast } from 'sonner';

const AUTOSAVE_DELAY = 3000; // 3 seconds
const SAVE_KEY = 'resumeforge_autosave_v2';

interface SavedData {
  resumeData: any;
  jobDescription: any;
  timestamp: number;
  version: string;
}

export const useAutoSave = () => {
  const { resumeData, jobDescription } = useResumeStore();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveRef = useRef<number>(Date.now());

  const save = useCallback(() => {
    const data: SavedData = {
      resumeData,
      jobDescription,
      timestamp: Date.now(),
      version: '2.0.0'
    };
    
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      lastSaveRef.current = Date.now();
      console.log('💾 Auto-saved at', new Date().toLocaleTimeString());
    } catch (e) {
      console.error('Auto-save failed:', e);
    }
  }, [resumeData, jobDescription]);

  // Debounced auto-save
  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      save();
    }, AUTOSAVE_DELAY);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [resumeData, jobDescription, save]);

  // Manual save
  const manualSave = useCallback(() => {
    save();
    toast.success('Changes saved!');
  }, [save]);

  // Load saved data
  const loadSaved = useCallback(() => {
    try {
      const saved = localStorage.getItem(SAVE_KEY);
      if (saved) {
        const data: SavedData = JSON.parse(saved);
        const age = Date.now() - data.timestamp;
        const ageMinutes = Math.floor(age / 60000);
        
        return {
          data,
          ageMinutes,
          isRecent: age < 24 * 60 * 60 * 1000, // Within 24 hours
          isValid: data.version === '2.0.0'
        };
      }
    } catch (e) {
      console.error('Failed to load autosave:', e);
    }
    return null;
  }, []);

  // Restore saved data
  const restoreSaved = useCallback(() => {
    const saved = loadSaved();
    if (saved?.data) {
      const { setResumeData, setJobDescription } = useResumeStore.getState();
      
      if (saved.data.resumeData) {
        setResumeData(saved.data.resumeData);
      }
      if (saved.data.jobDescription) {
        setJobDescription(saved.data.jobDescription);
      }
      
      toast.success('Previous session restored!');
      return true;
    }
    return false;
  }, [loadSaved]);

  // Clear saved data
  const clearSaved = useCallback(() => {
    localStorage.removeItem(SAVE_KEY);
    toast.info('Saved data cleared');
  }, []);

  // Export data
  const exportData = useCallback(() => {
    const data = {
      resumeData,
      jobDescription,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resumeforge-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast.success('Data exported!');
  }, [resumeData, jobDescription]);

  // Import data
  const importData = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (data.resumeData) {
        const { setResumeData, setJobDescription } = useResumeStore.getState();
        setResumeData(data.resumeData);
        if (data.jobDescription) {
          setJobDescription(data.jobDescription);
        }
        toast.success('Data imported successfully!');
        return true;
      }
    } catch (e) {
      toast.error('Failed to import data');
      console.error(e);
    }
    return false;
  }, []);

  return {
    manualSave,
    loadSaved,
    restoreSaved,
    clearSaved,
    exportData,
    importData,
    lastSaved: lastSaveRef.current
  };
};

export default useAutoSave;
