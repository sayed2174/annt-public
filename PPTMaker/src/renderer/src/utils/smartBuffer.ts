/**
 * 🧠 Smart Buffer System — Production Grade
 * Ported from frontend/src/utils/smartBuffer.js
 * Intelligent buffering for smooth 60fps streaming
 */

// RAF-based scheduler for smooth updates
export class SmoothScheduler {
  private callbacks = new Set<() => void>();
  private rafId: number | null = null;
  private isRunning = false;

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.tick();
  }

  stop(): void {
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick(): void {
    if (!this.isRunning) return;
    this.callbacks.forEach(cb => { try { cb(); } catch (e) { console.error('Scheduler error:', e); } });
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  add(callback: () => void): void {
    this.callbacks.add(callback);
    if (!this.isRunning) this.start();
  }

  remove(callback: () => void): void {
    this.callbacks.delete(callback);
    if (this.callbacks.size === 0) this.stop();
  }

  clear(): void {
    this.callbacks.clear();
    this.stop();
  }
}

export const globalScheduler = new SmoothScheduler();

// Smart buffer with adaptive flushing
export class SmartBuffer {
  protected targetFps: number;
  protected minFlushInterval: number;
  protected maxFlushInterval: number;
  protected minChunkSize: number;
  protected maxChunkSize: number;
  protected buffer = '';
  protected lastFlushTime = 0;
  protected flushCallbacks: ((content: string) => void)[] = [];
  protected scheduled = false;

  metrics = { flushCount: 0, totalBytes: 0, avgFlushInterval: 0 };

  constructor(options: { targetFps?: number; maxFlushInterval?: number; minChunkSize?: number; maxChunkSize?: number } = {}) {
    this.targetFps = options.targetFps || 60;
    this.minFlushInterval = 1000 / this.targetFps;
    this.maxFlushInterval = options.maxFlushInterval || 100;
    this.minChunkSize = options.minChunkSize || 0;
    this.maxChunkSize = options.maxChunkSize || 10000;
  }

  push(chunk: string): void {
    if (!chunk || chunk.length === 0) return;
    this.buffer += chunk;

    const now = performance.now();
    const timeSinceLastFlush = now - this.lastFlushTime;

    if (this.buffer.length >= this.maxChunkSize) { this.flush(); return; }
    if (timeSinceLastFlush >= this.minFlushInterval && this.buffer.length >= this.minChunkSize) { this.flush(); return; }

    if (!this.scheduled) {
      this.scheduled = true;
      const delay = Math.max(0, this.minFlushInterval - timeSinceLastFlush);
      if (delay < 5) requestAnimationFrame(() => this.flush());
      else setTimeout(() => this.flush(), delay);
    }
  }

  flush(): string | undefined {
    if (this.buffer.length === 0) return;
    const content = this.buffer;
    this.buffer = '';
    this.scheduled = false;
    this.lastFlushTime = performance.now();
    this.metrics.flushCount++;
    this.metrics.totalBytes += content.length;
    this.flushCallbacks.forEach(cb => { try { cb(content); } catch (e) { console.error('Flush error:', e); } });
    return content;
  }

  drain(): string | undefined { return this.flush(); }

  onFlush(callback: (content: string) => void): () => void {
    this.flushCallbacks.push(callback);
    return () => {
      const idx = this.flushCallbacks.indexOf(callback);
      if (idx > -1) this.flushCallbacks.splice(idx, 1);
    };
  }

  clear(): void {
    this.buffer = '';
    this.scheduled = false;
    this.flushCallbacks = [];
  }

  get size(): number { return this.buffer.length; }
  get isEmpty(): boolean { return this.buffer.length === 0; }
}

// Content-aware buffer that respects code boundaries
export class CodeAwareBuffer extends SmartBuffer {
  private boundaryPatterns: RegExp[];

  constructor(options: any = {}) {
    super(options);
    this.boundaryPatterns = options.boundaryPatterns || [
      /\n\n/,           // Paragraph
      /\}\s*\n/,        // Block end
      /;\s*\n/,         // Statement end
      /\n/,             // Line
    ];
  }

  private findLastBoundary(text: string): number {
    for (const pattern of this.boundaryPatterns) {
      const matches = [...text.matchAll(new RegExp(pattern, 'g'))];
      if (matches.length > 0) {
        const last = matches[matches.length - 1];
        return last.index! + last[0].length;
      }
    }
    return text.length;
  }

  flush(): string | undefined {
    if (this.buffer.length === 0) return;

    const boundaryIndex = this.findLastBoundary(this.buffer);
    const content = this.buffer.slice(0, boundaryIndex);
    const remainder = this.buffer.slice(boundaryIndex);

    if (content.length === 0) return super.flush();

    this.buffer = remainder;
    this.scheduled = false;
    this.lastFlushTime = performance.now();
    this.metrics.flushCount++;
    this.metrics.totalBytes += content.length;
    this.flushCallbacks.forEach(cb => { try { cb(content); } catch (e) { console.error('Flush error:', e); } });

    if (remainder.length > 0) {
      this.scheduled = true;
      setTimeout(() => this.flush(), this.minFlushInterval);
    }

    return content;
  }
}

// Throttled update for React state
export const createThrottledUpdate = <T>(setState: (v: T) => void, options: { delay?: number } = {}): (v: T) => void => {
  const delay = options.delay || 16;
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let pendingValue: T;
  let lastUpdate = 0;

  return (value: T) => {
    pendingValue = value;
    const now = Date.now();
    const elapsed = now - lastUpdate;

    if (elapsed >= delay) {
      if (timeout) { clearTimeout(timeout); timeout = null; }
      lastUpdate = now;
      setState(value);
      return;
    }

    if (!timeout) {
      timeout = setTimeout(() => {
        timeout = null;
        lastUpdate = Date.now();
        setState(pendingValue);
      }, delay - elapsed);
    }
  };
};

// Hybrid throttled-debounced update (best of both)
export const createHybridUpdate = <T>(setState: (v: T) => void, options: { throttleDelay?: number; debounceDelay?: number } = {}): (v: T) => void => {
  const throttleDelay = options.throttleDelay || 16;
  const debounceDelay = options.debounceDelay || 100;
  let throttleTimeout: ReturnType<typeof setTimeout> | null = null;
  let debounceTimeout: ReturnType<typeof setTimeout> | null = null;
  let pendingValue: T;
  let lastUpdate = 0;

  return (value: T) => {
    pendingValue = value;
    const now = Date.now();
    const elapsed = now - lastUpdate;

    if (debounceTimeout) { clearTimeout(debounceTimeout); debounceTimeout = null; }

    if (elapsed >= throttleDelay) {
      if (throttleTimeout) { clearTimeout(throttleTimeout); throttleTimeout = null; }
      lastUpdate = now;
      setState(value);
      return;
    }

    if (!throttleTimeout) {
      throttleTimeout = setTimeout(() => {
        throttleTimeout = null;
        lastUpdate = Date.now();
        setState(pendingValue);
      }, throttleDelay - elapsed);
    }

    debounceTimeout = setTimeout(() => {
      debounceTimeout = null;
      lastUpdate = Date.now();
      setState(pendingValue);
    }, debounceDelay);
  };
};

// Cursor position manager
export class CursorManager {
  private positions = new Map<string, any>();

  save(id: string, editor: any): void {
    if (!editor) return;
    this.positions.set(id, editor.getPosition());
  }

  restore(id: string, editor: any): void {
    if (!editor) return;
    const pos = this.positions.get(id);
    if (pos) {
      editor.setPosition(pos);
      editor.revealPositionInCenterIfOutsideViewport(pos);
    }
  }

  clear(id: string): void { this.positions.delete(id); }
  clearAll(): void { this.positions.clear(); }
}
