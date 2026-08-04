import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import rfApi from './rfApi';
import { useResumeStore } from './useResumeStore';

interface ImportProgress {
  status: 'idle' | 'uploading' | 'parsing' | 'processing' | 'complete' | 'error';
  progress: number;
  message: string;
}

interface ImportResult {
  success: boolean;
  data?: any;
  error?: string;
}

interface UseResumeImportReturn {
  isImporting: boolean;
  progress: ImportProgress;
  result: ImportResult | null;
  importFile: (file: File) => Promise<ImportResult>;
  importLinkedIn: (file: File) => Promise<ImportResult>;
  reset: () => void;
  cancelImport: () => void;
}

export const useResumeImport = (): UseResumeImportReturn => {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress>({ status: 'idle', progress: 0, message: 'Ready to import' });
  const [result, setResult] = useState<ImportResult | null>(null);
  
  const primaryModel = useResumeStore(state => state.primaryModel);
  const fallbackModel = useResumeStore(state => state.fallbackModel);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  const updateProgress = useCallback((updates: Partial<ImportProgress>) => {
    setProgress(prev => ({ ...prev, ...updates }));
  }, []);

  const importFile = useCallback(async (file: File): Promise<ImportResult> => {
    setIsImporting(true);
    setResult(null);
    abortControllerRef.current = new AbortController();

    try {
      // 🚀 Native JSON File Interception (bypasses backend Agent API)
      if (file.name.endsWith('.json') || file.type === 'application/json') {
        const text = await file.text();
        const rawData = JSON.parse(text);
        
        // Unwrap agent exports if they contain 'optimized_content'
        const data = rawData.optimized_content || rawData;
        if (rawData.job_description && !data.job_description) {
           data.job_description = rawData.job_description;
        }

        if (!data || typeof data !== 'object' || Array.isArray(data) || (!data.personal_info && !data.experience && !data.skills)) {
            throw new Error("Invalid Resume Format: The JSON file does not contain a valid resume schema. Please upload a supported resume.");
        }
        
        const importResult: ImportResult = { success: true, data };
        setResult(importResult);
        updateProgress({ status: 'complete', progress: 100, message: 'JSON Imported successfully!' });
        toast.success('Resume JSON imported successfully!');
        
        setIsImporting(false);
        abortControllerRef.current = null;
        return importResult;
      }

      // Traditional parsing for unstructured files (PDF, TXT, etc)
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          if (prev.progress < 30) return { ...prev, status: 'uploading', progress: prev.progress + 5, message: 'Uploading file...' };
          else if (prev.progress < 60) return { ...prev, status: 'parsing', progress: prev.progress + 3, message: 'Parsing document...' };
          else if (prev.progress < 90) return { ...prev, status: 'processing', progress: prev.progress + 2, message: 'Extracting information...' };
          return prev;
        });
      }, 200);

      const response = await rfApi.parseResume(file, primaryModel, fallbackModel);
      clearInterval(progressInterval);

      const importResult: ImportResult = { success: response.success, data: response.data, error: response.error };

      if (!response.success) {
        importResult.error = response.message || response.error || 'Import failed';
        toast.error(importResult.error);
      } else {
        toast.success('Resume imported successfully!');
      }

      setResult(importResult);
      updateProgress({ status: 'complete', progress: 100, message: 'Import complete' });
      return importResult;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Import failed';
      const importResult: ImportResult = { success: false, error: errorMessage };
      setResult(importResult);
      updateProgress({ status: 'error', progress: 0, message: errorMessage });
      toast.error(errorMessage);
      return importResult;
    } finally {
      setIsImporting(false);
      abortControllerRef.current = null;
    }
  }, [updateProgress, primaryModel, fallbackModel]);

  const importLinkedIn = useCallback(async (file: File): Promise<ImportResult> => {
    return importFile(file);
  }, [importFile]);

  const reset = useCallback(() => {
    setIsImporting(false);
    setProgress({ status: 'idle', progress: 0, message: 'Ready to import' });
    setResult(null);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const cancelImport = useCallback(() => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    reset();
    toast.info('Import cancelled');
  }, [reset]);

  return { isImporting, progress, result, importFile, importLinkedIn, reset, cancelImport };
};
