/**
 * 🤖 Advanced Agent Types
 * Used by AgentTreePanel, ActivityTimeline, and aiStore.
 */

export type AgentNodeStatus = 'pending' | 'running' | 'complete' | 'failed' | 'retrying' | 'skipped'

export interface AgentTreeNode {
  agentId: string
  workerId: string         // IntentType value e.g. "code_generator"
  workerType: string
  parentId: string | null  // null = supervisor root
  taskId: string
  status: AgentNodeStatus
  instruction: string
  toolCallCount: number
  filesModified: string[]
  children: string[]       // child agentIds
  spawnedAt: number        // Date.now()
  completedAt?: number
}

export interface ActivityEvent {
  id: string
  timestamp: string
  type:
    | 'agent_spawned'
    | 'agent_complete'
    | 'task_status_update'
    | 'task_ledger_snapshot'
    | 'blackboard_update'
    | 'context_compressed'
    | 'file_modified'
    | 'file_created'
    | 'error_detected'
    | 'supervisor_plan'
    | 'supervisor_thinking'
    | 'thought'
    | 'tool_call'
  agentId?: string
  workerType?: string
  taskId?: string
  description: string
  metadata?: Record<string, any>
}

export interface TaskLedgerEntry {
  task_id: string
  worker_type: string
  agent_id: string
  status: AgentNodeStatus
  instruction: string
  files_to_focus: string[]
  depends_on: string[]
  expected_output: string
  priority: number
  created_at: string
  started_at?: string
  completed_at?: string
  output_summary: string
  files_modified: string[]
  tool_calls_made: number
  error?: string
  children: string[]
}

export interface BlackboardEntry {
  key: string
  value_preview: string
  written_by: string
}
