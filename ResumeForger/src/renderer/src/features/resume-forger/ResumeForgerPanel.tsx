/**
 * 📄 Resume Forger Panel - Right-side assistant panel for resume optimization
 * Styled to look exactly like AgentPrepPanel and PPTMakerPanel
 */

import React, { useEffect, useState } from 'react';
import { 
  FileText, Play, Download, Trash2, Loader2, Sparkles, 
  RefreshCw, CheckCircle2, AlertTriangle, ExternalLink, Globe, Brain, Terminal
} from 'lucide-react';
import { Sliders } from 'lucide-react';
import { ModelManagerModal } from '../ai-chat/ModelManagerModal';
import { useResumeStore } from './useResumeStore';
import { useAIStore } from '../../stores/aiStore';
import { useEditorStore } from '../../stores/editorStore';
import { showToast } from '../../utils/toast';

export function ResumeForgerPanel() {
  const {
    resumeData,
    jobDescription,
    primaryModel,
    fallbackModel,
    availableModels,
    isGenerating,
    agentStatus,
    eventLog,
    researchSources,
    
    setPrimaryModel,
    setFallbackModel,
    fetchAvailableModels,
    resetStore,
    setIsGenerating,
    updateAgentStatus,
  } = useResumeStore();

  const { availableModels: liveAIModels } = useAIStore();
  const { addTab } = useEditorStore();

  const [showModelManager, setShowModelManager] = useState(false);
  const modelsToUse = (liveAIModels && liveAIModels.length > 0) ? liveAIModels : availableModels;


  useEffect(() => {
    fetchAvailableModels();
  }, [fetchAvailableModels]);

  // Sync selected models to valid ones when models load
  useEffect(() => {
    if (modelsToUse.length > 0) {
      if (!modelsToUse.find(m => m.id === primaryModel)) {
        setPrimaryModel(modelsToUse[0].id);
      }
      if (modelsToUse.length > 1 && !modelsToUse.find(m => m.id === fallbackModel)) {
        setFallbackModel(modelsToUse[1].id);
      }
    }
  }, [modelsToUse, primaryModel, fallbackModel, setPrimaryModel, setFallbackModel]);

  const handleLaunchStudio = () => {
    addTab({
      path: 'resume-forger-main',
      name: 'Resume Forger Studio',
      extension: 'resumejson',
      content: '',
      language: 'json'
    });
    showToast('Launched Resume Forger Studio!', 'success');
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all resume data? This will clear all experiences, projects, and education.')) {
      resetStore();
      showToast('Resume data reset', 'info');
    }
  };

  const hasData = resumeData.personal_info.full_name || resumeData.experience.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--panel-bg)', borderLeft: '1px solid var(--border)', minHeight: 0 }}>
      {showModelManager && <ModelManagerModal onClose={() => setShowModelManager(false)} />}

      {/* Header */}

      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <FileText size={16} className="text-accent" style={{ color: 'var(--accent)' }} />
        <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: 0.5, color: 'var(--text-primary)' }}>AI RESUME FORGER</span>
      </div>

      {/* Main Content Form */}
      <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        
        {/* Launch Studio CTA */}
        <button
          onClick={handleLaunchStudio}
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, var(--accent), var(--accent-muted))',
            color: '#ffffff',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            padding: '10px 14px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            flexShrink: 0
          }}
        >
          <Sparkles size={14} />
          <span>LAUNCH RESUME STUDIO</span>
        </button>

        {/* Models Setup */}
        <div style={{ flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>PRIMARY LLM MODEL</label>
            <button
              onClick={() => setShowModelManager(true)}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Sliders size={11} /> Manage Models
            </button>
          </div>
          <select 
            value={primaryModel}
            onChange={e => setPrimaryModel(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {modelsToUse.map(m => (
              <option key={m.id} value={m.id}>
                {m.name || m.id} ({m.provider})
              </option>
            ))}
          </select>
        </div>


        <div style={{ flexShrink: 0 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>FALLBACK LLM MODEL</label>
          <select 
            value={fallbackModel}
            onChange={e => setFallbackModel(e.target.value)}
            disabled={isGenerating}
            style={{
              width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', padding: '6px 10px', fontSize: 12,
              color: 'var(--text-primary)', outline: 'none'
            }}
          >
            {modelsToUse.map(m => (
              <option key={m.id} value={m.id}>
                {m.name || m.id} ({m.provider})
              </option>
            ))}
          </select>
        </div>

        {/* Current Data Info */}
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 12, flexShrink: 0 }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', display: 'block', marginBottom: 6 }}>ACTIVE DATA SUMMARY</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Candidate Name:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{resumeData.personal_info.full_name || 'Not configured'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Experiences:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{resumeData.experience.length} items</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Education:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{resumeData.education.length} items</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Target Job Title:</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{jobDescription.title || 'Not configured'}</span>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            onClick={handleReset}
            disabled={isGenerating || !hasData}
            style={{
              flex: 1, padding: '8px 12px', background: 'transparent', border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--error)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: (isGenerating || !hasData) ? 0.5 : 1
            }}
          >
            <Trash2 size={12} />
            <span>Reset Data</span>
          </button>
        </div>

        {/* Live Agent Monitoring status */}
        {isGenerating && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, flexShrink: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>LIVE AGENT OPTIMIZATION</span>
            
            <div style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', borderRadius: 'var(--radius-md)', padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', textTransform: 'capitalize' }}>
                  {agentStatus.stage.replace(/_/g, ' ')}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{agentStatus.progress}%</span>
              </div>
              
              {/* Progress bar */}
              <div style={{ width: '100%', height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden', marginBottom: 10 }}>
                <div style={{ width: `${agentStatus.progress}%`, height: '100%', background: 'var(--accent)', borderRadius: 3, transition: 'width 0.5s ease' }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'start', gap: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
                <Loader2 size={12} className="animate-spin" style={{ marginTop: 2, color: 'var(--accent)' }} />
                <span>{agentStatus.message}</span>
              </div>

              {/* Research Sources */}
              {researchSources.length > 0 && (
                <div style={{ marginTop: 10, fontSize: 11, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Globe size={11} />
                  <span>{researchSources.length} research sources discovered</span>
                </div>
              )}
            </div>
            
            {/* Live stream logs console */}
            <div style={{ marginTop: 12 }}>
              <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', display: 'block', marginBottom: 6 }}>EVENT STREAM LOG</span>
              <div style={{
                height: 120, overflowY: 'auto', background: '#020617', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)', padding: 8, fontFamily: 'var(--font-mono), monospace',
                fontSize: 10, color: '#10b981', display: 'flex', flexDirection: 'column', gap: 4
              }}>
                {eventLog.slice(-5).map((evt, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 6 }}>
                    <span style={{ color: '#6b7280' }}>[{new Date(evt.timestamp).toLocaleTimeString()}]</span>
                    <span>{evt.message}</span>
                  </div>
                ))}
                {eventLog.length === 0 && <span style={{ color: '#4b5563' }}>Waiting for logs...</span>}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default ResumeForgerPanel;
