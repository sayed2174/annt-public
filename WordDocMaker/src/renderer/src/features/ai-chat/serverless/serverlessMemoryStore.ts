/**
 * 🧠 Serverless Agent Memory Store — IndexedDB-backed
 * Replaces FastAPI /api/memory/* endpoints with client-side storage.
 * All memory persists across sessions in IndexedDB database 'awms-agent-memory'.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'working' | 'contextual';

export interface MemoryEntry {
  id: string;
  session_id: string;
  type: MemoryType;
  content: string;
  context: Record<string, unknown>;
  importance: number;
  confidence: number;
  created_at: string;
  access_count: number;
  tags: string[];
  domain?: string;
}

export interface MemoryCluster {
  domain: string;
  memories: MemoryEntry[];
  count: number;
  avg_importance: number;
}

export interface LearningStats {
  total_memories: number;
  by_type: Record<string, number>;
  by_domain: Record<string, number>;
  avg_importance: number;
  top_tags: string[];
  learning_velocity: number; // memories/day
  growth_trend: { date: string; count: number }[];
}

export interface UserMemoryProfile {
  preferred_languages: string[];
  coding_style: Record<string, string>;
  interaction_stats: {
    total_messages: number;
    total_code_generated: number;
    sessions_count: number;
  };
  created_at: string;
  updated_at: string;
}

// ─── IndexedDB Setup ─────────────────────────────────────────────────────────

const DB_NAME = 'awms-agent-memory';
const DB_VERSION = 1;
const MEMORIES_STORE = 'memories';

let _db: IDBDatabase | null = null;

async function getDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(MEMORIES_STORE)) {
        const store = db.createObjectStore(MEMORIES_STORE, { keyPath: 'id' });
        store.createIndex('session_id', 'session_id', { unique: false });
        store.createIndex('type', 'type', { unique: false });
        store.createIndex('importance', 'importance', { unique: false });
        store.createIndex('created_at', 'created_at', { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

function generateId(): string {
  return `mem-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// ─── Core CRUD ───────────────────────────────────────────────────────────────

export async function createMemory(
  sessionId: string,
  type: MemoryType,
  content: string,
  options: {
    context?: Record<string, unknown>;
    importance?: number;
    tags?: string[];
    confidence?: number;
  } = {}
): Promise<MemoryEntry> {
  const db = await getDB();
  const memory: MemoryEntry = {
    id: generateId(),
    session_id: sessionId,
    type,
    content,
    context: options.context ?? {},
    importance: options.importance ?? 1.0,
    confidence: options.confidence ?? 0.8,
    created_at: new Date().toISOString(),
    access_count: 0,
    tags: options.tags ?? [],
    domain: inferDomain(content),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEMORIES_STORE, 'readwrite');
    const req = tx.objectStore(MEMORIES_STORE).add(memory);
    req.onsuccess = () => resolve(memory);
    req.onerror = () => reject(req.error);
  });
}

export async function getMemories(
  sessionId: string,
  options: {
    query?: string;
    memoryType?: MemoryType;
    limit?: number;
  } = {}
): Promise<MemoryEntry[]> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEMORIES_STORE, 'readonly');
    const index = tx.objectStore(MEMORIES_STORE).index('session_id');
    const req = index.getAll(sessionId);
    req.onsuccess = () => {
      let results: MemoryEntry[] = req.result || [];
      if (options.memoryType) {
        results = results.filter(m => m.type === options.memoryType);
      }
      if (options.query) {
        const q = options.query.toLowerCase();
        results = results.filter(m => m.content.toLowerCase().includes(q));
      }
      results.sort((a, b) => b.importance - a.importance);
      const limit = options.limit ?? 50;
      resolve(results.slice(0, limit));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMemory(sessionId: string, memoryId: string): Promise<boolean> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEMORIES_STORE, 'readwrite');
    const req = tx.objectStore(MEMORIES_STORE).delete(memoryId);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function getMemorySummary(sessionId: string): Promise<Record<string, unknown>> {
  const memories = await getMemories(sessionId, { limit: 1000 });
  const byType = memories.reduce((acc, m) => {
    acc[m.type] = (acc[m.type] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const avgImportance = memories.length > 0
    ? memories.reduce((s, m) => s + m.importance, 0) / memories.length
    : 0;
  return {
    session_id: sessionId,
    total: memories.length,
    by_type: byType,
    avg_importance: Math.round(avgImportance * 100) / 100,
    most_recent: memories.sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.created_at,
  };
}

// [3.2] Tiered caps by memory type
const TYPE_CAPS: Record<string, number> = {
  working: 20,
  episodic: 80,
  semantic: 100,
  procedural: 100,
  contextual: 60,
};

/** Cosine similarity on TF vectors — used for semantic deduplication [3.2] */
function tfCosine(a: Record<string, number>, b: Record<string, number>): number {
  let dot = 0, magA = 0, magB = 0;
  for (const k in a) { dot += (a[k] ?? 0) * (b[k] ?? 0); magA += (a[k] ?? 0) ** 2; }
  for (const k in b) magB += (b[k] ?? 0) ** 2;
  const d = Math.sqrt(magA) * Math.sqrt(magB);
  return d > 0 ? dot / d : 0;
}

function buildSimpleTF(text: string): Record<string, number> {
  const tf: Record<string, number> = {};
  const tokens = text.toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter(t => t.length > 2);
  for (const t of tokens) tf[t] = (tf[t] ?? 0) + 1;
  return tf;
}

export async function consolidateMemories(sessionId: string): Promise<number> {
  const memories = await getMemories(sessionId, { limit: 1000 });
  const toDelete: string[] = [];

  // [3.2] Group by type and apply tiered caps
  const byType: Record<string, MemoryEntry[]> = {};
  for (const m of memories) {
    if (!byType[m.type]) byType[m.type] = [];
    byType[m.type].push(m);
  }

  for (const [type, group] of Object.entries(byType)) {
    const cap = TYPE_CAPS[type] ?? 80;
    const sorted = [...group].sort((a, b) => b.importance - a.importance);

    // [3.2] Deduplicate: build TF vectors and mark near-duplicates for removal
    const toKeepInGroup: MemoryEntry[] = [];
    const vectors = sorted.map(m => buildSimpleTF(m.content));

    for (let i = 0; i < sorted.length; i++) {
      const m = sorted[i];
      // Check if this entry is too similar to any already-kept entry
      let isDuplicate = false;
      for (let j = 0; j < toKeepInGroup.length; j++) {
        const sim = tfCosine(vectors[i], vectors[sorted.findIndex(x => x.id === toKeepInGroup[j].id)]);
        if (sim > 0.85) { isDuplicate = true; break; }
      }
      if (!isDuplicate && toKeepInGroup.length < cap) {
        toKeepInGroup.push(m);
      } else {
        toDelete.push(m.id);
      }
    }
  }

  for (const id of toDelete) {
    await deleteMemory(sessionId, id);
  }
  return toDelete.length;
}

export async function clusterMemories(sessionId: string): Promise<MemoryCluster[]> {
  const memories = await getMemories(sessionId, { limit: 1000 });
  const domainMap: Record<string, MemoryEntry[]> = {};
  for (const m of memories) {
    const domain = m.domain ?? 'general';
    if (!domainMap[domain]) domainMap[domain] = [];
    domainMap[domain].push(m);
  }
  return Object.entries(domainMap).map(([domain, mems]) => ({
    domain,
    memories: mems,
    count: mems.length,
    avg_importance: mems.reduce((s, m) => s + m.importance, 0) / mems.length,
  })).sort((a, b) => b.count - a.count);
}

export async function getLearningStats(sessionId: string): Promise<LearningStats> {
  const memories = await getMemories(sessionId, { limit: 1000 });
  const byType = memories.reduce((acc, m) => { acc[m.type] = (acc[m.type] ?? 0) + 1; return acc; }, {} as Record<string, number>);
  const byDomain = memories.reduce((acc, m) => {
    const d = m.domain ?? 'general';
    acc[d] = (acc[d] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const allTags = memories.flatMap(m => m.tags);
  const tagCounts = allTags.reduce((acc, t) => { acc[t] = (acc[t] ?? 0) + 1; return acc; }, {} as Record<string, number>);
  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);
  const dayMap: Record<string, number> = {};
  for (const m of memories) {
    const day = m.created_at.slice(0, 10);
    dayMap[day] = (dayMap[day] ?? 0) + 1;
  }
  const growthTrend = Object.entries(dayMap).sort((a, b) => a[0].localeCompare(b[0])).map(([date, count]) => ({ date, count }));
  const totalDays = growthTrend.length || 1;
  return {
    total_memories: memories.length,
    by_type: byType,
    by_domain: byDomain,
    avg_importance: memories.length > 0 ? memories.reduce((s, m) => s + m.importance, 0) / memories.length : 0,
    top_tags: topTags,
    learning_velocity: Math.round((memories.length / totalDays) * 10) / 10,
    growth_trend: growthTrend,
  };
}

export async function exportMemories(sessionId: string): Promise<Record<string, unknown>> {
  const memories = await getMemories(sessionId, { limit: 1000 });
  return {
    session_id: sessionId,
    exported_at: new Date().toISOString(),
    total: memories.length,
    memories,
  };
}

export async function importMemories(sessionId: string, data: { memories: MemoryEntry[] }): Promise<number> {
  const db = await getDB();
  let count = 0;
  for (const m of data.memories) {
    const entry = { ...m, id: generateId(), session_id: sessionId };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEMORIES_STORE, 'readwrite');
      const req = tx.objectStore(MEMORIES_STORE).add(entry);
      req.onsuccess = () => { count++; resolve(); };
      req.onerror = () => resolve();
    });
  }
  return count;
}

export async function getCrossSessionMemories(
  minImportance: number = 1.5,
  limit: number = 20,
  currentSessionId?: string
): Promise<MemoryEntry[]> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEMORIES_STORE, 'readonly');
    const req = tx.objectStore(MEMORIES_STORE).getAll();
    req.onsuccess = () => {
      let results: MemoryEntry[] = req.result || [];
      if (currentSessionId) results = results.filter(m => m.session_id !== currentSessionId);
      results = results.filter(m => m.importance >= minImportance);
      results.sort((a, b) => b.importance - a.importance);
      resolve(results.slice(0, limit));
    };
    req.onerror = () => reject(req.error);
  });
}

// ─── User Profile (localStorage) ─────────────────────────────────────────────

export function getUserMemoryProfile(): UserMemoryProfile {
  try {
    const stored = localStorage.getItem('awms-user-profile');
    if (stored) return JSON.parse(stored);
  } catch {}
  return {
    preferred_languages: [],
    coding_style: {},
    interaction_stats: { total_messages: 0, total_code_generated: 0, sessions_count: 0 },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function updateUserMemoryProfile(updates: Partial<UserMemoryProfile>): void {
  const profile = { ...getUserMemoryProfile(), ...updates, updated_at: new Date().toISOString() };
  localStorage.setItem('awms-user-profile', JSON.stringify(profile));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const DOMAIN_KEYWORDS: Record<string, string[]> = {
  debugging: ['error', 'bug', 'fix', 'debug', 'exception', 'traceback', 'crash'],
  architecture: ['architecture', 'design', 'structure', 'pattern', 'system', 'microservice'],
  optimization: ['optimize', 'performance', 'speed', 'cache', 'efficient', 'latency'],
  documentation: ['comment', 'document', 'readme', 'explain', 'describe', 'docstring'],
  testing: ['test', 'jest', 'pytest', 'unittest', 'assert', 'coverage', 'mock'],
  security: ['security', 'auth', 'token', 'encrypt', 'vulnerability', 'sql injection'],
  frontend: ['react', 'vue', 'angular', 'css', 'html', 'ui', 'component', 'tailwind'],
  backend: ['api', 'fastapi', 'django', 'express', 'node', 'server', 'database', 'sql'],
  devops: ['docker', 'kubernetes', 'ci/cd', 'deploy', 'aws', 'azure', 'gcp', 'terraform'],
};

function inferDomain(content: string): string {
  const lower = content.toLowerCase();
  let best = 'general';
  let bestScore = 0;
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    const score = keywords.filter(kw => lower.includes(kw)).length;
    if (score > bestScore) { bestScore = score; best = domain; }
  }
  return best;
}
