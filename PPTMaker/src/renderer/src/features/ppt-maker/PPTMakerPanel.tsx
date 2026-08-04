/**
 * 🎨 PPT Maker Panel - Right-side assistant panel for generating presentations
 * Styled to look exactly like the AgentPrepPanel
 */

import React, { useEffect, useState, useRef } from 'react';
import { Presentation, Play, Download, Trash2, Loader2, Plus, Sparkles, RefreshCw, CheckCircle, BookOpen, ExternalLink, MessageSquare, Send, Zap } from 'lucide-react';
import { Sliders } from 'lucide-react';
import { ModelManagerModal } from '../ai-chat/ModelManagerModal';
import { usePPTMakerStore } from '../../stores/pptMakerStore';
import { useAIStore } from '../../stores/aiStore';
import { useEditorStore } from '../../stores/editorStore';
import { showToast } from '../../utils/toast';
import { pptAPI, PPTQueryRequest } from '../../services/pptService';

export function PPTMakerPanel() {
  const [showModelManager, setShowModelManager] = useState(false);

  const {
    aiTopic,
    aiSlideCount,
    aiAudience,
    aiKeyPoints,
    selectedModel,
    template,
    colorScheme,
    myPresentations,
    isGenerating,
    userQuery,
    isRefining,
    queryHistory,
    
    setAITopic,
    setAISlideCount,
    setAIAudience,
    setTemplate,
    setColorScheme,
    addAIKeyPoint,
    removeAIKeyPoint,
    aiIncludeImages,
    setAIIncludeImages,
    setSelectedModel,
    generateWithAI,
    setUserQuery,
    addQueryToHistory,
    loadTemplates,
    loadColorSchemes,
    loadSlideLayouts,
    loadMyPresentations,
    loadPresentation,
    deletePresentation,
    downloadPresentation,
    templates,
    colorSchemes
  } = usePPTMakerStore();

  const { availableModels: liveAIModels } = useAIStore();
  const { addTab } = useEditorStore();
  const [newKeyPoint, setNewKeyPoint] = useState('');

  // Streaming states
  const [status, setStatus] = useState<string>('');
  const [facts, setFacts] = useState<string[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  
  const [agentMode, setAgentMode] = useState<'serverless' | 'backend'>(() => {
    const mode = localStorage.getItem('PPT_AGENT_MODE') || localStorage.getItem('WORD_AGENT_MODE')
    return (mode as 'serverless' | 'backend') || 'serverless'
  });

  const toggleAgentMode = () => {
    const nextMode = agentMode === 'serverless' ? 'backend' : 'serverless';
    localStorage.setItem('PPT_AGENT_MODE', nextMode);
    localStorage.setItem('WORD_AGENT_MODE', nextMode);
    setAgentMode(nextMode);
    showToast(`Switched PPT Maker to ${nextMode === 'serverless' ? 'Serverless (Local Engine)' : 'FastAPI Backend'} mode`, 'info');
  };

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync models
  const modelsToUse = (liveAIModels && liveAIModels.length > 0) ? liveAIModels : [];

  useEffect(() => {
    loadTemplates();
    loadColorSchemes();
    loadSlideLayouts();
    loadMyPresentations();
  }, [loadTemplates, loadColorSchemes, loadSlideLayouts, loadMyPresentations]);

  // Sync selected model to a valid one when models load
  useEffect(() => {
    if (modelsToUse.length > 0 && !modelsToUse.find(m => m.id === selectedModel)) {
      setSelectedModel(modelsToUse[0].id);
    }
  }, [modelsToUse, selectedModel, setSelectedModel]);

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    usePPTMakerStore.setState({ isGenerating: false });
    setStatus('Generation cancelled.');
  };

  const handleGenerate = async () => {
    if (!aiTopic.trim()) {
      showToast('Please enter a topic', 'warning');
      return;
    }
    
    // Serverless mode workspace check
    if (localStorage.getItem('WORD_AGENT_MODE') === 'serverless') {
      const { useFileStore } = await import('../../stores/fileStore');
      const wsPath = useFileStore.getState().workspacePath;
      if (!wsPath) {
        showToast('Please open a workspace first so presentations can be stored in .awms/ppt/', 'warning');
      }
    }

    setStatus('Initializing AI presentation agent...');
    setFacts([]);
    setSources([]);
    
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    
    usePPTMakerStore.setState({ isGenerating: true });
    
    try {
      const sessionId = useAIStore.getState().activeSessionId || 'default-session';
      const selectedModelObj = modelsToUse.find(m => m.id === selectedModel);
      const data = {
        topic: aiTopic.trim(),
        slide_count: aiSlideCount,
        template: template,
        color_scheme: colorScheme,
        audience: aiAudience,
        key_points: aiKeyPoints.length > 0 ? aiKeyPoints : undefined,
        session_id: sessionId,
        model: selectedModel,
        provider: selectedModelObj?.provider,
        include_images: aiIncludeImages,
      };

      const response = await pptAPI.generateWithAIStream(data, abortControllerRef.current.signal);
      
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      if (!reader) throw new Error('No streaming reader available.');

      const { parseSSEData } = await import('../../utils/streamingParser');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let eventEndIndex: number;
        
        while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
          const eventBlock = buffer.slice(0, eventEndIndex);
          buffer = buffer.slice(eventEndIndex + 2);

          const lines = eventBlock.split('\n');
          for (const line of lines) {
            const event = parseSSEData(line);
            if (!event) continue;

            switch (event.type) {
              case 'thought':
                setStatus(event.content || '');
                break;
              case 'facts':
                if (event.facts) setFacts(event.facts);
                if (event.sources) setSources(event.sources);
                break;
              case 'done':
                setStatus('Presentation generated successfully!');
                usePPTMakerStore.setState({ isGenerating: false });
                
                const ppt = event.presentation;
                if (ppt) {
                  usePPTMakerStore.setState({
                    title: ppt.title,
                    subtitle: ppt.subtitle || '',
                    slides: ppt.slides?.map((s: any, idx: number) => ({
                      ...s,
                      id: s.id || crypto.randomUUID(),
                      order: idx
                    })) || [],
                    currentPresentation: ppt,
                  });
                  
                  const firstSlide = usePPTMakerStore.getState().slides[0];
                  if (firstSlide) {
                    usePPTMakerStore.getState().setActiveSlide(firstSlide.id);
                  }
                  
                  addTab({
                    path: `ppt-maker-${ppt.id}`,
                    name: ppt.title || 'Presentation',
                    extension: 'pptjson',
                    content: '',
                    language: 'json'
                  });
                  
                  showToast('Presentation loaded into editor!', 'success');

                  // Auto-save to workspace in serverless mode
                  if (localStorage.getItem('WORD_AGENT_MODE') === 'serverless') {
                    try {
                      const { savePresentationToWorkspace } = await import('../../services/serverlessPptxEngine');
                      await savePresentationToWorkspace(ppt);
                    } catch { /* workspace save optional */ }
                  }

                  await loadMyPresentations();
                }
                break;
              case 'error':
                setStatus(`Error: ${event.content}`);
                usePPTMakerStore.setState({ isGenerating: false });
                break;
            }
          }
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        setStatus('Generation cancelled.');
      } else {
        setStatus(`Error: ${e.message || e}`);
        showToast(e.message || 'Failed to generate presentation', 'error');
      }
      usePPTMakerStore.setState({ isGenerating: false });
    }
  };

  const handleRefine = async (customQuery?: string) => {
    const queryToUse = customQuery || userQuery;
    if (!queryToUse.trim()) {
      showToast('Please enter a follow-up query', 'warning');
      return;
    }
    
    setStatus('Initializing AI presentation refinement agent...');
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    
    usePPTMakerStore.setState({ isGenerating: true, isRefining: true });
    
    try {
      const state = usePPTMakerStore.getState();
      const sessionId = useAIStore.getState().activeSessionId || 'default-session';
      const data: PPTQueryRequest = {
        presentation_id: state.currentPresentation?.id,
        query: queryToUse.trim(),
        active_slide_id: state.activeSlideId || undefined,
        slides: state.slides,
        title: state.title,
        subtitle: state.subtitle,
        template: state.template,
        color_scheme: state.colorScheme,
        session_id: sessionId,
        model: state.selectedModel,
        provider: modelsToUse.find(m => m.id === state.selectedModel)?.provider,
        include_images: state.aiIncludeImages,
      };

      const response = await pptAPI.refineWithAIStream(data, abortControllerRef.current.signal);
      
      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      if (!reader) throw new Error('No streaming reader available.');

      const { parseSSEData } = await import('../../utils/streamingParser');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let eventEndIndex: number;
        
        while ((eventEndIndex = buffer.indexOf('\n\n')) !== -1) {
          const eventBlock = buffer.slice(0, eventEndIndex);
          buffer = buffer.slice(eventEndIndex + 2);

          const lines = eventBlock.split('\n');
          for (const line of lines) {
            const event = parseSSEData(line);
            if (!event) continue;

            switch (event.type) {
              case 'thought':
                setStatus(event.content || '');
                break;
              case 'done':
                setStatus('Presentation updated successfully by AI!');
                usePPTMakerStore.setState({ isGenerating: false, isRefining: false });
                addQueryToHistory(queryToUse);
                setUserQuery('');
                
                const ppt = event.presentation;
                if (ppt) {
                  usePPTMakerStore.setState({
                    title: ppt.title,
                    subtitle: ppt.subtitle || '',
                    slides: ppt.slides?.map((s: any, idx: number) => ({
                      ...s,
                      id: s.id || crypto.randomUUID(),
                      order: idx
                    })) || [],
                    currentPresentation: ppt,
                  });
                  
                  await loadMyPresentations();
                  showToast('Presentation updated successfully!', 'success');
                }
                break;
            }
          }
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError') {
        setStatus('Refinement cancelled.');
      } else {
        setStatus(`Error: ${e.message || e}`);
        showToast(e.message || 'Failed to refine presentation', 'error');
      }
    } finally {
      usePPTMakerStore.setState({ isGenerating: false, isRefining: false });
    }
  };

  const handleAddKeyPoint = () => {
    if (newKeyPoint.trim()) {
      addAIKeyPoint(newKeyPoint.trim());
      setNewKeyPoint('');
    }
  };

  const handleOpenPresentation = async (pptId: string, title: string) => {
    try {
      await loadPresentation(pptId);
      addTab({
        path: `ppt-maker-${pptId}`,
        name: title || 'Presentation',
        extension: 'pptjson',
        content: '',
        language: 'json'
      });
      showToast(`Opened ${title || 'Presentation'} in editor`, 'success');
    } catch (e) {
      showToast('Failed to open presentation', 'error');
    }
  };

  return (
    <div className="ppt-maker-right-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--panel-bg)', borderLeft: '1px solid var(--border)', minHeight: 0 }}>
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}

      {/* Header */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Presentation size={16} className="text-accent" />
          <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: 0.5 }}>AI POWERPOINT GENERATOR</span>
        </div>

        {/* Serverless / Backend Toggle Pill */}
        <button
          onClick={toggleAgentMode}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 'var(--radius-full, 9999px)',
            border: `1px solid ${agentMode === 'serverless' ? '#10b981' : 'var(--border)'}`,
            background: agentMode === 'serverless' ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-tertiary)',
            color: agentMode === 'serverless' ? '#10b981' : 'var(--text-tertiary)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
          title={agentMode === 'serverless' ? "Serverless Mode Active (Client-Side PPT Engine & Web APIs)" : "FastAPI Backend Mode Active"}
        >
          <Zap size={10} style={{ color: agentMode === 'serverless' ? '#10b981' : 'inherit' }} />
          {agentMode === 'serverless' ? 'SERVERLESS' : 'FASTAPI'}
        </button>
      </div>

      {/* Form Controls */}
      <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        
        {/* Model Select */}
        <div style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>AI MODEL</label>
            <button
              onClick={() => setShowModelManager(true)}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Sliders size={11} /> Manage Models
            </button>
          </div>
          <select 
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {modelsToUse.map(m => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.provider})
              </option>
            ))}
          </select>
        </div>

        {/* Topic Input */}
        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>PRESENTATION TOPIC</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <textarea 
              placeholder="e.g. Electric Vehicle Market Overview 2026..."
              value={aiTopic}
              onChange={e => setAITopic(e.target.value)}
              disabled={isGenerating}
              rows={3}
              style={{
                flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', padding: '8px 12px', fontSize: 12,
                color: 'var(--text-primary)', outline: 'none', resize: 'none'
              }}
            />
          </div>
        </div>

        {/* Slide Count */}
        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
            NUMBER OF SLIDES ({aiSlideCount})
          </label>
          <input
            type="range"
            min="1"
            max="30"
            value={aiSlideCount}
            onChange={(e) => setAISlideCount(parseInt(e.target.value))}
            disabled={isGenerating}
            style={{ width: '100%', accentColor: 'var(--accent)' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-tertiary)' }}>
            <span>1</span>
            <span>30</span>
          </div>
        </div>

        {/* Template Select */}
        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>TEMPLATE STYLE</label>
          <select
            value={template}
            onChange={e => setTemplate(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {templates.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        {/* Color Scheme Select */}
        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>COLOR SCHEME</label>
          <select
            value={colorScheme}
            onChange={e => setColorScheme(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {colorSchemes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Key Points */}
        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>KEY POINTS TO INCLUDE (OPTIONAL)</label>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input
              type="text"
              placeholder="Add a key point..."
              value={newKeyPoint}
              onChange={(e) => setNewKeyPoint(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddKeyPoint()}
              disabled={isGenerating}
              style={{
                flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 11,
                color: 'var(--text-primary)', outline: 'none'
              }}
            />
            <button
              onClick={handleAddKeyPoint}
              disabled={isGenerating}
              style={{
                background: 'var(--bg-hover)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', padding: '0 12px', fontSize: 11, cursor: 'pointer',
                color: 'var(--text-primary)'
              }}
            >Add</button>
          </div>
          {aiKeyPoints.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, background: 'var(--bg-input)', padding: 8, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              {aiKeyPoints.map((point, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, padding: '2px 4px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{point}</span>
                  <button 
                    onClick={() => removeAIKeyPoint(idx)} 
                    style={{ color: 'var(--error)', fontSize: 10, background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Include Images */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <input 
            type="checkbox" 
            id="includeImages" 
            checked={aiIncludeImages} 
            onChange={e => setAIIncludeImages(e.target.checked)}
            disabled={isGenerating}
          />
          <label htmlFor="includeImages" style={{ fontSize: 11, fontWeight: 500, cursor: 'pointer' }}>Include AI Visual Search Images</label>
        </div>

        {/* Action Button */}
        {isGenerating ? (
          <button 
            onClick={handleCancel}
            style={{
              background: 'var(--error)', color: 'white', fontWeight: 600,
              borderRadius: 'var(--radius-md)', padding: '10px', fontSize: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: 'none', cursor: 'pointer', flexShrink: 0
            }}
          >
            <RefreshCw size={14} className="animate-spin" /> Cancel Generation
          </button>
        ) : (
          <button 
            onClick={handleGenerate}
            style={{
              background: 'var(--accent)', color: 'white', fontWeight: 600,
              borderRadius: 'var(--radius-md)', padding: '10px', fontSize: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: 'none', cursor: 'pointer', flexShrink: 0
            }}
          >
            <Play size={14} /> Generate Presentation Slides
          </button>
        )}

        {/* 💬 AI FOLLOW-UP QUERY & REFINEMENT SECTION */}
        <div style={{ marginTop: 10, padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <MessageSquare size={14} className="text-accent" />
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)' }}>AI FOLLOW-UP QUERY</span>
          </div>

          <p style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 8 }}>
            Ask the AI agent to modify, expand, rephrase, or add custom slides to your presentation.
          </p>

          {/* Quick Query Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
            {[
              '✨ Add comparison slide',
              '📝 Simplify bullet points',
              '➕ Add summary & next steps',
              '🖼️ Search visual images for slides'
            ].map((suggestion, idx) => (
              <button
                key={idx}
                onClick={() => handleRefine(suggestion)}
                disabled={isGenerating}
                style={{
                  fontSize: 10, padding: '3px 8px', borderRadius: '12px',
                  background: 'var(--bg-hover)', border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)', cursor: 'pointer', whiteSpace: 'nowrap'
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Query Input Box */}
          <div style={{ display: 'flex', gap: 6 }}>
            <textarea
              placeholder="Type your instruction (e.g. 'Add a slide about key risks')..."
              value={userQuery}
              onChange={e => setUserQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleRefine();
                }
              }}
              disabled={isGenerating}
              rows={2}
              style={{
                flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 11,
                color: 'var(--text-primary)', outline: 'none', resize: 'none'
              }}
            />
            <button
              onClick={() => handleRefine()}
              disabled={isGenerating || !userQuery.trim()}
              style={{
                background: 'var(--accent)', color: 'white', border: 'none',
                borderRadius: 'var(--radius-md)', padding: '0 12px', display: 'flex',
                alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                opacity: (isGenerating || !userQuery.trim()) ? 0.5 : 1
              }}
            >
              {isRefining ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </button>
          </div>

          {/* History */}
          {queryHistory.length > 0 && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--text-tertiary)' }}>RECENT QUERIES</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4, maxHeight: 60, overflowY: 'auto' }}>
                {queryHistory.map((q, i) => (
                  <div key={i} style={{ fontSize: 10, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 180 }}>• {q.query}</span>
                    <span style={{ fontSize: 9, color: 'var(--text-tertiary)' }}>{q.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. GROUNDED AGENT FEEDBACK AND CRITIQUE VISUALIZER */}
        {(status || facts.length > 0 || sources.length > 0) && (
          <div style={{ marginTop: 8, background: 'var(--bg-secondary)', padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', flexShrink: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>AGENT PREPARATION STREAM</span>
            
            {status && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-primary)', marginBottom: 8 }}>
                <span className="animate-pulse" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />
                <span>{status}</span>
              </div>
            )}

            {/* Fact Grounds list */}
            {facts.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>VERIFIED GROUNDING FACTS</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 120, overflowY: 'auto' }}>
                  {facts.map((fact, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 10 }}>
                      <CheckCircle size={12} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 1 }} />
                      <span style={{ color: 'var(--text-secondary)', lineHeight: 1.3 }}>{fact}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* References list */}
            {sources.length > 0 && (
              <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>SOURCE CITATION LINKS</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {sources.map((src, i) => (
                    <a 
                      key={i} 
                      href={src.url || '#'} 
                      target="_blank" 
                      rel="noreferrer" 
                      style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--accent)', textDecoration: 'none' }}
                    >
                      <BookOpen size={10} />
                      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 200 }}>
                        {src.title} [{src.id}]
                      </span>
                      <ExternalLink size={8} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* History / My Presentations */}
        <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14, flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>MY PRESENTATIONS</label>
          {myPresentations.length === 0 ? (
            <p style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'center', padding: '12px 0' }}>No presentations found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {myPresentations.map((ppt) => (
                <div 
                  key={ppt.id}
                  onClick={() => handleOpenPresentation(ppt.id, ppt.title)}
                  style={{
                    padding: 10, borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
                    background: 'var(--bg-input)', cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', flexDirection: 'column', gap: 6
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0, flex: 1, marginRight: 8 }}>
                      <h4 style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {ppt.title || 'Untitled'}
                      </h4>
                      <p style={{ fontSize: 9, color: 'var(--text-tertiary)', margin: '2px 0 0' }}>
                        {new Date(ppt.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: '10px', background: 'var(--accent-muted)', color: 'var(--accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {ppt.slide_count} slides
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadPresentation(ppt.id, ppt.filename);
                      }}
                      style={{
                        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                        padding: '4px 8px', background: 'var(--bg-hover)', border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)', fontSize: 10, cursor: 'pointer', color: 'var(--text-primary)'
                      }}
                    >
                      <Download size={10} /> Download
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Delete this presentation?')) {
                          deletePresentation(ppt.id);
                        }
                      }}
                      style={{
                        padding: '4px 6px', background: 'none', border: 'none',
                        color: 'var(--error)', cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PPTMakerPanel;
