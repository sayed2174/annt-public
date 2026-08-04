/**
 * 🧮 Ollama Local Embedding Store — [5.5]
 * Semantic memory and RAG using locally-hosted Ollama embedding models.
 *
 * Architecture:
 *  - OllamaEmbeddingClient  — calls Ollama /api/embeddings (or LLM Proxy if enabled)
 *  - SemanticMemoryStore    — IndexedDB-backed store with cosine similarity search
 *  - Integrates with serverlessRAGEngine.ts for document retrieval
 *  - Falls back gracefully to TF-IDF if Ollama is unreachable
 *
 * Supported models: nomic-embed-text, mxbai-embed-large, all-minilm, etc.
 * Default endpoint: http://localhost:11434/api/embeddings
 */

import type { MemoryEntry } from './serverlessMemoryStore';

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface EmbeddingVector {
  id: string;
  content: string;
  vector: Float32Array;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SemanticSearchResult {
  id: string;
  content: string;
  score: number;
  metadata: Record<string, unknown>;
}

export interface OllamaEmbeddingConfig {
  base_url: string;
  model: string;
  /** If true, route through Content Recommendation AI LLM proxy instead of direct Ollama */
  useProxy: boolean;
  proxyPort?: number;
}

// ─── Config ────────────────────────────────────────────────────────────────────

const CONFIG_KEY = 'awms-ollama-embed-config';

function loadConfig(): OllamaEmbeddingConfig {
  try {
    const s = localStorage.getItem(CONFIG_KEY);
    return s ? JSON.parse(s) : defaultConfig();
  } catch { return defaultConfig(); }
}

function defaultConfig(): OllamaEmbeddingConfig {
  return { base_url: 'http://localhost:11434', model: 'nomic-embed-text', useProxy: false, proxyPort: 4891 };
}

export function saveEmbeddingConfig(cfg: Partial<OllamaEmbeddingConfig>): void {
  const current = loadConfig();
  localStorage.setItem(CONFIG_KEY, JSON.stringify({ ...current, ...cfg }));
}

export function getEmbeddingConfig(): OllamaEmbeddingConfig {
  return loadConfig();
}

// ─── Ollama Client ─────────────────────────────────────────────────────────────

/**
 * Request an embedding vector from Ollama.
 * Returns a Float32Array or null if Ollama is unreachable.
 */
export async function fetchOllamaEmbedding(
  text: string,
  cfg?: OllamaEmbeddingConfig
): Promise<Float32Array | null> {
  const config = cfg ?? loadConfig();
  const baseUrl = config.useProxy
    ? `http://localhost:${config.proxyPort ?? 4891}/ollama`
    : config.base_url;

  try {
    const res = await fetch(`${baseUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model, prompt: text }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rawVec = data.embedding ?? data.embeddings?.[0] ?? null;
    if (!rawVec || !Array.isArray(rawVec)) return null;
    return new Float32Array(rawVec);
  } catch {
    return null;
  }
}

/** Probe whether Ollama is reachable at the configured endpoint. */
export async function isOllamaReachable(cfg?: OllamaEmbeddingConfig): Promise<boolean> {
  const config = cfg ?? loadConfig();
  const baseUrl = config.useProxy
    ? `http://localhost:${config.proxyPort ?? 4891}/ollama`
    : config.base_url;
  try {
    const res = await fetch(`${baseUrl}/api/version`, { signal: AbortSignal.timeout(2_000) });
    return res.ok;
  } catch {
    return false;
  }
}

// ─── Cosine similarity (Float32Array) ─────────────────────────────────────────

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom > 0 ? dot / denom : 0;
}

// ─── IndexedDB Vector Store ────────────────────────────────────────────────────

const VEC_DB_NAME = 'awms-semantic-vectors';
const VEC_DB_VERSION = 1;
const VEC_STORE = 'vectors';

let _db: IDBDatabase | null = null;

async function getVecDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(VEC_DB_NAME, VEC_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(VEC_STORE)) {
        const store = db.createObjectStore(VEC_STORE, { keyPath: 'id' });
        store.createIndex('created_at', 'created_at', { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
  });
}

// Store serialises Float32Array as regular Array for IDB compatibility
interface StoredVector {
  id: string;
  content: string;
  vector: number[];
  metadata: Record<string, unknown>;
  created_at: string;
}

/** Persist an embedding + its source text. */
export async function storeEmbedding(entry: EmbeddingVector): Promise<void> {
  try {
    const db = await getVecDB();
    const tx = db.transaction(VEC_STORE, 'readwrite');
    const stored: StoredVector = {
      id: entry.id,
      content: entry.content,
      vector: Array.from(entry.vector),
      metadata: entry.metadata,
      created_at: entry.created_at,
    };
    tx.objectStore(VEC_STORE).put(stored);
  } catch { /* non-fatal */ }
}

/** Delete an embedding by id. */
export async function deleteEmbedding(id: string): Promise<void> {
  try {
    const db = await getVecDB();
    const tx = db.transaction(VEC_STORE, 'readwrite');
    tx.objectStore(VEC_STORE).delete(id);
  } catch {}
}

/** Semantic search: embed `query`, rank all stored vectors by cosine similarity. */
export async function semanticSearch(
  query: string,
  topK = 8,
  cfg?: OllamaEmbeddingConfig
): Promise<SemanticSearchResult[]> {
  // 1. Fetch query embedding
  const queryVec = await fetchOllamaEmbedding(query, cfg);
  if (!queryVec) return [];   // Ollama unavailable — caller should use BM25 fallback

  // 2. Load all stored vectors
  const db = await getVecDB();
  const all: StoredVector[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(VEC_STORE, 'readonly');
    const req = tx.objectStore(VEC_STORE).getAll();
    req.onsuccess = () => resolve(req.result ?? []);
    req.onerror = () => reject(req.error);
  });

  // 3. Score and rank
  const scored = all
    .map(v => ({
      id: v.id,
      content: v.content,
      score: cosineSimilarity(queryVec, new Float32Array(v.vector)),
      metadata: v.metadata,
    }))
    .filter(v => v.score > 0.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

// ─── Memory enrichment helper ──────────────────────────────────────────────────

/**
 * Embed all memories that don't yet have a vector in the VecDB.
 * Called lazily after consolidateMemories() to keep vectors fresh.
 */
export async function enrichMemoriesWithEmbeddings(
  memories: MemoryEntry[],
  cfg?: OllamaEmbeddingConfig
): Promise<number> {
  const config = cfg ?? loadConfig();
  const reachable = await isOllamaReachable(config);
  if (!reachable) return 0;

  let count = 0;
  for (const mem of memories) {
    const vec = await fetchOllamaEmbedding(mem.content, config);
    if (!vec) continue;
    await storeEmbedding({
      id: `mem-${mem.id}`,
      content: mem.content,
      vector: vec,
      metadata: { memory_id: mem.id, session_id: mem.session_id, type: mem.type, importance: mem.importance },
      created_at: new Date().toISOString(),
    });
    count++;
  }
  return count;
}

/**
 * RAG-enhanced memory retrieval: combines semantic search (Ollama) with
 * the BM25 keyword fallback from serverlessMemoryStore.
 * Returns deduplicated results ranked by combined score.
 */
export async function hybridMemorySearch(
  query: string,
  candidateMemories: MemoryEntry[],
  topK = 10,
  cfg?: OllamaEmbeddingConfig
): Promise<MemoryEntry[]> {
  const config = cfg ?? loadConfig();

  // Try semantic search first
  const semanticResults = await semanticSearch(query, topK * 2, config);
  if (semanticResults.length === 0) {
    // Fallback: keyword filter on content
    const q = query.toLowerCase();
    return candidateMemories
      .filter(m => m.content.toLowerCase().includes(q))
      .sort((a, b) => b.importance - a.importance)
      .slice(0, topK);
  }

  // Map semantic results back to MemoryEntry objects
  const memoryIds = new Set(
    semanticResults
      .map(r => (r.metadata.memory_id as string) ?? '')
      .filter(Boolean)
  );

  const matched = candidateMemories.filter(m => memoryIds.has(m.id));

  // Re-rank: blend semantic score with importance
  const scoreMap = new Map(semanticResults.map(r => [r.metadata.memory_id as string, r.score]));
  return matched
    .sort((a, b) => {
      const sa = (scoreMap.get(a.id) ?? 0) * 0.7 + a.importance * 0.3;
      const sb = (scoreMap.get(b.id) ?? 0) * 0.7 + b.importance * 0.3;
      return sb - sa;
    })
    .slice(0, topK);
}

// ─── RAG chunk embedding helper ────────────────────────────────────────────────

/** Embed a RAG document chunk and store in the vector DB. */
export async function embedRAGChunk(
  chunkId: string,
  content: string,
  docId: string,
  docName: string,
  page?: number,
  cfg?: OllamaEmbeddingConfig
): Promise<boolean> {
  const config = cfg ?? loadConfig();
  const vec = await fetchOllamaEmbedding(content, config);
  if (!vec) return false;
  await storeEmbedding({
    id: `chunk-${chunkId}`,
    content,
    vector: vec,
    metadata: { doc_id: docId, doc_name: docName, page: page ?? 0, type: 'rag_chunk' },
    created_at: new Date().toISOString(),
  });
  return true;
}

/** Semantic search over RAG chunks only. */
export async function semanticRAGSearch(
  query: string,
  topK = 6,
  cfg?: OllamaEmbeddingConfig
): Promise<SemanticSearchResult[]> {
  const all = await semanticSearch(query, topK * 3, cfg);
  return all.filter(r => r.metadata.type === 'rag_chunk').slice(0, topK);
}
