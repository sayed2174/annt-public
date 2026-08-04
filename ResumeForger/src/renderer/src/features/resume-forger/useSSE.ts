/**
 * ResumeForge SSE Hook - Job-Based Real-Time Streaming
 * Adapted from resumeforger/frontend/src/hooks/useSSE.ts
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { useResumeStore } from './useResumeStore';
import { rfApiService } from './rfApi';
import type { StreamEvent, WebSource } from './types';

type ConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error';

interface UseSSEOptions {
  maxRetries?: number;
  staleTimeout?: number;
  onProgress?: (event: StreamEvent) => void;
  onResearchSource?: (source: WebSource) => void;
  onComplete?: (data: any) => void;
  onError?: (error: string) => void;
}

interface UseSSEReturn {
  startStream: (jobId: string) => void;
  stopStream: () => void;
  cancelJob: () => Promise<void>;
  connectionState: ConnectionState;
  isStale: boolean;
  events: StreamEvent[];
  progress: number;
  currentStage: string;
  message: string;
}

export function useSSE(options: UseSSEOptions = {}): UseSSEReturn {
  const {
    maxRetries = 3,
    staleTimeout = 120000,
    onProgress,
    onResearchSource,
    onComplete,
    onError,
  } = options;

  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [isStale, setIsStale] = useState(false);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [progress, setProgress] = useState(0);
  const [currentStage, setCurrentStage] = useState('initialization');
  const [message, setMessage] = useState('Ready');

  const abortRef = useRef<AbortController | null>(null);
  const retryCountRef = useRef(0);
  const jobIdRef = useRef<string | null>(null);
  const lastProgressRef = useRef<number>(Date.now());
  const staleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { updateAgentStatus, addEvent, setIsGenerating, addResearchSource } = useResumeStore();

  useEffect(() => {
    if (connectionState === 'connected') {
      staleTimerRef.current = setInterval(() => {
        const elapsed = Date.now() - lastProgressRef.current;
        if (elapsed > staleTimeout) setIsStale(true);
      }, 10000);
    } else {
      if (staleTimerRef.current) {
        clearInterval(staleTimerRef.current);
        staleTimerRef.current = null;
      }
      setIsStale(false);
    }
    return () => {
      if (staleTimerRef.current) clearInterval(staleTimerRef.current);
    };
  }, [connectionState, staleTimeout]);

  const cleanup = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    jobIdRef.current = null;
  }, []);

  const processEvent = useCallback(
    async (event: StreamEvent) => {
      lastProgressRef.current = Date.now();
      setIsStale(false);

      const stageForUI = event.stage || currentStage;
      const msgForUI = event.message || message;
      const pct = event.progress_percent ?? progress;

      setProgress(pct);
      setCurrentStage(stageForUI);
      setMessage(msgForUI);

      updateAgentStatus({
        stage: stageForUI as any,
        message: msgForUI,
        progress: pct,
        isActive: true,
      });

      addEvent(event);

      if (event.data?.type === 'research_source' && event.data?.source) {
        const source = event.data.source as WebSource;
        addResearchSource(source);
        onResearchSource?.(source);
      }

      setEvents((prev) => [...prev, event]);
      onProgress?.(event);

      if (event.event_type === 'complete') {
        setConnectionState('disconnected');
        setIsGenerating(false);
        updateAgentStatus({ isActive: false, progress: 100, message: '🎉 Complete!' });
        
        // Fallback: if event.data doesn't have optimized_content, fetch from API
        const jobId = jobIdRef.current;
        if (jobId && (!event.data || !event.data.optimized_content)) {
          try {
            const result = await rfApiService.getJobResult(jobId);
            if (result?.success && result?.optimized_content) {
              onComplete?.(result);
            } else {
              onComplete?.(event.data);
            }
          } catch (err) {
            console.warn('Failed to fetch job result, using event data:', err);
            onComplete?.(event.data);
          }
        } else {
          onComplete?.(event.data);
        }
        cleanup();
      } else if (event.event_type === 'error') {
        setConnectionState('error');
        setIsGenerating(false);
        updateAgentStatus({ isActive: false, message: event.message });
        onError?.(event.message);
        cleanup();
      }
    },
    [currentStage, message, progress, updateAgentStatus, addEvent, setIsGenerating, addResearchSource, onProgress, onResearchSource, onComplete, onError, cleanup]
  );

  const connectStream = useCallback(
    async (jobId: string) => {
      const controller = new AbortController();
      abortRef.current = controller;

      const isServerless = jobId.startsWith('serverless-job-') || localStorage.getItem('RESUME_AGENT_MODE') === 'serverless' || true;

      if (isServerless) {
        try {
          setConnectionState('connected');
          const pendingJobs = (window as any).__pendingServerlessJobs || {};
          const jobReq = pendingJobs[jobId] || {
            resume_data: useResumeStore.getState().resumeData,
            job_description: useResumeStore.getState().jobDescription,
          };

          const { generateResumeServerless } = await import('../../services/langchainResumeAgent');
          const stream = generateResumeServerless({
            resume_data: jobReq.resume_data,
            job_description: jobReq.job_description,
            primary_model: jobReq.llm_config?.primary || localStorage.getItem('RESUME_PRIMARY_MODEL') || 'gemini-1.5-flash',
          });

          for await (const chunk of stream) {
            if (controller.signal.aborted) break;
            const lines = chunk.split('\n\n');
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const rawData = JSON.parse(line.slice(6));
                  const isComplete = rawData.stage === 'finalize' && rawData.result;
                  if (isComplete && rawData.result?.tailored_resume) {
                    (window as any).__lastServerlessResult = rawData.result.tailored_resume;
                    useResumeStore.getState().setGeneratedResume(rawData.result.tailored_resume);
                  }
                  const streamEvt: StreamEvent = {
                    stage: rawData.stage,
                    message: rawData.message,
                    progress_percent: rawData.progress,
                    event_type: isComplete ? 'complete' : 'progress',
                    data: rawData.result || rawData.data,
                    timestamp: new Date().toISOString(),
                  };
                  await processEvent(streamEvt);
                } catch {}
              }
            }
          }
          return;
        } catch (err: any) {
          setConnectionState('error');
          setIsGenerating(false);
          onError?.(err.message || 'Serverless generation error');
          return;
        }
      }

      try {
        setConnectionState('connecting');
        const { url } = rfApiService.createJobStream(jobId);
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'text/event-stream' },
        });

        if (!response.ok) throw new Error(`SSE connection failed: ${response.status}`);

        setConnectionState('connected');
        retryCountRef.current = 0;

        const reader = response.body?.getReader();
        if (!reader) throw new Error('No readable stream');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                processEvent(data as StreamEvent);
              } catch {
                // Skip malformed events
              }
            }
          }
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        if (retryCountRef.current < maxRetries) {
          retryCountRef.current++;
          setConnectionState('reconnecting');
          const backoff = Math.min(1000 * Math.pow(2, retryCountRef.current), 10000);
          await new Promise((r) => setTimeout(r, backoff));
          if (jobIdRef.current === jobId) connectStream(jobId);
        } else {
          setConnectionState('error');
          setIsGenerating(false);
          updateAgentStatus({ isActive: false, message: 'Connection lost' });
          onError?.(`Connection failed after ${maxRetries} retries`);
        }
      }
    },
    [processEvent, maxRetries, setIsGenerating, updateAgentStatus, onError]
  );

  const startStream = useCallback(
    (jobId: string) => {
      cleanup();
      jobIdRef.current = jobId;
      retryCountRef.current = 0;
      lastProgressRef.current = Date.now();
      setEvents([]);
      setProgress(0);
      setCurrentStage('initialization');
      setMessage('Starting...');
      setIsStale(false);
      connectStream(jobId);
    },
    [cleanup, connectStream]
  );

  const stopStream = useCallback(() => {
    cleanup();
    setConnectionState('disconnected');
  }, [cleanup]);

  const cancelJob = useCallback(async () => {
    const jobId = jobIdRef.current;
    if (jobId) {
      try {
        await rfApiService.cancelJob(jobId);
      } catch {
        // Job may already be finished
      }
    }
    cleanup();
    setConnectionState('disconnected');
    setIsGenerating(false);
    updateAgentStatus({ isActive: false, message: 'Cancelled' });
  }, [cleanup, setIsGenerating, updateAgentStatus]);

  useEffect(() => {
    return () => { cleanup(); };
  }, [cleanup]);

  return { startStream, stopStream, cancelJob, connectionState, isStale, events, progress, currentStage, message };
}

export default useSSE;
