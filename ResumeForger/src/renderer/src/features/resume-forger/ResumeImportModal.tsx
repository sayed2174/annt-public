import React, { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileText, Image as ImageIcon, FileJson, File, X, CheckCircle, AlertCircle, Linkedin, Eye, RefreshCw, Info } from 'lucide-react';
import { useResumeStore } from './useResumeStore';
import { useResumeImport } from './useResumeImport';
import { useSettingsStore } from '../../stores/settingsStore';
import { cn } from './cn';
import { toast } from 'sonner';

const SUPPORTED_FORMATS = {
  'application/pdf': { icon: FileText, label: 'PDF', color: 'text-red-400', bg: 'bg-red-500/10' },
  'application/json': { icon: FileJson, label: 'JSON', color: 'text-purple-400', bg: 'bg-purple-500/10' },
  'text/plain': { icon: File, label: 'TXT', color: 'text-green-400', bg: 'bg-green-500/10' },
};

interface ResumeImportModalProps { isOpen: boolean; onClose: () => void; }

export const ResumeImportModal: React.FC<ResumeImportModalProps> = ({ isOpen, onClose }) => {
  const { setResumeData, setJobDescription } = useResumeStore();
  const { isImporting, progress, result, importFile, importLinkedIn, reset } = useResumeImport();
  const { isDark } = useSettingsStore();
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) { reset(); setSelectedFile(null); setShowPreview(false); }
  }, [isOpen, reset]);

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) { setSelectedFile(files[0]); await processFile(files[0]); }
  }, []);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setSelectedFile(file); await processFile(file); }
  }, []);

  const processFile = async (file: File) => {
    const importResult = await importFile(file);
    if (importResult.success && importResult.data) { setShowPreview(true); }
  };

  const handleLinkedInImport = useCallback(async () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        setSelectedFile(file);
        const importResult = await importLinkedIn(file);
        if (importResult.success && importResult.data) { setShowPreview(true); }
      }
    };
    input.click();
  }, [importLinkedIn]);

  const handleApplyData = useCallback(() => {
    if (result?.data) {
      setResumeData(result.data);
      if (result.data.job_description) setJobDescription(result.data.job_description);
      toast.success('Resume data applied successfully!');
      onClose();
    }
  }, [result, setResumeData, setJobDescription, onClose]);

  const handleRetry = useCallback(() => { reset(); setSelectedFile(null); setShowPreview(false); }, [reset]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={onClose}>
          <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className={cn("border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl", isDark ? "bg-slate-900 border-white/10" : "bg-white border-slate-200")} onClick={(e) => e.stopPropagation()}>
            <div className={cn("flex items-center justify-between p-6 border-b", isDark ? "border-white/5" : "border-slate-100")}>
              <div><h2 className={cn("text-xl font-bold", isDark ? "text-white" : "text-slate-900")}>Import Resume</h2><p className={isDark ? "text-sm text-slate-400 mt-0.5" : "text-sm text-slate-500 mt-0.5"}>Upload your existing resume or LinkedIn export</p></div>
              <button onClick={onClose} className={cn("p-2 rounded-lg transition-colors", isDark ? "bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white" : "bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-900")}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)] space-y-6">
              <div className={cn("p-4 rounded-xl border", isDark ? "bg-blue-500/10 border-blue-500/20" : "bg-blue-50 border-blue-100")}>
                <button onClick={handleLinkedInImport} disabled={isImporting} className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"><Linkedin className="w-5 h-5" />Import from LinkedIn Export</button>
              </div>
              <div className="relative"><div className="absolute inset-0 flex items-center"><div className={cn("w-full border-t", isDark ? "border-white/10" : "border-slate-100")} /></div><div className="relative flex justify-center"><span className={cn("px-4 text-xs font-semibold uppercase tracking-wider", isDark ? "bg-slate-900 text-slate-500" : "bg-white text-slate-400")}>or upload file</span></div></div>
              
              <div className={cn('border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer', isDragging ? 'border-blue-500 bg-blue-500/10 scale-[1.01]' : (isDark ? 'border-white/20 hover:border-white/40 hover:bg-white/5' : 'border-slate-200 hover:border-blue-300 hover:bg-blue-50/30'), isImporting && 'opacity-50 pointer-events-none')} onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onClick={() => !isImporting && fileInputRef.current?.click()}>
                <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.json,.txt" onChange={handleFileSelect} disabled={isImporting} />
                {selectedFile ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className={cn("p-4 rounded-full", isDark ? "bg-white/5" : "bg-slate-100")}><FileText className={cn("w-8 h-8", isDark ? "text-slate-300" : "text-slate-600")} /></div>
                    <div><p className={cn("font-bold", isDark ? "text-white" : "text-slate-900")}>{selectedFile.name}</p><p className={cn("text-sm", isDark ? "text-slate-400" : "text-slate-500")}>{(selectedFile.size / 1024).toFixed(1)} KB</p></div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    <div className={cn("w-20 h-20 rounded-full flex items-center justify-center transition-transform group-hover:scale-110", isDark ? "bg-white/5" : "bg-slate-100")}><Upload className={cn("w-8 h-8", isDark ? "text-slate-500" : "text-slate-400")} /></div>
                    <div><p className={cn("text-lg font-bold", isDark ? "text-white" : "text-slate-900")}>Drop your resume here</p><p className={cn("text-sm", isDark ? "text-slate-400" : "text-slate-500")}>or click to browse files</p></div>
                  </div>
                )}
              </div>

              {isImporting && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm"><span className={isDark ? "text-slate-400" : "text-slate-500"}>{progress.message}</span><span className="text-blue-500 font-bold">{progress.progress}%</span></div>
                  <div className={cn("h-2 rounded-full overflow-hidden", isDark ? "bg-slate-800" : "bg-slate-100")}><motion.div className="h-full bg-blue-500" initial={{ width: 0 }} animate={{ width: `${progress.progress}%` }} transition={{ duration: 0.3 }} /></div>
                </div>
              )}

              {result && (
                <div className={cn('p-4 rounded-xl border', result.success ? 'bg-green-500/10 border-green-500/20' : 'bg-red-500/10 border-red-500/20')}>
                  <div className="flex items-start gap-3">
                    {result.success ? <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />}
                    <div className="flex-1 min-w-0">
                      <p className={cn('font-medium', result.success ? 'text-green-400' : 'text-red-400')}>{result.success ? 'Import Successful' : 'Import Failed'}</p>
                      {result.error && <p className="text-sm text-slate-400 mt-1">{result.error}</p>}
                    </div>
                  </div>
                  {!result.success && (
                    <div className="mt-4 pt-4 border-t border-red-500/20">
                      <button
                        onClick={() => {
                          if (window.confirm("Are you sure you want to clear all resume and job data? This cannot be undone.")) {
                            useResumeStore.getState().resetStore();
                            onClose();
                            toast.success("Corrupted data cleared. Start fresh.");
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 rounded-lg text-sm font-bold transition-all"
                      >
                        <AlertCircle className="w-4 h-4" />
                        Force Clear App Data
                      </button>
                    </div>
                  )}
                </div>
              )}

              {showPreview && result?.data && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 pt-2">
                  <div className="flex gap-3">
                    <button onClick={handleApplyData} className="flex-1 py-4 px-4 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-bold transition-all active:scale-[0.98] shadow-lg shadow-blue-500/20">Apply to Resume</button>
                    <button onClick={handleRetry} className={cn("px-5 py-4 rounded-xl transition-colors", isDark ? "bg-white/5 hover:bg-white/10 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-600")}><RefreshCw className="w-5 h-5" /></button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
