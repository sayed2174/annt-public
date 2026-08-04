/**
 * 🔍 Serverless RAG Engine
 * Client-side document Q&A. Replaces /api/rag/* endpoints.
 * Text extraction: PDF via pdfjs-dist, DOCX via mammoth, CSV/TXT natively.
 * Vector retrieval via TF-IDF cosine similarity stored in IndexedDB.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export interface RAGDocument {
  id: string;
  session_id: string;
  name: string;
  type: 'pdf' | 'docx' | 'csv' | 'txt' | 'md';
  source: string;
  pages?: number;
  chunks: number;
  created_at: string;
  size_bytes: number;
}

export interface RAGChunk {
  doc_id: string;
  doc_name: string;
  page?: number;
  content: string;
  vector?: Record<string, number>;
}

export interface RAGSource {
  doc_name: string;
  page?: number;
  snippet: string;
  doc_id: string;
}

export interface RAGChatResult {
  answer: string;
  sources: RAGSource[];
  followups: string[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;
const RETRIEVAL_K = 6;

// ─── Manifest (localStorage) ──────────────────────────────────────────────────

function manifestKey(sessionId: string) {
  return `awms-rag-manifest-${sessionId}`;
}

function loadManifest(sessionId: string): RAGDocument[] {
  try {
    const s = localStorage.getItem(manifestKey(sessionId));
    return s ? JSON.parse(s) : [];
  } catch { return []; }
}

function saveManifest(sessionId: string, docs: RAGDocument[]): void {
  localStorage.setItem(manifestKey(sessionId), JSON.stringify(docs));
}

// ─── IndexedDB chunk storage ──────────────────────────────────────────────────

const RAG_DB = 'awms-rag-vectors';
const CHUNKS_STORE = 'chunks';
let _db: IDBDatabase | null = null;

async function getDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((res, rej) => {
    const r = indexedDB.open(RAG_DB, 1);
    r.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(CHUNKS_STORE)) {
        const s = db.createObjectStore(CHUNKS_STORE, { keyPath: '_id', autoIncrement: true });
        s.createIndex('session_id', 'session_id', { unique: false });
        s.createIndex('doc_id', 'doc_id', { unique: false });
      }
    };
    r.onsuccess = () => { _db = r.result; res(r.result); };
    r.onerror = () => rej(r.error);
  });
}

async function storeChunks(sessionId: string, chunks: RAGChunk[]): Promise<void> {
  const db = await getDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(CHUNKS_STORE, 'readwrite');
    const store = tx.objectStore(CHUNKS_STORE);
    for (const c of chunks) store.add({ ...c, session_id: sessionId });
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

async function fetchChunks(sessionId: string, docId?: string): Promise<(RAGChunk & { session_id: string })[]> {
  const db = await getDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(CHUNKS_STORE, 'readonly');
    const idx = tx.objectStore(CHUNKS_STORE).index('session_id');
    const req = idx.getAll(sessionId);
    req.onsuccess = () => {
      let results: any[] = req.result ?? [];
      if (docId) results = results.filter(c => c.doc_id === docId);
      res(results);
    };
    req.onerror = () => rej(req.error);
  });
}

async function removeChunks(sessionId: string, docId?: string): Promise<void> {
  const db = await getDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(CHUNKS_STORE, 'readwrite');
    const store = tx.objectStore(CHUNKS_STORE);
    const idx = store.index('session_id');
    const req = idx.openCursor(IDBKeyRange.only(sessionId));
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (!docId || (cursor.value as any).doc_id === docId) cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

// ─── BM25 Tokenization & Scoring [3.1] ──────────────────────────────────────
// Replaces plain TF-IDF with BM25 (k1=1.5, b=0.75) + subword tokenization.

/** Split camelCase/PascalCase identifiers and code tokens */
function splitIdentifiers(token: string): string[] {
  // Split on camelCase boundaries and underscores
  return token
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 0)
    .map(t => t.toLowerCase());
}

function tokenize(text: string): string[] {
  const raw = text.toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter(t => t.length > 1);
  const expanded: string[] = [];
  for (const t of raw) {
    expanded.push(t);
    // Also add subword tokens from identifiers longer than 5 chars
    if (t.length > 5) {
      const parts = splitIdentifiers(t);
      if (parts.length > 1) expanded.push(...parts);
    }
  }
  return expanded;
}

// BM25 parameters
const BM25_K1 = 1.5;
const BM25_B = 0.75;

function buildTF(tokens: string[]): Record<string, number> {
  const tf: Record<string, number> = {};
  for (const t of tokens) tf[t] = (tf[t] ?? 0) + 1;
  return tf; // raw term counts (BM25 uses raw counts, not normalized TF)
}

/** BM25 score between a query TF map and a document TF map */
function bm25Score(
  queryTokens: string[],
  docTF: Record<string, number>,
  docLen: number,
  avgDocLen: number,
  idf: Record<string, number>
): number {
  let score = 0;
  for (const q of queryTokens) {
    const tf_d = docTF[q] ?? 0;
    if (tf_d === 0) continue;
    const idf_q = idf[q] ?? 0;
    const numerator = tf_d * (BM25_K1 + 1);
    const denominator = tf_d + BM25_K1 * (1 - BM25_B + BM25_B * (docLen / (avgDocLen || 1)));
    score += idf_q * (numerator / denominator);
  }
  return score;
}

/** Build IDF map from corpus of TF records */
function buildIDF(corpus: Record<string, number>[], corpusSize: number): Record<string, number> {
  const df: Record<string, number> = {};
  for (const doc of corpus) {
    for (const term in doc) {
      df[term] = (df[term] ?? 0) + 1;
    }
  }
  const idf: Record<string, number> = {};
  for (const term in df) {
    // BM25 IDF: log((N - n_t + 0.5) / (n_t + 0.5) + 1)
    const nt = df[term];
    idf[term] = Math.log((corpusSize - nt + 0.5) / (nt + 0.5) + 1);
  }
  return idf;
}

// Legacy cosine kept for backwards compat with old memory entries
function cosine(a: Record<string, number>, b: Record<string, number>): number {
  let dot = 0, magA = 0, magB = 0;
  for (const k in a) { dot += (a[k] ?? 0) * (b[k] ?? 0); magA += (a[k] ?? 0) ** 2; }
  for (const k in b) magB += (b[k] ?? 0) ** 2;
  const d = Math.sqrt(magA) * Math.sqrt(magB);
  return d > 0 ? dot / d : 0;
}

// ─── Chunking ─────────────────────────────────────────────────────────────────

function chunkText(text: string, docId: string, docName: string): RAGChunk[] {
  const chunks: RAGChunk[] = [];
  let start = 0, page = 1;
  while (start < text.length) {
    const end = Math.min(start + CHUNK_SIZE, text.length);
    const content = text.slice(start, end).trim();
    if (content.length > 20) {
      chunks.push({ doc_id: docId, doc_name: docName, page: page++, content, vector: buildTF(tokenize(content)) });
    }
    start = end - CHUNK_OVERLAP;
    if (start >= text.length) break;
  }
  return chunks;
}

// ─── Text extraction [2.4 — lazy-load PDF.js & mammoth once] ─────────────────

let _pdfjs: any = null;
let _mammoth: any = null;

async function getPdfJs(): Promise<any> {
  if (_pdfjs) return _pdfjs;
  const safeImport = new Function('m', 'return import(m)');
  _pdfjs = await safeImport('pdfjs-dist');
  _pdfjs.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  return _pdfjs;
}

async function getMammoth(): Promise<any> {
  if (_mammoth) return _mammoth;
  const safeImport = new Function('m', 'return import(m)');
  _mammoth = await safeImport('mammoth');
  return _mammoth;
}

async function extractText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'txt' || ext === 'md') return file.text();

  if (ext === 'csv') {
    const t = await file.text();
    return t.replace(/,/g, ' ').replace(/"/g, '');
  }

  if (ext === 'pdf') {
    try {
      const { getDocument } = await getPdfJs();
      // workerSrc set in getPdfJs
      if (false) { // unreachable guard to keep TS happy
      }
      const buf = await file.arrayBuffer();
      const pdf = await getDocument({ data: buf }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i);
        const ct = await pg.getTextContent();
        text += ct.items.map((it: any) => it.str).join(' ') + '\n';
      }
      return text;
    } catch {
      return file.text();
    }
  }

  if (ext === 'docx' || ext === 'doc') {
    try {
      const mammoth = await getMammoth();
      const buf = await file.arrayBuffer();
      const r = await mammoth.extractRawText({ arrayBuffer: buf });
      return r.value;
    } catch {
      return file.text();
    }
  }

  return file.text();
}

// ─── Retrieval ────────────────────────────────────────────────────────────────

/** [3.1] BM25-based retrieval replacing plain cosine TF-IDF */
async function retrieve(sessionId: string, query: string, docId?: string | null, k = RETRIEVAL_K): Promise<RAGChunk[]> {
  const chunks = await fetchChunks(sessionId, docId ?? undefined);
  if (!chunks.length) return [];

  const queryTokens = tokenize(query);
  const allTFs = chunks.map(c => c.vector ?? {});
  const avgLen = allTFs.reduce((sum, tf) => sum + Object.values(tf).reduce((a, b) => a + b, 0), 0) / (allTFs.length || 1);
  const idf = buildIDF(allTFs, allTFs.length);

  const scored = chunks.map((c, i) => {
    const docLen = Object.values(allTFs[i]).reduce((a, b) => a + b, 0);
    const score = bm25Score(queryTokens, allTFs[i], docLen, avgLen, idf);
    return { c, score };
  })
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const unique = scored.filter(s => {
    const key = `${s.c.doc_id}-${s.c.page}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return unique.slice(0, k).map(s => s.c);
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function uploadDocuments(
  sessionId: string,
  files: File[]
): Promise<{ docs: RAGDocument[]; total_chunks: number }> {
  const manifest = loadManifest(sessionId);
  const newDocs: RAGDocument[] = [];
  let totalChunks = 0;

  for (const file of files) {
    const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const ext = (file.name.split('.').pop()?.toLowerCase() ?? 'txt') as RAGDocument['type'];
    const text = await extractText(file);
    const chunks = chunkText(text, docId, file.name);
    await storeChunks(sessionId, chunks);

    const doc: RAGDocument = {
      id: docId, session_id: sessionId, name: file.name, type: ext,
      source: file.name, pages: chunks.length, chunks: chunks.length,
      created_at: new Date().toISOString(), size_bytes: file.size,
    };
    newDocs.push(doc);
    manifest.push(doc);
    totalChunks += chunks.length;
  }

  saveManifest(sessionId, manifest);
  return { docs: newDocs, total_chunks: totalChunks };
}

export function listDocuments(sessionId: string): RAGDocument[] {
  return loadManifest(sessionId);
}

export async function deleteDocument(sessionId: string, docId: string): Promise<void> {
  saveManifest(sessionId, loadManifest(sessionId).filter(d => d.id !== docId));
  await removeChunks(sessionId, docId);
}

export async function clearSession(sessionId: string): Promise<void> {
  localStorage.removeItem(manifestKey(sessionId));
  await removeChunks(sessionId);
}

export async function ragChat(
  sessionId: string,
  question: string,
  model: string,
  apiKey: string,
  docId?: string | null,
  onToken?: (t: string) => void
): Promise<RAGChatResult> {
  const chunks = await retrieve(sessionId, question, docId);

  if (!chunks.length) {
    const msg = 'No relevant documents found. Please upload documents first.';
    onToken?.(msg);
    return { answer: msg, sources: [], followups: [] };
  }

  const context = chunks.map((c, i) =>
    `[Source ${i + 1}: ${c.doc_name}${c.page ? `, page ${c.page}` : ''}]\n${c.content}`
  ).join('\n\n---\n\n');

  const sources: RAGSource[] = chunks.map(c => ({
    doc_name: c.doc_name, page: c.page,
    snippet: c.content.slice(0, 120).replace(/\n/g, ' '),
    doc_id: c.doc_id,
  }));

  const prompt = `You are an expert document analyst. Use only the provided excerpts.\n\nDOCUMENT EXCERPTS:\n${context}\n\nQUESTION: ${question}\n\nAnswer accurately from the documents. If not in the documents, say so. End with 3 follow-ups as JSON on the last line: ["q1","q2","q3"]`;

  try {
    const { getClientModel } = await import('../../../services/langchainWordAgent');
    const llm = getClientModel(model, undefined, apiKey);
    let full = '';
    const stream = await llm.stream(prompt);
    for await (const chunk of stream) {
      const text = typeof chunk.content === 'string' ? chunk.content : (chunk.content as any[]).map((c: any) => c.text ?? '').join('');
      full += text;
      onToken?.(text);
    }
    const fMatch = full.match(/\["[^\]]+"\]/);
    let followups: string[] = [];
    let answer = full;
    if (fMatch) {
      try { followups = JSON.parse(fMatch[0]); answer = full.replace(fMatch[0], '').trim(); } catch {}
    }
    return { answer, sources, followups };
  } catch (e: any) {
    const msg = `Answer generation failed: ${e.message}`;
    onToken?.(msg);
    return { answer: msg, sources, followups: [] };
  }
}

export async function summarizeDocuments(
  sessionId: string, model: string, apiKey: string, docId?: string | null
): Promise<string> {
  const chunks = await retrieve(sessionId, 'summary overview main points key topics', docId, 12);
  if (!chunks.length) return 'No documents found to summarize.';
  const context = chunks.map(c => c.content).join('\n\n');
  const prompt = `Summarize the following document content:\n\n${context}\n\nStructure:\n## Executive Summary\n## Key Points\n## Main Themes\n## Notable Details`;
  try {
    const { getClientModel } = await import('../../../services/langchainWordAgent');
    const llm = getClientModel(model, undefined, apiKey);
    const result = await llm.invoke(prompt);
    return typeof result.content === 'string' ? result.content : JSON.stringify(result.content);
  } catch (e: any) { return `Summarization failed: ${e.message}`; }
}

export async function extractTimeline(
  sessionId: string, model: string, apiKey: string, docId?: string | null
): Promise<{ date: string; event: string; significance: string }[]> {
  const chunks = await retrieve(sessionId, 'date year event milestone timeline when occurred', docId, 10);
  if (!chunks.length) return [];
  const context = chunks.map(c => c.content).join('\n\n');
  const prompt = `Extract dated events from the text. Return ONLY valid JSON array:\n${context}\n\nFormat: [{"date":"YYYY-MM-DD","event":"desc","significance":"why"}]\n\nJSON:`;
  try {
    const { getClientModel } = await import('../../../services/langchainWordAgent');
    const llm = getClientModel(model, undefined, apiKey);
    const r = await llm.invoke(prompt);
    const text = typeof r.content === 'string' ? r.content : '';
    const m = text.match(/\[.*\]/s);
    if (m) return JSON.parse(m[0]);
    return [];
  } catch { return []; }
}


export function exportChatAsMarkdown(history: { role: string; content: string }[], title = 'RAG Chat Export'): void {
  const lines = [`# ${title}`, `*Exported: ${new Date().toLocaleString()}*`, '---'];
  for (const m of history) {
    lines.push(`\n**${m.role === 'user' ? '👤 User' : '🤖 Assistant'}**`);
    lines.push(m.content);
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `rag-chat-${Date.now()}.md`; a.click();
  URL.revokeObjectURL(url);
}

export function listSessions(): string[] {
  const sessions: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('awms-rag-manifest-')) sessions.push(key.replace('awms-rag-manifest-', ''));
  }
  return sessions;
}

export const serverlessRAGEngine = {
  ingestFile: async (sessionId: string, file: File) => uploadDocuments(sessionId, [file]),
  ingestYoutube: async (sessionId: string, _url: string) => uploadDocuments(sessionId, []),
  chat: async (sessionId: string, question: string, model: string) => ragChat(sessionId, question, model, ''),
  summarize: async (sessionId: string) => summarizeDocuments(sessionId, '', ''),
  timeline: async (sessionId: string) => extractTimeline(sessionId, '', ''),
  listDocs: async (sessionId: string) => listDocuments(sessionId),
  deleteDoc: async (sessionId: string, docId: string) => deleteDocument(sessionId, docId),
  clear: async (sessionId: string) => clearSession(sessionId),
}
