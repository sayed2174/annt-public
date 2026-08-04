import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play, CheckCircle2, Terminal, Cpu, FolderOpen, Search, Wrench,
  FileCode, Layers, RefreshCw, Sparkles,
  Code, ArrowUpRight, Box, ShieldCheck,
  Settings, X, RotateCcw, Zap, AlertTriangle, Clock, Hash,
  Thermometer, Info, StopCircle
} from 'lucide-react';
import { ServerlessDevAgentEngine } from '../../services/agent/serverlessDevAgentEngine';
import { AgentToolResult } from './serverless/serverlessAgentTools';
import { ModelSelector } from '../../components/common/ModelSelector';
import { useAIStore } from '../../stores/aiStore';
import { useFileStore } from '../../stores/fileStore';
import { useEditorStore } from '../../stores/editorStore';

// ─── Types ──────────────────────────────────────────────────────────────────

interface StepLog {
  id: string;
  type: 'thought' | 'tool_start' | 'tool_end' | 'completion' | 'error';
  content: string;
  toolName?: string;
  args?: any;
  result?: AgentToolResult;
  timestamp: string;
}

interface AgentSettings {
  maxIterations: number;
  temperature: number;
  streaming: boolean;
  verboseLogging: boolean;
  retryOnError: boolean;
  retryCount: number;
  timeoutMs: number;
  systemPromptSuffix: string;
  allowFileDelete: boolean;
  allowNetworkFetch: boolean;
  allowShellCommands: boolean;
  outputLanguage: string;
}

const DEFAULT_SETTINGS: AgentSettings = {
  maxIterations: 30,
  temperature: 0.3,
  streaming: false,
  verboseLogging: true,
  retryOnError: true,
  retryCount: 2,
  timeoutMs: 120000,
  systemPromptSuffix: '',
  allowFileDelete: false,
  allowNetworkFetch: true,
  allowShellCommands: true,
  outputLanguage: 'TypeScript',
};

// ─── Reusable Setting Row Components ────────────────────────────────────────

const SettingLabel: React.FC<{ label: string; desc?: string }> = ({ label, desc }) => (
  <div style={{ flex: 1 }}>
    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
    {desc && <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>{desc}</div>}
  </div>
);

const Toggle: React.FC<{ value: boolean; onChange: (v: boolean) => void; color?: string }> = ({
  value, onChange, color = 'var(--accent)'
}) => (
  <button
    onClick={() => onChange(!value)}
    style={{
      position: 'relative',
      width: '40px',
      height: '22px',
      borderRadius: '11px',
      border: 'none',
      cursor: 'pointer',
      backgroundColor: value ? color : 'var(--border)',
      transition: 'background-color var(--transition-normal)',
      flexShrink: 0
    }}
  >
    <span style={{
      position: 'absolute',
      top: '3px',
      left: value ? '21px' : '3px',
      width: '16px',
      height: '16px',
      borderRadius: '50%',
      backgroundColor: '#ffffff',
      transition: 'left var(--transition-normal)'
    }} />
  </button>
);

const NumberInput: React.FC<{
  value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; unit?: string;
}> = ({ value, onChange, min, max, step = 1, unit }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={e => onChange(Number(e.target.value))}
      style={{
        width: '72px',
        padding: '6px 10px',
        borderRadius: 'var(--radius-md)',
        backgroundColor: 'var(--bg-primary)',
        border: '1px solid var(--border)',
        color: 'var(--text-primary)',
        fontSize: '13px',
        textAlign: 'right',
        fontFamily: 'var(--font-mono)'
      }}
    />
    {unit && <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{unit}</span>}
  </div>
);

const SliderInput: React.FC<{
  value: number; onChange: (v: number) => void;
  min: number; max: number; step: number;
  color?: string;
}> = ({ value, onChange, min, max, step, color = 'var(--accent)' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '140px' }}>
    <input
      type="range"
      min={min} max={max} step={step}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      style={{ flex: 1, accentColor: color }}
    />
    <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', width: '32px', textAlign: 'right' }}>
      {value}
    </span>
  </div>
);

const SectionDivider: React.FC<{ label: string; icon: React.ReactNode }> = ({ label, icon }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: '8px',
    marginBottom: '12px', marginTop: '4px'
  }}>
    <div style={{ color: 'var(--accent)' }}>{icon}</div>
    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
      {label}
    </span>
    <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-subtle)' }} />
  </div>
);

// ─── Main Studio Component ───────────────────────────────────────────────────

export const ServerlessDevAgentStudio: React.FC = () => {
  const activeModel = useAIStore(s => s.model);
  const openWorkspacePath = useFileStore(s => s.workspacePath);
  const addTab = useEditorStore(s => s.addTab);

  const [taskPrompt, setTaskPrompt] = useState('');
  const [workspacePath, setWorkspacePath] = useState(openWorkspacePath || '.');
  const [selectedCapability, setSelectedCapability] = useState<'new_project' | 'code_mod' | 'research'>('new_project');
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<StepLog[]>([]);
  const [taskStatus, setTaskStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
  const [finalSummary, setFinalSummary] = useState('');
  const [activeStudioTab, setActiveStudioTab] = useState<'timeline' | 'files' | 'terminal'>('timeline');
  const [createdFiles, setCreatedFiles] = useState<string[]>([]);
  const [terminalOutputs, setTerminalOutputs] = useState<string[]>([]);

  // ── Settings state ────────────────────────────────────────────────────────
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsPanelRef = useRef<HTMLDivElement>(null);
  // Cancellation flag — set to true to abort the running loop
  const cancelledRef = useRef(false);

  const updateSetting = <K extends keyof AgentSettings>(key: K, value: AgentSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  // Close settings panel on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (settingsPanelRef.current && !settingsPanelRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    if (settingsOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [settingsOpen]);

  // Auto-sync workspace path when an open directory changes in the File Explorer
  useEffect(() => {
    if (openWorkspacePath) {
      setWorkspacePath(openWorkspacePath);
    }
  }, [openWorkspacePath]);

  const addLog = (log: Omit<StepLog, 'id' | 'timestamp'>) => {
    const newLog: StepLog = {
      ...log,
      id: `log-${Date.now()}-${Math.random()}`,
      timestamp: new Date().toLocaleTimeString()
    };
    setLogs(prev => [...prev, newLog]);

    if (log.result && log.toolName && ['edit_file', 'write_file', 'replace_lines'].includes(log.toolName)) {
      const filePath = log.args?.path || log.args?.file;
      if (filePath && !createdFiles.includes(filePath)) {
        setCreatedFiles(prev => [...prev, filePath]);
      }
    }

    if (log.toolName === 'execute_terminal_command' && log.result?.output) {
      setTerminalOutputs(prev => [...prev, `> ${log.args?.command || 'command'}\n${log.result?.output}`]);
    }
  };

  const handleStopTask = useCallback(() => {
    cancelledRef.current = true;
    setIsRunning(false);
    setTaskStatus('failed');
    setLogs(prev => [...prev, {
      id: `log-stop-${Date.now()}`,
      type: 'error' as const,
      content: '🛑 Task manually stopped by user.',
      timestamp: new Date().toLocaleTimeString()
    }]);
  }, []);

  const handleStartTask = async () => {
    if (!taskPrompt.trim()) return;
    cancelledRef.current = false;

    setIsRunning(true);
    setTaskStatus('running');
    setLogs([]);
    setFinalSummary('');
    setCreatedFiles([]);
    setTerminalOutputs([]);

    addLog({
      type: 'thought',
      content: [
        `🚀 Studio Engine Starting Autonomous Agent...`,
        `Model: ${activeModel}`,
        `Capability Mode: ${selectedCapability.toUpperCase()}`,
        `Workspace: ${workspacePath}`,
        `Max Iterations: ${settings.maxIterations}`,
        `Temperature: ${settings.temperature}`,
        `Retry On Error: ${settings.retryOnError} (${settings.retryCount}x)`,
        `Timeout: ${settings.timeoutMs / 1000}s`,
        `Shell Commands: ${settings.allowShellCommands ? 'Enabled' : 'Disabled'}`,
        `Network Fetch: ${settings.allowNetworkFetch ? 'Enabled' : 'Disabled'}`,
      ].join('\n')
    });

    const engine = new ServerlessDevAgentEngine(`session-${Date.now()}`, workspacePath);

    const result = await engine.executeTask(taskPrompt, {
      model: activeModel,
      workspacePath,
      maxIterations: settings.maxIterations,
      temperature: settings.temperature,
      retryOnError: settings.retryOnError,
      retryCount: settings.retryCount,
      timeoutMs: settings.timeoutMs,
      allowShellCommands: settings.allowShellCommands,
      allowNetworkFetch: settings.allowNetworkFetch,
      allowFileDelete: settings.allowFileDelete,
      verboseLogging: settings.verboseLogging,
      systemPromptSuffix: settings.systemPromptSuffix,
      onThought: (thought: string) => {
        if (cancelledRef.current) return;
        addLog({ type: 'thought', content: thought });
      },
      onToolStart: (toolName: string, args: any) => {
        if (cancelledRef.current) return;
        addLog({ type: 'tool_start', content: `Tool Call Dispatched: ${toolName}`, toolName, args });
      },
      onToolEnd: (toolName: string, toolResult: AgentToolResult) => {
        if (cancelledRef.current) return;
        addLog({
          type: 'tool_end',
          content: toolResult.success
            ? `Tool "${toolName}" returned success.`
            : `Tool "${toolName}" failed: ${toolResult.error}`,
          toolName,
          result: toolResult
        });
      }
    });

    if (cancelledRef.current) return;
    setIsRunning(false);
    if (result.success) {
      setTaskStatus('completed');
      setFinalSummary(result.summary);
      addLog({ type: 'completion', content: `🎉 ServerlessDevAgent completed all tasks successfully in ${result.stepsCount} autonomous iterations.` });
    } else {
      setTaskStatus('failed');
      addLog({ type: 'error', content: `⚠️ ServerlessDevAgent Execution Ended: ${result.summary}` });
    }
  };

  const openFileInEditor = (path: string) => {
    addTab({
      path,
      name: path.split(/[\/\\]/).pop() || path,
      extension: path.split('.').pop() || 'txt',
      content: '',
      language: 'typescript'
    });
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      width: '100%',
      backgroundColor: 'var(--bg-primary)',
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-sans)',
      overflow: 'hidden',
      position: 'relative'
    }}>

      {/* ── Settings Overlay Panel ─────────────────────────────────────────── */}
      {settingsOpen && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.45)',
          zIndex: 100,
          display: 'flex',
          justifyContent: 'flex-end'
        }}>
          <div
            ref={settingsPanelRef}
            style={{
              width: '400px',
              height: '100%',
              backgroundColor: 'var(--bg-secondary)',
              borderLeft: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              animation: 'slideInRight 0.2s ease'
            }}
          >
            {/* Settings Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '18px 20px',
              backgroundColor: 'var(--bg-tertiary)',
              borderBottom: '1px solid var(--border)',
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-muted)',
                  border: '1px solid var(--accent)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Settings size={16} color="var(--accent)" />
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>Agent Configuration</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Tune agentic execution behaviour</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => setSettings(DEFAULT_SETTINGS)}
                  title="Reset to defaults"
                  style={{
                    display: 'flex', alignItems: 'center', gap: '5px',
                    padding: '5px 10px', borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border)',
                    color: 'var(--text-secondary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  <RotateCcw size={11} /> Reset
                </button>
                <button
                  onClick={() => setSettingsOpen(false)}
                  style={{
                    width: '28px', height: '28px', borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border)',
                    color: 'var(--text-secondary)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Settings Body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

              {/* ── Execution Control ─────────────────────────── */}
              <section>
                <SectionDivider label="Execution Control" icon={<Zap size={13} />} />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <SettingLabel
                    label="Max Iterations"
                    desc="Max agent ReAct loop cycles before forced stop"
                  />
                  <NumberInput
                    value={settings.maxIterations}
                    onChange={v => updateSetting('maxIterations', Math.max(1, Math.min(100, v)))}
                    min={1} max={100} unit="steps"
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <SettingLabel
                    label="Execution Timeout"
                    desc="Max time per task before auto-abort"
                  />
                  <NumberInput
                    value={settings.timeoutMs / 1000}
                    onChange={v => updateSetting('timeoutMs', v * 1000)}
                    min={10} max={600} step={10} unit="sec"
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <SettingLabel
                    label="Verbose Logging"
                    desc="Show full thought chains and raw tool args in timeline"
                  />
                  <Toggle
                    value={settings.verboseLogging}
                    onChange={v => updateSetting('verboseLogging', v)}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <SettingLabel
                    label="Streaming Output"
                    desc="Stream token-by-token LLM responses (if supported)"
                  />
                  <Toggle
                    value={settings.streaming}
                    onChange={v => updateSetting('streaming', v)}
                    color="var(--info)"
                  />
                </div>
              </section>

              {/* ── Model Parameters ──────────────────────────── */}
              <section>
                <SectionDivider label="Model Parameters" icon={<Thermometer size={13} />} />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <SettingLabel
                    label="Temperature"
                    desc="0 = deterministic, 1 = creative. Keep low for code."
                  />
                  <SliderInput
                    value={settings.temperature}
                    onChange={v => updateSetting('temperature', v)}
                    min={0} max={1} step={0.05}
                    color="var(--warning)"
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <SettingLabel
                    label="Preferred Language"
                    desc="Hint the agent for default code generation language"
                  />
                  <select
                    value={settings.outputLanguage}
                    onChange={e => updateSetting('outputLanguage', e.target.value)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-primary)',
                      fontSize: '12px',
                      width: '130px'
                    }}
                  >
                    {['TypeScript', 'JavaScript', 'Python', 'Rust', 'Go', 'Java', 'C#', 'PHP', 'Ruby'].map(l => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </section>

              {/* ── Error Handling ────────────────────────────── */}
              <section>
                <SectionDivider label="Error Handling" icon={<AlertTriangle size={13} />} />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <SettingLabel
                    label="Retry On Tool Error"
                    desc="Automatically retry failed tool calls"
                  />
                  <Toggle
                    value={settings.retryOnError}
                    onChange={v => updateSetting('retryOnError', v)}
                    color="var(--success)"
                  />
                </div>

                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  opacity: settings.retryOnError ? 1 : 0.4,
                  pointerEvents: settings.retryOnError ? 'auto' : 'none'
                }}>
                  <SettingLabel
                    label="Max Retry Attempts"
                    desc="How many times to retry a failed tool call"
                  />
                  <NumberInput
                    value={settings.retryCount}
                    onChange={v => updateSetting('retryCount', Math.max(1, Math.min(5, v)))}
                    min={1} max={5} unit="×"
                  />
                </div>
              </section>

              {/* ── Tool Permissions ──────────────────────────── */}
              <section>
                <SectionDivider label="Tool Permissions" icon={<ShieldCheck size={13} />} />

                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SettingLabel
                      label="Allow Shell Commands"
                      desc="Let agent run npm, cargo, git, etc."
                    />
                    <Toggle
                      value={settings.allowShellCommands}
                      onChange={v => updateSetting('allowShellCommands', v)}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SettingLabel
                      label="Allow Network Fetch"
                      desc="Let agent query GitHub, NPM, PyPI, Web URLs"
                    />
                    <Toggle
                      value={settings.allowNetworkFetch}
                      onChange={v => updateSetting('allowNetworkFetch', v)}
                      color="var(--info)"
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SettingLabel
                      label="Allow File Deletion"
                      desc="Let agent remove workspace files (destructive)"
                    />
                    <Toggle
                      value={settings.allowFileDelete}
                      onChange={v => updateSetting('allowFileDelete', v)}
                      color="var(--error)"
                    />
                  </div>
                </div>
              </section>

              {/* ── System Prompt Extension ───────────────────── */}
              <section>
                <SectionDivider label="System Prompt Extension" icon={<Sparkles size={13} />} />
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginBottom: '8px' }}>
                  Appended to the agent's base system prompt to customize behaviour.
                </div>
                <textarea
                  rows={4}
                  value={settings.systemPromptSuffix}
                  onChange={e => updateSetting('systemPromptSuffix', e.target.value)}
                  placeholder="e.g. 'Always use Tailwind CSS for styling. Prefer functional components. Add JSDoc comments to every function.'"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    resize: 'vertical',
                    lineHeight: 1.5,
                    boxSizing: 'border-box'
                  }}
                />
              </section>

              {/* ── Settings Summary Card ─────────────────────── */}
              <div style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--accent-muted)',
                border: '1px solid var(--border)',
                fontSize: '12px',
                color: 'var(--text-secondary)',
                lineHeight: 1.7
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Info size={13} color="var(--accent)" />
                  <span style={{ fontWeight: 700, color: 'var(--accent)' }}>Active Configuration</span>
                </div>
                {[
                  ['Max Steps', `${settings.maxIterations}`],
                  ['Temperature', `${settings.temperature}`],
                  ['Timeout', `${settings.timeoutMs / 1000}s`],
                  ['Retries', settings.retryOnError ? `${settings.retryCount}×` : 'Off'],
                  ['Shell', settings.allowShellCommands ? '✓ Allowed' : '✗ Blocked'],
                  ['Network', settings.allowNetworkFetch ? '✓ Allowed' : '✗ Blocked'],
                  ['File Delete', settings.allowFileDelete ? '⚠ Allowed' : '✓ Blocked'],
                  ['Language', settings.outputLanguage],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-tertiary)' }}>{k}</span>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Settings Footer */}
            <div style={{
              padding: '14px 20px',
              borderTop: '1px solid var(--border)',
              backgroundColor: 'var(--bg-tertiary)',
              display: 'flex',
              justifyContent: 'flex-end',
              flexShrink: 0
            }}>
              <button
                onClick={() => setSettingsOpen(false)}
                style={{
                  padding: '9px 22px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent)',
                  color: 'var(--accent-text)',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                Apply & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Studio Header Toolbar ──────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 24px',
        backgroundColor: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '38px', height: '38px', borderRadius: 'var(--radius-lg)',
            background: 'var(--accent-muted)',
            border: '1px solid var(--accent)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Cpu size={22} color="var(--accent)" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h1 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                ServerlessDevAgent Studio
              </h1>
              <span style={{
                fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--accent-muted)', color: 'var(--accent)',
                border: '1px solid var(--accent)'
              }}>
                TAURI NATIVE
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
              Autonomous Application Development Studio (Frontend, Backend &amp; Full-Stack Engine)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Model Selector */}
          <ModelSelector />

          {/* Settings Button */}
          <button
            onClick={() => setSettingsOpen(prev => !prev)}
            title="Agent Configuration Settings"
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 14px', borderRadius: 'var(--radius-md)',
              backgroundColor: settingsOpen ? 'var(--accent-muted)' : 'var(--bg-elevated)',
              border: `1px solid ${settingsOpen ? 'var(--accent)' : 'var(--border)'}`,
              color: settingsOpen ? 'var(--accent)' : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'all var(--transition-fast)'
            }}
          >
            <Settings size={15} style={{ transition: 'transform 0.3s ease', transform: settingsOpen ? 'rotate(45deg)' : 'rotate(0deg)' }} />
            <span>Settings</span>
            {JSON.stringify(settings) !== JSON.stringify(DEFAULT_SETTINGS) && (
              <span style={{
                width: '7px', height: '7px', borderRadius: '50%',
                backgroundColor: 'var(--accent)', flexShrink: 0
              }} />
            )}
          </button>

          {/* Stop Button — visible only while running */}
          {isRunning && (
            <button
              onClick={handleStopTask}
              title="Stop the running agent task"
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '7px 14px', borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--error-muted)',
                border: '1px solid var(--error)',
                color: 'var(--error)', fontSize: '13px', fontWeight: 700, cursor: 'pointer',
                animation: 'pulse 2s infinite'
              }}
            >
              <StopCircle size={15} /> Stop
            </button>
          )}

          {/* Status Pill */}
          <div style={{
            padding: '6px 14px', borderRadius: 'var(--radius-full)',
            backgroundColor: isRunning ? 'var(--info-muted)' : taskStatus === 'completed' ? 'var(--success-muted)' : 'var(--bg-elevated)',
            color: isRunning ? 'var(--info)' : taskStatus === 'completed' ? 'var(--success)' : 'var(--text-secondary)',
            fontSize: '12px', fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: '8px',
            border: `1px solid ${isRunning ? 'var(--info)' : taskStatus === 'completed' ? 'var(--success)' : 'var(--border)'}`
          }}>
            {isRunning
              ? <RefreshCw className="animate-spin" size={14} />
              : taskStatus === 'completed' ? <CheckCircle2 size={14} />
                : <Box size={14} />
            }
            {isRunning ? 'BUILDING...' : taskStatus === 'completed' ? 'BUILD COMPLETE' : 'STUDIO READY'}
          </div>
        </div>
      </div>


      {/* ── Main Studio Body ───────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Left Control Drawer */}
        <div style={{
          width: '420px', backgroundColor: 'var(--bg-secondary)',
          borderRight: '1px solid var(--border)',
          display: 'flex', flexDirection: 'column',
          padding: '20px', gap: '16px', overflowY: 'auto'
        }}>
          {/* Capability Mode */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Capability Engine Mode
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
              {([
                { id: 'new_project', icon: <FolderOpen size={18} />, label: '1. New Project Scaffolding', desc: 'Create apps from scratch with folder structures', color: 'var(--accent)' },
                { id: 'code_mod',   icon: <Wrench size={18} />,     label: '2. Code Generation & Edit', desc: 'Modify existing codebases & fix bugs',          color: 'var(--info)' },
                { id: 'research',   icon: <Search size={18} />,     label: '3. Web & Registry Research', desc: 'Query Web, NPM, PyPI & GitHub repos',           color: 'var(--success)' },
              ] as const).map(cap => (
                <button
                  key={cap.id}
                  onClick={() => setSelectedCapability(cap.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '12px 14px', borderRadius: 'var(--radius-md)', cursor: 'pointer', textAlign: 'left',
                    border: `1px solid ${selectedCapability === cap.id ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    backgroundColor: selectedCapability === cap.id ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                    color: selectedCapability === cap.id ? 'var(--accent)' : 'var(--text-secondary)',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <span style={{ color: selectedCapability === cap.id ? cap.color : 'var(--text-tertiary)' }}>{cap.icon}</span>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: selectedCapability === cap.id ? 'var(--text-primary)' : 'var(--text-primary)' }}>{cap.label}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: 0.8 }}>{cap.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Workspace Path */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Target Project Workspace
            </label>
            <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
              <input
                type="text"
                value={workspacePath}
                onChange={e => setWorkspacePath(e.target.value)}
                placeholder="Workspace directory path"
                style={{
                  flex: 1, padding: '10px 12px', borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--bg-input)', border: '1px solid var(--border)',
                  color: 'var(--text-primary)', fontSize: '12px', fontFamily: 'var(--font-mono)'
                }}
              />
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '4px', display: 'block' }}>
              Auto-synced with active File Explorer workspace folder.
            </span>
          </div>

          {/* Settings quick-summary inside left panel */}
          <div style={{
            padding: '10px 14px', borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
            display: 'flex', flexWrap: 'wrap', gap: '8px'
          }}>
            {[
              { label: `${settings.maxIterations} steps`, icon: <Hash size={11} /> },
              { label: `T:${settings.temperature}`, icon: <Thermometer size={11} /> },
              { label: `${settings.timeoutMs / 1000}s`, icon: <Clock size={11} /> },
              { label: settings.outputLanguage, icon: <Code size={11} /> },
              ...(settings.allowShellCommands ? [{ label: 'Shell', icon: <Terminal size={11} /> }] : []),
              ...(settings.retryOnError ? [{ label: `Retry×${settings.retryCount}`, icon: <RotateCcw size={11} /> }] : []),
            ].map((item, i) => (
              <span key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '3px 8px', borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)', fontSize: '11px', fontWeight: 600
              }}>
                {item.icon} {item.label}
              </span>
            ))}
            <button
              onClick={() => setSettingsOpen(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '3px 8px', borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--accent-muted)', color: 'var(--accent)',
                fontSize: '11px', fontWeight: 600, border: '1px solid var(--accent)', cursor: 'pointer'
              }}
            >
              <Settings size={11} /> Configure
            </button>
          </div>

          {/* Task Instructions */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Task Instructions
            </label>
            <textarea
              rows={8}
              value={taskPrompt}
              onChange={e => setTaskPrompt(e.target.value)}
              placeholder="Describe your application requirement in detail (e.g. Build a React + Vite dashboard with charts and dark mode, or fix API integration bugs)..."
              style={{
                width: '100%', flex: 1, marginTop: '6px', padding: '12px',
                borderRadius: 'var(--radius-md)', backgroundColor: 'var(--bg-input)',
                border: '1px solid var(--border)', color: 'var(--text-primary)',
                fontSize: '13px', resize: 'none', lineHeight: 1.5
              }}
            />
          </div>

          {/* Run Button */}
          <button
            disabled={isRunning || !taskPrompt.trim()}
            onClick={handleStartTask}
            style={{
              width: '100%', padding: '14px', borderRadius: 'var(--radius-md)',
              background: isRunning ? 'var(--bg-elevated)' : 'var(--accent)',
              color: isRunning ? 'var(--text-secondary)' : 'var(--accent-text)',
              border: `1px solid ${isRunning ? 'var(--border)' : 'var(--accent)'}`,
              fontWeight: 700, fontSize: '14px',
              cursor: isRunning ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
              transition: 'all var(--transition-normal)'
            }}
          >
            {isRunning ? <RefreshCw className="animate-spin" size={18} /> : <Play size={18} />}
            {isRunning ? 'Building Autonomous App...' : 'Run Autonomous Studio'}
          </button>
        </div>

        {/* Right Output Panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}>
          {/* Tab Navigation */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 16px', backgroundColor: 'var(--bg-secondary)',
            borderBottom: '1px solid var(--border)', height: '42px'
          }}>
            <div style={{ display: 'flex', gap: '4px' }}>
              {([
                { id: 'timeline', icon: <Layers size={14} />, label: `Execution Timeline`, count: logs.length },
                { id: 'files',    icon: <FileCode size={14} />, label: `Project Artifacts`, count: createdFiles.length },
                { id: 'terminal', icon: <Terminal size={14} />, label: `Shell Logs`, count: terminalOutputs.length },
              ] as const).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveStudioTab(tab.id)}
                  style={{
                    padding: '8px 16px', cursor: 'pointer',
                    backgroundColor: activeStudioTab === tab.id ? 'var(--bg-primary)' : 'transparent',
                    color: activeStudioTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
                    border: 'none',
                    borderBottom: activeStudioTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
                    fontWeight: 600, fontSize: '13px',
                    display: 'flex', alignItems: 'center', gap: '6px'
                  }}
                >
                  {tab.icon} {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>

          {/* Completion Banner */}
          {finalSummary && (
            <div style={{
              margin: '16px 16px 0 16px', padding: '16px 20px', borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--success-muted)', border: '1px solid var(--success)',
              color: 'var(--success)', fontSize: '14px', display: 'flex', alignItems: 'flex-start', gap: '12px'
            }}>
              <CheckCircle2 size={22} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ fontSize: '15px', color: 'var(--text-primary)' }}>ServerlessDevAgent Complete:</strong>
                <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{finalSummary}</p>
              </div>
            </div>
          )}

          {/* Tab Content */}
          <div style={{ flex: 1, padding: '16px', overflowY: 'auto' }}>
            {activeStudioTab === 'timeline' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {logs.length === 0 ? (
                  <div style={{ color: 'var(--text-tertiary)', textAlign: 'center', padding: '80px 0' }}>
                    <Cpu size={48} style={{ color: 'var(--border)', marginBottom: '12px' }} />
                    <p style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: 'var(--text-secondary)' }}>Studio Autonomous Engine Idle</p>
                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-tertiary)' }}>
                      Configure instructions in the left drawer and click "Run Autonomous Studio".
                    </p>
                  </div>
                ) : logs.map(log => (
                  <div key={log.id} style={{
                    padding: '14px 16px', borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
                    borderLeft: `4px solid ${
                      log.type === 'error' ? 'var(--error)'
                        : log.type === 'completion' ? 'var(--success)'
                          : log.type === 'tool_end' ? (log.result?.success ? 'var(--success)' : 'var(--warning)')
                            : 'var(--accent)'
                    }`
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
                        [{log.timestamp}] {log.toolName ? `TOOL: ${log.toolName}` : log.type.toUpperCase()}
                      </span>
                      {log.result && (
                        <span style={{
                          fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: 'var(--radius-sm)',
                          backgroundColor: log.result.success ? 'var(--success-muted)' : 'var(--error-muted)',
                          color: log.result.success ? 'var(--success)' : 'var(--error)'
                        }}>
                          {log.result.duration_ms}ms
                        </span>
                      )}
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap', color: log.type === 'error' ? 'var(--error)' : 'var(--text-primary)', fontSize: '13px', lineHeight: 1.5 }}>
                      {log.content}
                    </div>
                    {log.result && (
                      <div style={{
                        marginTop: '10px', backgroundColor: 'var(--bg-primary)', padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)',
                        fontFamily: 'var(--font-mono)', fontSize: '12px',
                        maxHeight: '180px', overflowY: 'auto', color: 'var(--text-secondary)'
                      }}>
                        {log.result.output || log.result.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeStudioTab === 'files' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '14px', color: 'var(--text-secondary)' }}>Created / Modified Workspace Artifacts</h3>
                {createdFiles.length === 0 ? (
                  <p style={{ color: 'var(--text-tertiary)', fontSize: '13px' }}>No files generated yet in this run session.</p>
                ) : createdFiles.map((file, idx) => (
                  <div
                    key={idx}
                    onClick={() => openFileInEditor(file)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '12px 16px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                      backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FileCode size={18} color="var(--accent)" />
                      <span style={{ fontSize: '13px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{file}</span>
                    </div>
                    <ArrowUpRight size={16} color="var(--text-tertiary)" />
                  </div>
                ))}
              </div>
            )}

            {activeStudioTab === 'terminal' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '14px', color: 'var(--text-secondary)' }}>Shell Command Output Logs</h3>
                {terminalOutputs.length === 0 ? (
                  <p style={{ color: 'var(--text-tertiary)', fontSize: '13px' }}>No shell commands executed yet.</p>
                ) : terminalOutputs.map((out, idx) => (
                  <div key={idx} style={{
                    padding: '14px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap', color: 'var(--text-primary)'
                  }}>
                    {out}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
