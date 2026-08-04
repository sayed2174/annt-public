/**
 * 📋 Serverless Agent Blackboard System — v2
 * Shared memory store for multi-agent collaboration.
 *
 * Upgrades:
 *  - [1.4] IndexedDB write-through: survives page refresh and HMR.
 *  - Still synchronous for hot-path reads (in-memory cache as primary).
 */

export interface BlackboardEntry {
  key: string;
  value: any;
  set_by_agent: string;
  updated_at: string;
}

// ─── In-memory primary cache ──────────────────────────────────────────────────

const BLACKBOARD_STORE: Record<string, Record<string, BlackboardEntry>> = {};

// ─── IndexedDB persistence [1.4] ─────────────────────────────────────────────

const BB_DB_NAME = 'awms-blackboard';
const BB_DB_VERSION = 1;
const BB_STORE = 'entries';

let _db: IDBDatabase | null = null;

async function getBBDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BB_DB_NAME, BB_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(BB_STORE)) {
        const store = db.createObjectStore(BB_STORE, { keyPath: '_pk' });
        store.createIndex('session_id', 'session_id', { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

/** Fire-and-forget IDB write */
async function persistBBEntry(sessionId: string, key: string, entry: BlackboardEntry): Promise<void> {
  try {
    const db = await getBBDB();
    const tx = db.transaction(BB_STORE, 'readwrite');
    tx.objectStore(BB_STORE).put({ ...entry, session_id: sessionId, _pk: `${sessionId}::${key}` });
  } catch { /* non-fatal */ }
}

/** Load all entries for a session from IDB into the in-memory cache */
export async function rehydrateBlackboard(sessionId: string): Promise<void> {
  try {
    const db = await getBBDB();
    const entries: BlackboardEntry[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(BB_STORE, 'readonly');
      const idx = tx.objectStore(BB_STORE).index('session_id');
      const req = idx.getAll(sessionId);
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    if (!BLACKBOARD_STORE[sessionId]) BLACKBOARD_STORE[sessionId] = {};
    for (const e of entries) {
      BLACKBOARD_STORE[sessionId][e.key] = e;
    }
  } catch { /* non-fatal — fallback to empty */ }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function getBlackboard(sessionId: string): Record<string, BlackboardEntry> {
  if (!BLACKBOARD_STORE[sessionId]) {
    BLACKBOARD_STORE[sessionId] = {};
  }
  return BLACKBOARD_STORE[sessionId];
}

export function setBlackboardValue(
  sessionId: string,
  key: string,
  value: any,
  agentName: string = 'system'
): BlackboardEntry {
  const bb = getBlackboard(sessionId);
  const entry: BlackboardEntry = {
    key,
    value,
    set_by_agent: agentName,
    updated_at: new Date().toISOString(),
  };
  bb[key] = entry;
  // [1.4] Async write-through — does not block callers
  persistBBEntry(sessionId, key, entry);
  return entry;
}

export function getBlackboardValue(sessionId: string, key: string): any | null {
  const bb = getBlackboard(sessionId);
  return bb[key] ? bb[key].value : null;
}

export function formatBlackboardSummary(sessionId: string): string {
  const bb = getBlackboard(sessionId);
  const keys = Object.keys(bb);
  if (keys.length === 0) return 'No entries on blackboard.';
  return keys.map(k => {
    const e = bb[k];
    const valStr = typeof e.value === 'object' ? JSON.stringify(e.value) : String(e.value);
    return `- [${e.set_by_agent}] Key "${k}": ${valStr.slice(0, 300)}`;
  }).join('\n');
}

export async function clearBlackboard(sessionId: string): Promise<void> {
  delete BLACKBOARD_STORE[sessionId];
  try {
    const db = await getBBDB();
    const tx = db.transaction(BB_STORE, 'readwrite');
    const store = tx.objectStore(BB_STORE);
    const idx = store.index('session_id');
    const req = idx.openCursor(IDBKeyRange.only(sessionId));
    req.onsuccess = () => {
      const cursor = (req as IDBRequest).result as IDBCursorWithValue | null;
      if (cursor) { cursor.delete(); cursor.continue(); }
    };
  } catch { /* non-fatal */ }
}
