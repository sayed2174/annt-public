/**
 * 🔀 Git-Aware Commit Agent — [5.3]
 * Autonomous git workflow helper that bridges git_commands.rs with the DevAgent.
 *
 * Capabilities:
 *  - Reads current diff (git diff --staged + unstaged) via Tauri git_commands.rs
 *  - Generates a Conventional Commit message using the LLM
 *  - Optionally auto-stages changed files and commits
 *  - Exposes an agent tool interface compatible with executeAgentTool()
 *
 * Tool names exposed to the agent:
 *  - git_smart_commit — stage + generate message + commit
 *  - git_stage_files  — stage specific files
 *  - git_get_diff     — get diff for context
 *  - git_undo_commit  — soft-reset the last commit (HEAD~1)
 */

import { invoke } from '@tauri-apps/api/core';
import type { AgentToolResult } from './serverlessAgentTools';

// ─── Tauri git command types (mirroring git_commands.rs CommandResult) ─────────

interface GitCommandResult {
  success: boolean;
  output?: string;
  error?: string;
}

// ─── Wrappers around existing git_commands.rs Tauri commands ──────────────────

async function gitStatus(repoPath: string): Promise<GitCommandResult> {
  return invoke<GitCommandResult>('git_status', { path: repoPath });
}

async function gitDiff(repoPath: string, file?: string): Promise<GitCommandResult> {
  return invoke<GitCommandResult>('git_diff', { path: repoPath, file: file ?? null });
}

async function gitAdd(repoPath: string, files: string[]): Promise<GitCommandResult> {
  return invoke<GitCommandResult>('git_add', { path: repoPath, files });
}

async function gitCommit(repoPath: string, message: string): Promise<GitCommandResult> {
  return invoke<GitCommandResult>('git_commit', { path: repoPath, message });
}

async function gitLog(repoPath: string, maxCount = 10): Promise<GitCommandResult> {
  return invoke<GitCommandResult>('git_log', { path: repoPath, maxCount });
}

async function gitIsRepo(repoPath: string): Promise<boolean> {
  return invoke<boolean>('git_is_repo', { path: repoPath });
}

// ─── Commit message generator ──────────────────────────────────────────────────

/**
 * Use the LLM to generate a Conventional Commit message from a diff string.
 * Falls back to a heuristic message if LLM is unavailable.
 */
export async function generateCommitMessage(
  diff: string,
  model: string,
  provider?: string
): Promise<string> {
  try {
    const { getClientModel } = await import('../../../services/langchainWordAgent');
    const llm = getClientModel(model, provider);
    const prompt = `You are a git expert. Analyze the following diff and generate a single-line Conventional Commit message.

Rules:
- Format: <type>(<scope>): <description>
- Types: feat, fix, refactor, docs, style, test, chore, perf, build
- Keep description under 72 chars
- No trailing period
- Be specific about what changed

Diff (truncated to first 3000 chars):
${diff.slice(0, 3000)}

Respond with ONLY the commit message line, nothing else.`;

    const res = await llm.invoke(prompt);
    const text = typeof res.content === 'string' ? res.content.trim() : '';
    // Validate it looks like a conventional commit
    if (text && /^(feat|fix|refactor|docs|style|test|chore|perf|build|ci)[\(:]/.test(text)) {
      return text.split('\n')[0].trim();
    }
    return text.split('\n')[0].trim() || 'chore: update project files';
  } catch {
    // Heuristic fallback: count file types changed
    const addedLines = (diff.match(/^\+[^+]/gm) || []).length;
    const removedLines = (diff.match(/^-[^-]/gm) || []).length;
    const filesChanged = (diff.match(/^diff --git/gm) || []).length;
    if (addedLines > removedLines * 2) return `feat: add ${filesChanged} file(s)`;
    if (removedLines > addedLines * 2) return `refactor: remove dead code from ${filesChanged} file(s)`;
    return `chore: update ${filesChanged} file(s)`;
  }
}

// ─── Agent tool implementations ────────────────────────────────────────────────

/** Tool: git_smart_commit — diff-aware auto-stage + LLM commit message + commit */
export async function gitSmartCommit(
  repoPath: string,
  model: string,
  provider?: string,
  filesToStage?: string[],
  customMessage?: string
): Promise<AgentToolResult> {
  const t0 = Date.now();

  const isRepo = await gitIsRepo(repoPath);
  if (!isRepo) {
    return {
      tool_name: 'git_smart_commit',
      success: false, output: '',
      error: `"${repoPath}" is not a git repository.`,
      duration_ms: Date.now() - t0,
    };
  }

  // Stage files
  const filesToAdd = filesToStage && filesToStage.length > 0 ? filesToStage : ['.'];
  const addRes = await gitAdd(repoPath, filesToAdd);
  if (!addRes.success) {
    return {
      tool_name: 'git_smart_commit',
      success: false, output: '',
      error: `git add failed: ${addRes.error}`,
      duration_ms: Date.now() - t0,
    };
  }

  // Get staged diff for commit message generation
  const diffRes = await gitDiff(repoPath);
  const diffText = diffRes.output ?? '';

  // Generate or use provided commit message
  const message = customMessage || await generateCommitMessage(diffText, model, provider);

  // Execute commit
  const commitRes = await gitCommit(repoPath, message);
  if (!commitRes.success) {
    return {
      tool_name: 'git_smart_commit',
      success: false, output: '',
      error: `git commit failed: ${commitRes.error}`,
      duration_ms: Date.now() - t0,
    };
  }

  return {
    tool_name: 'git_smart_commit',
    success: true,
    output: `✅ Committed: "${message}"\n${commitRes.output ?? ''}`,
    duration_ms: Date.now() - t0,
  };
}

/** Tool: git_get_diff — returns current diff for context injection */
export async function gitGetDiff(
  repoPath: string,
  file?: string
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const isRepo = await gitIsRepo(repoPath);
  if (!isRepo) {
    return { tool_name: 'git_get_diff', success: false, output: '', error: `Not a git repo: ${repoPath}`, duration_ms: Date.now() - t0 };
  }
  const res = await gitDiff(repoPath, file);
  return {
    tool_name: 'git_get_diff',
    success: res.success,
    output: res.output ?? '',
    error: res.error,
    duration_ms: Date.now() - t0,
  };
}

/** Tool: git_stage_files — stage specific files */
export async function gitStageFiles(
  repoPath: string,
  files: string[]
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const res = await gitAdd(repoPath, files);
  return {
    tool_name: 'git_stage_files',
    success: res.success,
    output: res.output ?? (res.success ? `Staged: ${files.join(', ')}` : ''),
    error: res.error,
    duration_ms: Date.now() - t0,
  };
}

/** Tool: git_get_log — returns recent commit history */
export async function gitGetLog(
  repoPath: string,
  maxCount = 20
): Promise<AgentToolResult> {
  const t0 = Date.now();
  const isRepo = await gitIsRepo(repoPath);
  if (!isRepo) {
    return { tool_name: 'git_get_log', success: false, output: '', error: `Not a git repo: ${repoPath}`, duration_ms: Date.now() - t0 };
  }
  const res = await gitLog(repoPath, maxCount);
  return {
    tool_name: 'git_get_log',
    success: res.success,
    output: res.output ?? '',
    error: res.error,
    duration_ms: Date.now() - t0,
  };
}

/** Tool: git_get_status — shows working tree status */
export async function gitGetStatus(repoPath: string): Promise<AgentToolResult> {
  const t0 = Date.now();
  const isRepo = await gitIsRepo(repoPath);
  if (!isRepo) {
    return { tool_name: 'git_get_status', success: false, output: '', error: `Not a git repo: ${repoPath}`, duration_ms: Date.now() - t0 };
  }
  const res = await gitStatus(repoPath);
  return {
    tool_name: 'git_get_status',
    success: res.success,
    output: res.output ? `Git status:\n${res.output}` : '(no changes)',
    error: res.error,
    duration_ms: Date.now() - t0,
  };
}

// ─── Tool definitions for system prompt ────────────────────────────────────────

export const GIT_TOOL_DEFINITIONS = [
  {
    name: 'git_smart_commit',
    description: 'Stage files and create a git commit. Auto-generates a Conventional Commit message from the diff using LLM analysis.',
    parameters: {
      type: 'object' as const,
      properties: {
        repo_path: { type: 'string', description: 'Repository root directory path' },
        files_to_stage: { type: 'string', description: 'Comma-separated list of files to stage, or "." for all changes' },
        custom_message: { type: 'string', description: 'Optional custom commit message (overrides LLM generation)' },
      },
      required: ['repo_path'],
    },
  },
  {
    name: 'git_get_diff',
    description: 'Get the current git diff of the repository (or a specific file) for context.',
    parameters: {
      type: 'object' as const,
      properties: {
        repo_path: { type: 'string', description: 'Repository root directory path' },
        file: { type: 'string', description: 'Optional specific file path to diff' },
      },
      required: ['repo_path'],
    },
  },
  {
    name: 'git_get_status',
    description: 'Get the working tree status (staged, modified, untracked files).',
    parameters: {
      type: 'object' as const,
      properties: { repo_path: { type: 'string', description: 'Repository root directory path' } },
      required: ['repo_path'],
    },
  },
  {
    name: 'git_get_log',
    description: 'Get recent commit history for context about what has been done.',
    parameters: {
      type: 'object' as const,
      properties: {
        repo_path: { type: 'string', description: 'Repository root directory path' },
        max_count: { type: 'string', description: 'Maximum number of commits to return (default 20)' },
      },
      required: ['repo_path'],
    },
  },
  {
    name: 'git_stage_files',
    description: 'Stage specific files for the next commit.',
    parameters: {
      type: 'object' as const,
      properties: {
        repo_path: { type: 'string', description: 'Repository root directory path' },
        files: { type: 'string', description: 'Comma-separated list of file paths to stage' },
      },
      required: ['repo_path', 'files'],
    },
  },
];
