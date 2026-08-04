import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, CheckCircle2, AlertCircle, Terminal, Cpu, FolderOpen, Search, Wrench, StopCircle, Download, GitBranch, Zap, Database, RefreshCw } from 'lucide-react';
import { ServerlessDevAgentEngine, AgentCapability } from '../../services/agent/serverlessDevAgentEngine';
import { AgentToolResult } from './serverless/serverlessAgentTools';
import { ModelSelector } from '../../components/common/ModelSelector';
import { useAIStore } from '../../stores/aiStore';
import { useFileStore } from '../../stores/fileStore';
// [5.2] Checkpoint management
import { listCheckpoints, type CheckpointSummary } from './serverless/serverlessProjectCheckpoint';
// [5.1] MCP registry
import { mcpRegistry } from './serverless/serverlessMCPBridge';

interface StepLog {
  id: string;
  type: 'thought' | 'tool_start' | 'tool_end' | 'completion' | 'error';
  content: string;
  toolName?: string;
  args?: any;
  result?: AgentToolResult;
  timestamp: string;
}

export const ServerlessDevAgentPanel: React.FC = () => {
  const activeModel = useAIStore(s => s.model);
  const addActivityEvent = useAIStore(s => s.addActivityEvent);
  const openWorkspacePath = useFileStore(s => s.workspacePath);
  const [taskPrompt, setTaskPrompt] = useState('');
  const [workspacePath, setWorkspacePath] = useState(openWorkspacePath || '.');
  const [selectedCapability, setSelectedCapability] = useState<AgentCapability>('new_project');
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<StepLog[]>([]);
  const [taskStatus, setTaskStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [finalSummary, setFinalSummary] = useState('');
  // [4.3] Token cost tracking
  const [totalPromptTokens, setTotalPromptTokens] = useState(0);
  const [totalCompletionTokens, setTotalCompletionTokens] = useState(0);
  // [1.2] Abort controller ref
  const abortControllerRef = useRef<AbortController | null>(null);
  // [4.5] Engine ref for trace export
  const engineRef = useRef<ServerlessDevAgentEngine | null>(null);
  // [5.2] Checkpoint state
  const [checkpoints, setCheckpoints] = useState<CheckpointSummary[]>([]);
  const [resumeCheckpointId, setResumeCheckpointId] = useState<string | undefined>(undefined);
  const [lastCheckpointStep, setLastCheckpointStep] = useState<number>(0);
  // [5.5/5.6] Feature flags
  const [enableSemanticMemory, setEnableSemanticMemory] = useState(true);
  const [enableSpeculativeExec, setEnableSpeculativeExec] = useState(true);
  // [5.1] MCP server count
  const [mcpServerCount, setMcpServerCount] = useState(0);

  useEffect(() => {
    if (openWorkspacePath) setWorkspacePath(openWorkspacePath);
  }, [openWorkspacePath]);

  // [5.2] Load saved checkpoints on mount
  useEffect(() => {
    listCheckpoints().then(cps => {
      const incomplete = cps.filter(c => !c.completed);
      setCheckpoints(incomplete);
    }).catch(() => {});
    setMcpServerCount(mcpRegistry.getServers().filter(s => s.enabled).length);
  }, []);

  const addLog = (log: Omit<StepLog, 'id' | 'timestamp'>) => {
    setLogs(prev => [...prev, {
      ...log,
      id: `log-${Date.now()}-${Math.random()}`,
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  // [1.2] Stop button handler
  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsRunning(false);
    setTaskStatus('failed');
    addLog({ type: 'error', content: '🛑 Task manually stopped by user.' });
  }, []);

  // [4.5] Export trace
  const handleExportTrace = useCallback(() => {
    if (!engineRef.current) return;
    const md = engineRef.current.exportTrace('markdown');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `agent-trace-${Date.now()}.md`; a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleStartTask = async () => {
    if (!taskPrompt.trim()) return;

    abortControllerRef.current = new AbortController();
    setTotalPromptTokens(0);
    setTotalCompletionTokens(0);
    setIsRunning(true);
    setTaskStatus('running');
    setLogs([]);
    setFinalSummary('');

    addLog({
      type: 'thought',
      content: `🚀 Launching ServerlessDevAgent in Autonomous Mode...\nActive Model: ${activeModel}\nCapability Mode: ${selectedCapability.toUpperCase()}\nTarget Workspace: ${workspacePath}`
    });

    const engine = new ServerlessDevAgentEngine(`session-${Date.now()}`, workspacePath);
    engineRef.current = engine;

    const result = await engine.executeTask(taskPrompt, {
      model: activeModel,
      workspacePath,
      maxIterations: 25,
      capability: selectedCapability,  // [1.3]
      signal: abortControllerRef.current.signal, // [1.2]
      // ── Phase 5 options ───────────────────────────────────────────────────
      resumeFromCheckpointId: resumeCheckpointId,  // [5.2]
      enableCheckpointing: true,                   // [5.2]
      enableSemanticMemory,                         // [5.5]
      enableSpeculativeExec,                        // [5.6]
      onToken: () => {}, // streaming tokens handled via thoughts
      onThought: (thought) => {
        addLog({ type: 'thought', content: thought });
      },
      onToolStart: (toolName, args) => {
        addLog({ type: 'tool_start', content: `Executing Tool: ${toolName}`, toolName, args });
      },
      onToolEnd: (toolName, toolResult) => {
        addLog({
          type: 'tool_end',
          content: toolResult.success ? `Tool "${toolName}" executed successfully` : `Tool "${toolName}" failed: ${toolResult.error}`,
          toolName,
          result: toolResult
        });
      },
      // [4.1] Wire activity events to aiStore
      onActivity: (type, description, metadata) => {
        addActivityEvent({ id: `ae-${Date.now()}`, timestamp: new Date().toISOString(), type: type as any, description, metadata });
      },
      // [4.3] Accumulate token costs
      onCost: (pt, ct) => {
        setTotalPromptTokens(prev => prev + pt);
        setTotalCompletionTokens(prev => prev + ct);
      },
      // [5.2] Track checkpoint saves
      onCheckpointSaved: (_id, step) => {
        setLastCheckpointStep(step);
      },
    });

    setIsRunning(false);
    if (result.success) {
      setTaskStatus('completed');
      setFinalSummary(result.summary);
      addLog({ type: 'completion', content: `🎉 Task Completed Successfully in ${result.stepsCount} steps!` });
    } else {
      setTaskStatus('failed');
      addLog({ type: 'error', content: `⚠️ Task Execution Ended: ${result.summary}` });
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      backgroundColor: 'var(--bg-primary)',
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-sans)',
      padding: '20px',
      gap: '20px',
      overflowY: 'auto'
    }}>
      {/* Header Banner */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 20px',
        background: 'var(--bg-secondary)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Cpu size={28} color="var(--accent)" />
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>ServerlessDevAgent</h2>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Pure React + Tauri Desktop Autonomous AI App Development Engine
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ModelSelector />
          {/* [4.3] Cost display */}
          {(totalPromptTokens > 0 || totalCompletionTokens > 0) && (
            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', textAlign: 'right', lineHeight: 1.4 }}>
              <div>↑ {totalPromptTokens.toLocaleString()} in</div>
              <div>↓ {totalCompletionTokens.toLocaleString()} out</div>
            </div>
          )}
          {/* [4.5] Export trace button */}
          {taskStatus !== 'idle' && (
            <button onClick={handleExportTrace} title="Export execution trace" style={{
              padding: '6px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)',
              backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px'
            }}>
              <Download size={12} /> Trace
            </button>
          )}
          {/* [1.2] Stop button */}
          {isRunning && (
            <button onClick={handleStop} style={{
              padding: '6px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--error)',
              backgroundColor: 'var(--error-muted)', color: 'var(--error)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600
            }}>
              <StopCircle size={14} /> Stop
            </button>
          )}
          <div style={{
            padding: '6px 12px',
            borderRadius: 'var(--radius-full)',
            backgroundColor: isRunning ? 'var(--info-muted)' : taskStatus === 'completed' ? 'var(--success-muted)' : 'var(--bg-elevated)',
            color: isRunning ? 'var(--info)' : taskStatus === 'completed' ? 'var(--success)' : 'var(--text-secondary)',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            border: `1px solid ${isRunning ? 'var(--info)' : taskStatus === 'completed' ? 'var(--success)' : 'var(--border)'}`
          }}>
            {isRunning ? <Terminal className="animate-spin" size={14} /> : taskStatus === 'completed' ? <CheckCircle2 size={14} /> : null}
            {isRunning ? 'AUTONOMOUS EXECUTING' : taskStatus === 'completed' ? 'TASK COMPLETED' : 'READY'}
          </div>
        </div>
      </div>

      {/* Capability Selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        <button
          onClick={() => setSelectedCapability('new_project')}
          style={{
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            border: `2px solid ${selectedCapability === 'new_project' ? 'var(--accent)' : 'var(--border-subtle)'}`,
            backgroundColor: selectedCapability === 'new_project' ? 'var(--accent-muted)' : 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'all var(--transition-fast)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <FolderOpen size={18} color="var(--accent)" />
            <strong style={{ fontSize: '14px' }}>1. New Project Dev</strong>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Generate full projects from scratch with neat structure.</span>
        </button>

        <button
          onClick={() => setSelectedCapability('code_mod')}
          style={{
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            border: `2px solid ${selectedCapability === 'code_mod' ? 'var(--accent)' : 'var(--border-subtle)'}`,
            backgroundColor: selectedCapability === 'code_mod' ? 'var(--accent-muted)' : 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'all var(--transition-fast)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Wrench size={18} color="var(--info)" />
            <strong style={{ fontSize: '14px' }}>2. Code Gen &amp; Edit</strong>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Generate new files, apply surgical line updates &amp; bug fixes.</span>
        </button>

        <button
          onClick={() => setSelectedCapability('research')}
          style={{
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            border: `2px solid ${selectedCapability === 'research' ? 'var(--accent)' : 'var(--border-subtle)'}`,
            backgroundColor: selectedCapability === 'research' ? 'var(--accent-muted)' : 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'all var(--transition-fast)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Search size={18} color="var(--success)" />
            <strong style={{ fontSize: '14px' }}>3. Research &amp; Query</strong>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Search web, documentation, NPM, PyPI &amp; GitHub repos.</span>
        </button>
      </div>

      {/* Phase 5 Advanced Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        {/* [5.1] MCP Servers indicator */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
          borderRadius: 'var(--radius-full)', backgroundColor: mcpServerCount > 0 ? 'var(--accent-muted)' : 'var(--bg-secondary)',
          border: `1px solid ${mcpServerCount > 0 ? 'var(--accent)' : 'var(--border)'}`, fontSize: '12px', color: 'var(--text-secondary)'
        }}>
          <Database size={13} color={mcpServerCount > 0 ? 'var(--accent)' : 'var(--text-tertiary)'} />
          {mcpServerCount > 0 ? `${mcpServerCount} MCP Server${mcpServerCount > 1 ? 's' : ''} Active` : 'No MCP Servers'}
        </div>

        {/* [5.5] Semantic memory toggle */}
        <button
          onClick={() => setEnableSemanticMemory(v => !v)}
          title="Toggle Ollama hybrid semantic memory for cross-session context retrieval"
          style={{
            display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
            borderRadius: 'var(--radius-full)', backgroundColor: enableSemanticMemory ? 'var(--success-muted)' : 'var(--bg-secondary)',
            border: `1px solid ${enableSemanticMemory ? 'var(--success)' : 'var(--border)'}`,
            color: enableSemanticMemory ? 'var(--success)' : 'var(--text-tertiary)', fontSize: '12px', cursor: 'pointer'
          }}
        >
          <Database size={13} /> Semantic Memory {enableSemanticMemory ? 'ON' : 'OFF'}
        </button>

        {/* [5.6] Speculative exec toggle */}
        <button
          onClick={() => setEnableSpeculativeExec(v => !v)}
          title="Toggle speculative tool pre-fetch (pre-executes likely next tool call)"
          style={{
            display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
            borderRadius: 'var(--radius-full)', backgroundColor: enableSpeculativeExec ? 'var(--warning-muted)' : 'var(--bg-secondary)',
            border: `1px solid ${enableSpeculativeExec ? 'var(--warning)' : 'var(--border)'}`,
            color: enableSpeculativeExec ? 'var(--warning)' : 'var(--text-tertiary)', fontSize: '12px', cursor: 'pointer'
          }}
        >
          <Zap size={13} /> Speculative Exec {enableSpeculativeExec ? 'ON' : 'OFF'}
        </button>

        {/* [5.2] Checkpoint resume picker */}
        {checkpoints.length > 0 && !isRunning && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <GitBranch size={13} color="var(--accent)" />
            <select
              value={resumeCheckpointId ?? ''}
              onChange={e => setResumeCheckpointId(e.target.value || undefined)}
              style={{
                padding: '5px 8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--accent)',
                backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: '12px', cursor: 'pointer'
              }}
            >
              <option value="">▶ Start Fresh</option>
              {checkpoints.map(cp => (
                <option key={cp.id} value={cp.id}>
                  🔄 Resume: {cp.title.slice(0, 35)}… (step {cp.stepsCompleted})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* [5.2] Checkpoint saved indicator */}
        {isRunning && lastCheckpointStep > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--info)' }}>
            <RefreshCw size={11} /> Checkpoint at step {lastCheckpointStep}
          </div>
        )}
      </div>

      {/* Input Configuration */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: 'var(--bg-secondary)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            placeholder="Target Workspace Path (e.g. ./my-app or .)"
            value={workspacePath}
            onChange={(e) => setWorkspacePath(e.target.value)}
            style={{
              width: '240px',
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: '13px'
            }}
          />
          <button
            disabled={isRunning || !taskPrompt.trim()}
            onClick={handleStartTask}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 24px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: isRunning ? 'var(--bg-elevated)' : 'var(--accent)',
              color: isRunning ? 'var(--text-secondary)' : 'var(--accent-text)',
              border: `1px solid ${isRunning ? 'var(--border)' : 'var(--accent)'}`,
              fontWeight: 600,
              cursor: isRunning ? 'not-allowed' : 'pointer'
            }}
          >
            <Play size={16} /> {isRunning ? 'Running Task...' : 'Run ServerlessDevAgent'}
          </button>
        </div>

        <textarea
          rows={4}
          placeholder="Describe your project development or coding task (e.g. Build a React + Vite dashboard with charts and dark theme, or search for latest gold prices and create a summary file)..."
          value={taskPrompt}
          onChange={(e) => setTaskPrompt(e.target.value)}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
            backgroundColor: 'var(--bg-input)',
            color: 'var(--text-primary)',
            fontSize: '13px',
            resize: 'vertical'
          }}
        />
      </div>

      {/* Completion Summary Banner */}
      {finalSummary && (
        <div style={{
          padding: '14px 18px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--success-muted)',
          border: '1px solid var(--success)',
          color: 'var(--text-primary)',
          fontSize: '14px'
        }}>
          <strong>🎉 Task Completion Summary:</strong>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>{finalSummary}</p>
        </div>
      )}

      {/* Live Execution Logs Timeline */}
      <div style={{
        flex: 1,
        backgroundColor: 'var(--bg-primary)',
        borderRadius: 'var(--radius-md)',
        padding: '16px',
        border: '1px solid var(--border-subtle)',
        fontFamily: 'var(--font-mono)',
        fontSize: '12px',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', color: 'var(--text-secondary)' }}>
          <span>AUTONOMOUS EXECUTION TIMELINE</span>
          <span>{logs.length} Steps</span>
        </div>

        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-tertiary)', textAlign: 'center', padding: '40px 0' }}>
            No task active. Enter a prompt above and click "Run ServerlessDevAgent".
          </div>
        ) : (
          logs.map(log => (
            <div key={log.id} style={{ marginBottom: '12px', borderLeft: `3px solid ${log.type === 'error' ? 'var(--error)' : log.type === 'tool_end' ? (log.result?.success ? 'var(--success)' : 'var(--warning)') : 'var(--accent)'}`, paddingLeft: '10px' }}>
              <div style={{ color: 'var(--text-tertiary)', fontSize: '11px', marginBottom: '2px' }}>
                [{log.timestamp}] {log.toolName ? `TOOL: ${log.toolName}` : log.type.toUpperCase()}
              </div>
              <div style={{ whiteSpace: 'pre-wrap', color: log.type === 'error' ? 'var(--error)' : 'var(--text-primary)' }}>
                {log.content}
              </div>
              {log.result && (
                <div style={{ marginTop: '4px', backgroundColor: 'var(--bg-secondary)', padding: '8px', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', maxHeight: '150px', overflowY: 'auto' }}>
                  {log.result.output || log.result.error}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
