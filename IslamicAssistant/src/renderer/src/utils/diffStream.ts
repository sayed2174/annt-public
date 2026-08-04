/**
 * 🔄 Diff Streaming Utilities — Production Grade
 * Ported from frontend/src/utils/diffStream.js
 * Efficiently compute and apply diffs for smooth streaming updates
 */

export interface LinePatch {
  type: 'replace' | 'insert' | 'delete';
  startLine: number;
  endLine?: number;
  count?: number;
  lines?: string[];
}

export interface CharDiff {
  start: number;
  oldEnd: number;
  newEnd: number;
  removed: string;
  inserted: string;
}

// Simple diff algorithm (Myers' simplified)
export const computeDiff = (oldText: string, newText: string): LinePatch[] => {
  if (oldText === newText) return [];
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const patches: LinePatch[] = [];
  let oldIndex = 0, newIndex = 0;

  while (oldIndex < oldLines.length && newIndex < newLines.length && oldLines[oldIndex] === newLines[newIndex]) {
    oldIndex++; newIndex++;
  }

  let oldEnd = oldLines.length - 1;
  let newEnd = newLines.length - 1;
  while (oldEnd >= oldIndex && newEnd >= newIndex && oldLines[oldEnd] === newLines[newEnd]) {
    oldEnd--; newEnd--;
  }

  if (oldIndex <= oldEnd || newIndex <= newEnd) {
    patches.push({
      type: 'replace',
      startLine: oldIndex,
      endLine: oldEnd + 1,
      lines: newLines.slice(newIndex, newEnd + 1),
    });
  }
  return patches;
};

// Apply patches to content
export const applyPatches = (content: string, patches: LinePatch[]): string => {
  if (!patches || patches.length === 0) return content;
  const lines = content.split('\n');
  const sorted = [...patches].sort((a, b) => b.startLine - a.startLine);

  for (const patch of sorted) {
    switch (patch.type) {
      case 'replace':
        lines.splice(patch.startLine, (patch.endLine || 0) - patch.startLine, ...(patch.lines || []));
        break;
      case 'insert':
        lines.splice(patch.startLine, 0, ...(patch.lines || []));
        break;
      case 'delete':
        lines.splice(patch.startLine, patch.count || 0);
        break;
    }
  }
  return lines.join('\n');
};

// Character-level diff for precise updates
export const computeCharDiff = (oldText: string, newText: string): CharDiff | null => {
  if (oldText === newText) return null;
  let start = 0;
  while (start < oldText.length && start < newText.length && oldText[start] === newText[start]) start++;

  let oldEnd = oldText.length - 1;
  let newEnd = newText.length - 1;
  while (oldEnd >= start && newEnd >= start && oldText[oldEnd] === newText[newEnd]) { oldEnd--; newEnd--; }

  return {
    start,
    oldEnd: oldEnd + 1,
    newEnd: newEnd + 1,
    removed: oldText.slice(start, oldEnd + 1),
    inserted: newText.slice(start, newEnd + 1),
  };
};

// Smart diff choosing line or char level
export const smartDiff = (oldText: string, newText: string): { type: 'char'; diff: CharDiff | null } | { type: 'line'; patches: LinePatch[] } => {
  const threshold = 1000;
  if (Math.abs(newText.length - oldText.length) < threshold) {
    return { type: 'char', diff: computeCharDiff(oldText, newText) };
  }
  return { type: 'line', patches: computeDiff(oldText, newText) };
};

// Cursor position adjustment after diff
export const adjustCursorPosition = (cursorPosition: number, diff: CharDiff): number => {
  if (!diff) return cursorPosition;
  if (cursorPosition <= diff.start) return cursorPosition;
  if (cursorPosition <= diff.oldEnd) return diff.start;
  return cursorPosition + (diff.newEnd - diff.oldEnd);
};

// Create a patch for Monaco Editor
export const createMonacoEdit = (model: any, oldText: string, newText: string) => {
  const diff = computeCharDiff(oldText, newText);
  if (!diff) return null;

  const startPos = model.getPositionAt(diff.start);
  const endPos = model.getPositionAt(diff.oldEnd);

  return {
    range: {
      startLineNumber: startPos.lineNumber,
      startColumn: startPos.column,
      endLineNumber: endPos.lineNumber,
      endColumn: endPos.column,
    },
    text: diff.inserted,
    forceMoveMarkers: false,
  };
};

// Batch multiple small changes
export class DiffBatcher {
  private maxBatchSize: number;
  private maxWaitTime: number;
  private batches: any[] = [];
  private timeout: ReturnType<typeof setTimeout> | null = null;

  constructor(options: { maxBatchSize?: number; maxWaitTime?: number } = {}) {
    this.maxBatchSize = options.maxBatchSize || 10;
    this.maxWaitTime = options.maxWaitTime || 50;
  }

  add(diff: any): void {
    this.batches.push(diff);
    if (this.batches.length >= this.maxBatchSize) { this.flush(); return; }
    this.scheduleFlush();
  }

  private scheduleFlush(): void {
    if (this.timeout) return;
    this.timeout = setTimeout(() => this.flush(), this.maxWaitTime);
  }

  flush(): any | null {
    if (this.timeout) { clearTimeout(this.timeout); this.timeout = null; }
    if (this.batches.length === 0) return null;
    const result = this.batches.length === 1 ? this.batches[0] : this.batches[this.batches.length - 1];
    this.batches = [];
    return result;
  }

  clear(): void {
    if (this.timeout) { clearTimeout(this.timeout); this.timeout = null; }
    this.batches = [];
  }
}

// Stream chunk aggregator
export class StreamAggregator {
  private buffer = '';
  private flushInterval: number;
  private minChunkSize: number;
  private maxChunkSize: number;
  private lastFlush = 0;
  private pendingFlush: ReturnType<typeof setTimeout> | null = null;

  constructor(options: { flushInterval?: number; minChunkSize?: number; maxChunkSize?: number } = {}) {
    this.flushInterval = options.flushInterval || 16;
    this.minChunkSize = options.minChunkSize || 50;
    this.maxChunkSize = options.maxChunkSize || 500;
  }

  push(chunk: string): string | null {
    this.buffer += chunk;
    const now = Date.now();
    const elapsed = now - this.lastFlush;

    if (this.buffer.length >= this.maxChunkSize) return this.flush();
    if (elapsed >= this.flushInterval && this.buffer.length >= this.minChunkSize) return this.flush();

    if (!this.pendingFlush) {
      this.pendingFlush = setTimeout(() => this.flush(), this.flushInterval - elapsed);
    }
    return null;
  }

  flush(): string | null {
    if (this.pendingFlush) { clearTimeout(this.pendingFlush); this.pendingFlush = null; }
    if (this.buffer.length === 0) return null;
    const result = this.buffer;
    this.buffer = '';
    this.lastFlush = Date.now();
    return result;
  }

  drain(): string | null { return this.flush(); }
  clear(): void {
    if (this.pendingFlush) { clearTimeout(this.pendingFlush); this.pendingFlush = null; }
    this.buffer = '';
  }
  get size(): number { return this.buffer.length; }
}

// Natural boundary detector for smart flushing
export const findNaturalBoundary = (text: string): number => {
  const boundaries = [
    text.lastIndexOf('\n\n'),
    text.lastIndexOf('. '),
    text.lastIndexOf('}\n'),
    text.lastIndexOf(';\n'),
    text.lastIndexOf('\n'),
  ].filter(pos => pos !== -1);

  if (boundaries.length === 0) return text.length;
  return Math.max(...boundaries) + 1;
};
