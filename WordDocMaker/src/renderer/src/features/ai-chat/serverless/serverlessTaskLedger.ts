/**
 * 📋 Serverless Agent Task Ledger — v2
 * Tracks multi-agent tasks, sub-tasks, statuses, and dependency graphs.
 *
 * Upgrades:
 *  - [1.4] IndexedDB write-through: survives page refresh and HMR.
 *  - [3.3] DAG-ready: tasks carry a `depends_on` array and a `parallel` flag.
 */

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';

export interface LedgerTask {
  id: string;
  session_id: string;
  agent_id: string;
  worker_type: string;
  title: string;
  description?: string;
  status: TaskStatus;
  progress_pct: number;
  /** DAG dependencies — task IDs that must complete before this task starts. [3.3] */
  dependencies: string[];
  /** Whether this task can run in parallel with siblings. [3.3] */
  parallel?: boolean;
  created_at: string;
  updated_at: string;
  started_at?: string;
  completed_at?: string;
  error?: string;
  files_affected?: string[];
}

// ─── In-memory primary cache ──────────────────────────────────────────────────

const LEDGER_STORE: Record<string, Record<string, LedgerTask>> = {};

// ─── IndexedDB persistence [1.4] ─────────────────────────────────────────────

const TL_DB_NAME = 'awms-task-ledger';
const TL_DB_VERSION = 1;
const TL_STORE = 'tasks';

let _db: IDBDatabase | null = null;

async function getTLDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(TL_DB_NAME, TL_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(TL_STORE)) {
        const store = db.createObjectStore(TL_STORE, { keyPath: 'id' });
        store.createIndex('session_id', 'session_id', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

async function persistTask(task: LedgerTask): Promise<void> {
  try {
    const db = await getTLDB();
    const tx = db.transaction(TL_STORE, 'readwrite');
    tx.objectStore(TL_STORE).put(task);
  } catch { /* non-fatal */ }
}

export async function rehydrateTaskLedger(sessionId: string): Promise<void> {
  try {
    const db = await getTLDB();
    const tasks: LedgerTask[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(TL_STORE, 'readonly');
      const idx = tx.objectStore(TL_STORE).index('session_id');
      const req = idx.getAll(sessionId);
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    if (!LEDGER_STORE[sessionId]) LEDGER_STORE[sessionId] = {};
    for (const t of tasks) {
      LEDGER_STORE[sessionId][t.id] = t;
    }
  } catch { /* non-fatal */ }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function getTaskLedger(sessionId: string): LedgerTask[] {
  if (!LEDGER_STORE[sessionId]) LEDGER_STORE[sessionId] = {};
  return Object.values(LEDGER_STORE[sessionId]).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function createTask(
  sessionId: string,
  agentId: string,
  workerType: string,
  title: string,
  description?: string,
  dependencies: string[] = [],
  customTaskId?: string,
  parallel = false
): LedgerTask {
  if (!LEDGER_STORE[sessionId]) LEDGER_STORE[sessionId] = {};
  const taskId = customTaskId || `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const task: LedgerTask = {
    id: taskId,
    session_id: sessionId,
    agent_id: agentId,
    worker_type: workerType,
    title,
    description,
    status: 'pending',
    progress_pct: 0,
    dependencies,
    parallel,
    created_at: now,
    updated_at: now,
  };
  LEDGER_STORE[sessionId][taskId] = task;
  persistTask(task);
  return task;
}

export function updateTaskStatus(
  sessionId: string,
  taskId: string,
  status: TaskStatus,
  progressPct?: number,
  error?: string,
  filesAffected?: string[]
): LedgerTask | null {
  const ledger = LEDGER_STORE[sessionId];
  if (!ledger || !ledger[taskId]) return null;

  const task = ledger[taskId];
  task.status = status;
  task.updated_at = new Date().toISOString();

  if (progressPct !== undefined) task.progress_pct = progressPct;
  if (status === 'in_progress' && !task.started_at) task.started_at = task.updated_at;
  if (status === 'completed' || status === 'failed' || status === 'cancelled') {
    task.completed_at = task.updated_at;
    task.progress_pct = status === 'completed' ? 100 : task.progress_pct;
  }
  if (error) task.error = error;
  if (filesAffected) task.files_affected = filesAffected;

  persistTask(task);
  return task;
}

/** [3.3] Return all tasks whose dependencies are all in the completed set. */
export function getReadyTasks(sessionId: string, completedIds: Set<string>): LedgerTask[] {
  return getTaskLedger(sessionId).filter(t =>
    t.status === 'pending' &&
    t.dependencies.every(dep => completedIds.has(dep))
  );
}

/** [3.3] Return groups of tasks that can run in parallel. */
export function buildExecutionWaves(sessionId: string): LedgerTask[][] {
  const all = getTaskLedger(sessionId);
  const completedIds = new Set<string>();
  const waves: LedgerTask[][] = [];
  let remaining = [...all];

  while (remaining.length > 0) {
    const ready = remaining.filter(t =>
      t.dependencies.every(dep => completedIds.has(dep))
    );
    if (ready.length === 0) {
      // Deadlock guard: force next task through
      waves.push([remaining[0]]);
      completedIds.add(remaining[0].id);
      remaining = remaining.slice(1);
    } else {
      waves.push(ready);
      for (const t of ready) completedIds.add(t.id);
      remaining = remaining.filter(t => !ready.includes(t));
    }
  }
  return waves;
}

export function formatTaskLedgerSummary(sessionId: string): string {
  const tasks = getTaskLedger(sessionId);
  if (tasks.length === 0) return 'No tasks registered.';
  return tasks.map(t => `- Task [${t.id}] (${t.worker_type}): ${t.title} [Status: ${t.status.toUpperCase()}]`).join('\n');
}

export async function clearTaskLedger(sessionId: string): Promise<void> {
  delete LEDGER_STORE[sessionId];
  try {
    const db = await getTLDB();
    const tx = db.transaction(TL_STORE, 'readwrite');
    const store = tx.objectStore(TL_STORE);
    const idx = store.index('session_id');
    const req = idx.openCursor(IDBKeyRange.only(sessionId));
    req.onsuccess = () => {
      const cursor = (req as IDBRequest).result as IDBCursorWithValue | null;
      if (cursor) { cursor.delete(); cursor.continue(); }
    };
  } catch { /* non-fatal */ }
}
