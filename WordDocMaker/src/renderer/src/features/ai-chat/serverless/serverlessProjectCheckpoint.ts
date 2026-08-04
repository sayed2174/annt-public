/**
 * 💾 Serverless Project Checkpoint — [5.2]
 * Long-horizon project persistence for multi-session agent workflows.
 *
 * Enables agents to stop mid-task and resume from a saved checkpoint
 * in a future session — including full conversation history, task plan,
 * modified file registry, token counts, and step trace.
 *
 * Storage: IndexedDB database "awms-checkpoints" (survives app restart).
 *
 * Integration:
 *  - ServerlessDevAgentEngine calls saveCheckpoint() at the end of each step.
 *  - On startup, the UI can call listCheckpoints() and pass the rehydrated
 *    state to engine.resumeFromCheckpoint() instead of starting fresh.
 */

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface AgentCheckpoint {
  /** Unique checkpoint id — stable across saves */
  id: string;
  /** Human-readable task title (first 100 chars of userTask) */
  title: string;
  /** The original user task prompt */
  userTask: string;
  /** Workspace path at the time of save */
  workspacePath: string;
  /** Conversation history at save point */
  conversationHistory: { role: string; content: string }[];
  /** List of files modified in this session */
  modifiedFiles: string[];
  /** Step count at save point */
  stepsCompleted: number;
  /** Accumulated prompt tokens */
  totalPromptTokens: number;
  /** Accumulated completion tokens */
  totalCompletionTokens: number;
  /** Whether the task finished successfully */
  completed: boolean;
  /** ISO string of when this checkpoint was last updated */
  saved_at: string;
  /** Optional agent capability mode */
  capability?: string;
  /** Optional task plan DAG (JSON-serialised) */
  planSnapshot?: string;
}

export interface CheckpointSummary {
  id: string;
  title: string;
  workspacePath: string;
  stepsCompleted: number;
  completed: boolean;
  saved_at: string;
  capability?: string;
}

// ─── IndexedDB Setup ───────────────────────────────────────────────────────────

const CP_DB_NAME = 'awms-checkpoints';
const CP_DB_VERSION = 1;
const CP_STORE = 'checkpoints';

let _db: IDBDatabase | null = null;

async function getCPDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(CP_DB_NAME, CP_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CP_STORE)) {
        const store = db.createObjectStore(CP_STORE, { keyPath: 'id' });
        store.createIndex('saved_at', 'saved_at', { unique: false });
        store.createIndex('completed', 'completed', { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

// ─── Core API ──────────────────────────────────────────────────────────────────

/**
 * Persist (or update) a checkpoint.
 * Call this after every agent step so progress is not lost.
 */
export async function saveCheckpoint(cp: AgentCheckpoint): Promise<void> {
  try {
    const db = await getCPDB();
    const tx = db.transaction(CP_STORE, 'readwrite');
    tx.objectStore(CP_STORE).put({ ...cp, saved_at: new Date().toISOString() });
  } catch { /* non-fatal */ }
}

/** Load a full checkpoint by id. Returns null if not found. */
export async function loadCheckpoint(id: string): Promise<AgentCheckpoint | null> {
  try {
    const db = await getCPDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(CP_STORE, 'readonly');
      const req = tx.objectStore(CP_STORE).get(id);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch { return null; }
}

/** List all checkpoints as lightweight summaries (no conversation history). */
export async function listCheckpoints(): Promise<CheckpointSummary[]> {
  try {
    const db = await getCPDB();
    const all: AgentCheckpoint[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(CP_STORE, 'readonly');
      const req = tx.objectStore(CP_STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    return all
      .sort((a, b) => b.saved_at.localeCompare(a.saved_at))
      .map(cp => ({
        id: cp.id,
        title: cp.title,
        workspacePath: cp.workspacePath,
        stepsCompleted: cp.stepsCompleted,
        completed: cp.completed,
        saved_at: cp.saved_at,
        capability: cp.capability,
      }));
  } catch { return []; }
}

/** Delete a checkpoint by id. */
export async function deleteCheckpoint(id: string): Promise<void> {
  try {
    const db = await getCPDB();
    const tx = db.transaction(CP_STORE, 'readwrite');
    tx.objectStore(CP_STORE).delete(id);
  } catch { /* non-fatal */ }
}

/** Delete all completed checkpoints older than `maxAgeDays` days. */
export async function pruneOldCheckpoints(maxAgeDays = 7): Promise<number> {
  try {
    const db = await getCPDB();
    const all: AgentCheckpoint[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(CP_STORE, 'readonly');
      const req = tx.objectStore(CP_STORE).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    const cutoff = Date.now() - maxAgeDays * 86_400_000;
    const toDelete = all.filter(
      cp => cp.completed && new Date(cp.saved_at).getTime() < cutoff
    );
    if (toDelete.length === 0) return 0;
    const tx = db.transaction(CP_STORE, 'readwrite');
    const store = tx.objectStore(CP_STORE);
    for (const cp of toDelete) store.delete(cp.id);
    return toDelete.length;
  } catch { return 0; }
}

// ─── ID helpers ────────────────────────────────────────────────────────────────

/** Generate a stable checkpoint ID from session prefix + task content hash. */
export function makeCheckpointId(sessionId: string, userTask: string): string {
  // Simple FNV-1a hash of the task text for stability
  let h = 0x811c9dc5;
  for (let i = 0; i < Math.min(userTask.length, 256); i++) {
    h ^= userTask.charCodeAt(i);
    h = (Math.imul(h, 0x01000193) >>> 0);
  }
  return `cp-${sessionId.slice(0, 12)}-${h.toString(16)}`;
}
