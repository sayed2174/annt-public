/**
 * 🔄 Robust Streaming Response Parser — Production Grade
 * Ported from frontend/src/utils/streamingParser.js
 *
 * Multi-strategy unescaping pipeline:
 *   1. Native JSON.parse             — fastest, perfect for valid JSON
 *   2. Repair known AI errors → JSON.parse — handles \', raw newlines, stray backslashes
 *   3. Manual character walker       — code-aware fallback with regex-escape preservation
 */

// ── Language helpers ──────────────────────────────────────────────────────────

export const detectLanguage = (filename: string): string => {
  if (!filename) return 'plaintext';
  const ext = filename.split('.').pop()?.toLowerCase();
  const langMap: Record<string, string> = {
    js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
    py: 'python', java: 'java', kt: 'kotlin', go: 'go', rs: 'rust',
    html: 'html', css: 'css', scss: 'scss', sass: 'scss',
    json: 'json', md: 'markdown', mdx: 'markdown',
    vue: 'vue', svelte: 'svelte', php: 'php',
    rb: 'ruby', swift: 'swift', c: 'c', cpp: 'cpp', cc: 'cpp',
    cs: 'csharp', fs: 'fsharp', scala: 'scala', r: 'r',
    sql: 'sql', sh: 'bash', bash: 'bash', zsh: 'bash',
    dockerfile: 'dockerfile', yaml: 'yaml', yml: 'yaml',
    toml: 'toml', xml: 'xml', svg: 'xml',
  };
  return langMap[ext || ''] || 'plaintext';
};

export const getExtension = (language: string): string => {
  const extMap: Record<string, string> = {
    javascript: 'js', typescript: 'ts', python: 'py',
    markdown: 'md', html: 'html', css: 'css', json: 'json',
  };
  return extMap[language] || 'txt';
};

// ── Core: Robust multi-strategy unescaper ─────────────────────────────────────

const CODE_ESCAPE_RE = /[dwsWDSpPbBAZGxX1-9aecE]/;

const robustCodeUnescape = (rawCode: string): string => {
  if (!rawCode) return '';

  // Strategy 1: Native JSON.parse
  try {
    return JSON.parse('"' + rawCode + '"');
  } catch (_) { /* fall through */ }

  // Strategy 2: Repair common AI errors → JSON.parse
  try {
    const repaired = rawCode
      .replace(/\r\n/g, '\\r\\n')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t')
      .replace(/\\'/g, "'")
      .replace(/\\(?!["\\\/bfnrtu])/g, '\\\\');

    return JSON.parse('"' + repaired + '"');
  } catch (_) { /* fall through */ }

  // Strategy 3: Manual single-pass character walker
  let result = '';
  let i = 0;

  while (i < rawCode.length) {
    const ch = rawCode[i];
    if (ch !== '\\' || i + 1 >= rawCode.length) {
      result += ch;
      i++;
      continue;
    }
    const next = rawCode[i + 1];
    switch (next) {
      case 'n':  result += '\n'; i += 2; break;
      case 'r':  result += '\r'; i += 2; break;
      case 't':  result += '\t'; i += 2; break;
      case '"':  result += '"';  i += 2; break;
      case '\\': result += '\\'; i += 2; break;
      case '/':  result += '/';  i += 2; break;
      case 'b':  result += '\b'; i += 2; break;
      case 'f':  result += '\f'; i += 2; break;
      case '0':  result += '\0'; i += 2; break;
      case "'":  result += "'";  i += 2; break;
      case 'u': {
        if (i + 5 < rawCode.length) {
          const hex = rawCode.substring(i + 2, i + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            result += String.fromCharCode(parseInt(hex, 16));
            i += 6;
            break;
          }
        }
        result += '\\u';
        i += 2;
        break;
      }
      default: {
        if (CODE_ESCAPE_RE.test(next)) {
          result += '\\' + next;
        } else {
          result += next;
        }
        i += 2;
        break;
      }
    }
  }

  // Post-processing: detect double-escaped output
  if (!result.includes('\n') && result.includes('\\n')) {
    result = result
      .replace(/\\n/g,  '\n')
      .replace(/\\r/g,  '\r')
      .replace(/\\t/g,  '\t')
      .replace(/\\\\/g, '\\');
  }

  return result;
};

// ── Public API ────────────────────────────────────────────────────────────────

export interface FileOperation {
  filename: string;
  action: string;
  search: string;
  code: string;
  isComplete: boolean;
  matchIndex: number;
}

export const extractCodeBlocks = (content: string): FileOperation[] => {
  if (!content || typeof content !== 'string') return [];

  try {
    const jsonMatch = content.match(/\[\s*\{[\s\S]*?\}\s*\]/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, index: number) => ({
          filename: item.filename || item.name || `file-${index + 1}.txt`,
          code: item.code || item.content || '',
          language: detectLanguage(item.filename),
          action: item.action || 'overwrite',
          search: '',
          isComplete: true,
          matchIndex: 0,
        }));
      }
    }
  } catch (_) { /* fall through */ }

  return parseStreamingFiles(content);
};

export const parseStreamingFiles = (content: string): FileOperation[] => {
  const operations: FileOperation[] = [];
  if (!content || typeof content !== 'string') return operations;

  const filePattern = /"filename"\s*:\s*"([^"]+)"/g;
  let match;

  while ((match = filePattern.exec(content)) !== null) {
    const filename = match[1];
    if (!filename) continue;

    const startIdx = match.index;
    const nextMatchIdx = content.indexOf('"filename"', startIdx + 10);
    const blockEnd = nextMatchIdx !== -1 ? nextMatchIdx : content.length;
    const blockStr = content.substring(startIdx, blockEnd);

    const actionMatch = blockStr.match(/"action"\s*:\s*"([^"]+)"/);
    const action = actionMatch ? actionMatch[1] : 'overwrite';

    const searchKeyMatch = blockStr.match(/"search"\s*:\s*"/);
    let search = '';
    if (searchKeyMatch) {
      const searchStart = searchKeyMatch.index! + searchKeyMatch[0].length;
      let pos = searchStart;
      let escaped = false;
      while (pos < blockStr.length) {
        const ch = blockStr[pos];
        if (escaped) { escaped = false; }
        else if (ch === '\\') { escaped = true; }
        else if (ch === '"') { break; }
        pos++;
      }
      search = robustCodeUnescape(blockStr.substring(searchStart, pos));
    }

    const codeKeyMatch = blockStr.match(/"code"\s*:\s*"/);
    let code = '';
    let isComplete = false;
    if (codeKeyMatch) {
      const codeStart = codeKeyMatch.index! + codeKeyMatch[0].length;
      let pos = codeStart;
      let escaped = false;
      while (pos < blockStr.length) {
        const ch = blockStr[pos];
        if (escaped) { escaped = false; }
        else if (ch === '\\') { escaped = true; }
        else if (ch === '"') { isComplete = true; break; }
        pos++;
      }
      code = robustCodeUnescape(blockStr.substring(codeStart, pos));
    }

    operations.push({ filename, action, search, code, isComplete, matchIndex: startIdx });
  }



  return operations.sort((a, b) => a.matchIndex - b.matchIndex);
};

// ── Stream utilities ──────────────────────────────────────────────────────────

export const accumulateStreamContent = (existingContent: string, newChunk: string): string =>
  existingContent + newChunk;

export const containsCode = (content: string): boolean => {
  if (!content) return false;
  return /"filename"\s*:/.test(content) || /\[\s*\{/.test(content) || /```(\w*)\n/.test(content);
};

export const formatCode = (code: string): string => (code ? code.trim() : '');

export const validateCode = (): { valid: boolean; issues: string[] } => ({ valid: true, issues: [] });

export interface SSEEvent {
  type: string;
  content?: string;
  intent?: string;
  agent_name?: string;
  confidence?: number;
  reasoning?: string;
  step?: string;
  received?: number;
  total?: number;
  [key: string]: any;
}

export const parseSSEData = (line: string): SSEEvent | null => {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.startsWith('data:')) return null;
  const dataStr = trimmed.slice(5).trim();
  if (dataStr === '[DONE]') return { type: 'done' };
  try {
    return JSON.parse(dataStr);
  } catch (_) {
    return { type: 'raw', content: dataStr };
  }
};

export class SSEBuffer {
  buffer: string = '';
  events: SSEEvent[] = [];

  push(chunk: string): void {
    this.buffer += chunk;
    this._process();
  }

  _process(): void {
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() || '';
    for (const line of lines) {
      const event = parseSSEData(line);
      if (event) this.events.push(event);
    }
  }

  flush(): SSEEvent[] {
    if (this.buffer.trim()) {
      const event = parseSSEData(this.buffer);
      if (event) this.events.push(event);
      this.buffer = '';
    }
    const events = [...this.events];
    this.events = [];
    return events;
  }

  clear(): void {
    this.buffer = '';
    this.events = [];
  }
}
