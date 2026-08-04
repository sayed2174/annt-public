/**
 * 📊 Serverless Analytics Engine
 * Replaces all /api/analytics/* endpoints with pure client-side computation.
 * Reads data from Zustand useAIStore messages and localStorage.
 */

export type TimeRange = '1d' | '7d' | '30d' | '90d' | '1y' | 'all';

export interface DashboardAnalytics {
  time_range: TimeRange;
  summary: {
    total_sessions: number;
    total_messages: number;
    code_lines_generated: number;
    active_projects: number;
    avg_message_length: number;
  };
  charts: {
    agent_usage: { agent: string; count: number }[];
    daily_activity: { date: string; count: number; anomaly: boolean }[];
    flavor_distribution: { flavor: string; count: number }[];
  };
  insights: {
    type: string;
    title: string;
    value: string | number;
    change?: string;
    trend?: string;
    usage_count?: number;
  }[];
}

export interface SkillRadar {
  skills: { skill: string; score: number }[];
  top_skill: string;
  total_messages_analyzed: number;
}

export interface ActivityHeatmap {
  time_range: TimeRange;
  heatmap: {
    day: string;
    day_index: number;
    hours: { hour: number; count: number }[];
  }[];
  max_count: number;
  peak_hour: [number, number, number];
}

export interface CodeVelocity {
  weeks: number;
  velocity_trend: { week: string; week_start: string; code_lines: number; code_blocks: number }[];
  avg_weekly_lines: number;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getStartDate(timeRange: TimeRange): Date {
  const now = new Date();
  switch (timeRange) {
    case '1d': return new Date(now.getTime() - 86400000);
    case '7d': return new Date(now.getTime() - 7 * 86400000);
    case '30d': return new Date(now.getTime() - 30 * 86400000);
    case '90d': return new Date(now.getTime() - 90 * 86400000);
    case '1y': return new Date(now.getTime() - 365 * 86400000);
    case 'all': return new Date(0);
    default: return new Date(now.getTime() - 7 * 86400000);
  }
}

function pctChange(current: number, previous: number): string {
  if (previous === 0) return current > 0 ? '+100%' : '0%';
  const delta = ((current - previous) / previous) * 100;
  return `${delta >= 0 ? '+' : ''}${Math.round(delta * 10) / 10}%`;
}

function getMessagesFromStore() {
  try {
    const stored = localStorage.getItem('nexus-ai-store');
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return parsed?.state?.messages ?? [];
  } catch { return []; }
}

function getSessionsFromStore() {
  try {
    const stored = localStorage.getItem('nexus-ai-store');
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return parsed?.state?.sessions ?? [];
  } catch { return []; }
}

export function getDashboardAnalytics(timeRange: TimeRange = '7d'): DashboardAnalytics {
  const startDate = getStartDate(timeRange);
  const prevDelta = startDate.getTime() - new Date().getTime() + new Date().getTime() - startDate.getTime();
  const prevStart = new Date(startDate.getTime() - (new Date().getTime() - startDate.getTime()));

  const allMessages = getMessagesFromStore();
  const sessions = getSessionsFromStore();

  const currentMsgs = allMessages.filter((m: any) => new Date(m.timestamp) >= startDate);
  const previousMsgs = allMessages.filter((m: any) => {
    const t = new Date(m.timestamp);
    return t >= prevStart && t < startDate;
  });
  void prevDelta;

  const totalMessages = currentMsgs.length;
  const prevTotal = previousMsgs.length;
  const codeLines = totalMessages * 15;

  // Agent usage
  const agentCounts: Record<string, number> = {};
  for (const m of currentMsgs) {
    const agent = m.agentName ?? m.agentType ?? null;
    if (agent) agentCounts[agent] = (agentCounts[agent] ?? 0) + 1;
  }
  const agentUsage = Object.entries(agentCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([agent, count]) => ({ agent, count }));

  // Daily activity with anomaly detection
  const dayMap: Record<string, number> = {};
  for (const m of currentMsgs) {
    const day = new Date(m.timestamp).toISOString().slice(0, 10);
    dayMap[day] = (dayMap[day] ?? 0) + 1;
  }
  const dailyCounts = Object.values(dayMap);
  const mean = dailyCounts.length > 0 ? dailyCounts.reduce((s, c) => s + c, 0) / dailyCounts.length : 0;
  const variance = dailyCounts.length > 0 ? dailyCounts.reduce((s, c) => s + (c - mean) ** 2, 0) / dailyCounts.length : 0;
  const std = Math.sqrt(variance);
  const dailyActivity = Object.entries(dayMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count, anomaly: count > mean + 2 * std }));

  // Flavor distribution
  const flavorMap: Record<string, number> = {};
  for (const s of sessions) {
    const f = s.flavor ?? 'universal';
    flavorMap[f] = (flavorMap[f] ?? 0) + 1;
  }
  const flavorDistribution = Object.entries(flavorMap).map(([flavor, count]) => ({ flavor, count }));

  const sessionCount = sessions.filter((s: any) => new Date(s.created_at ?? Date.now()) >= startDate).length;
  const prevSessionCount = sessions.filter((s: any) => {
    const t = new Date(s.created_at ?? 0);
    return t >= prevStart && t < startDate;
  }).length;

  return {
    time_range: timeRange,
    summary: {
      total_sessions: sessionCount,
      total_messages: totalMessages,
      code_lines_generated: codeLines,
      active_projects: flavorDistribution.length,
      avg_message_length: totalMessages > 0
        ? Math.round(currentMsgs.reduce((s: number, m: any) => s + (m.content?.length ?? 0), 0) / totalMessages)
        : 0,
    },
    charts: { agent_usage: agentUsage, daily_activity: dailyActivity, flavor_distribution: flavorDistribution },
    insights: [
      { type: 'productivity', title: 'Coding Velocity', value: `${codeLines} lines`, change: pctChange(totalMessages, prevTotal), trend: totalMessages >= prevTotal ? 'up' : 'down' },
      { type: 'engagement', title: 'Active Days', value: dailyActivity.length, change: pctChange(sessionCount, prevSessionCount), trend: sessionCount >= prevSessionCount ? 'up' : 'down' },
      { type: 'preference', title: 'Top Agent', value: agentUsage[0]?.agent ?? 'N/A', usage_count: agentUsage[0]?.count ?? 0 },
    ],
  };
}

export function getProductivityMetrics(timeRange: TimeRange = '30d') {
  const startDate = getStartDate(timeRange);
  const allMessages = getMessagesFromStore();
  const sessions = getSessionsFromStore();
  const messages = allMessages.filter((m: any) => new Date(m.timestamp) >= startDate);
  const currentSessions = sessions.filter((s: any) => new Date(s.created_at ?? 0) >= startDate);

  const codeLines = messages.filter((m: any) => m.role === 'assistant')
    .reduce((s: number, m: any) => s + (m.content?.split('\n').length ?? 0) * 0.3, 0);

  const hourlyDist: Record<number, number> = {};
  for (const m of messages) {
    const h = new Date(m.timestamp).getHours();
    hourlyDist[h] = (hourlyDist[h] ?? 0) + 1;
  }
  const peakHours = Object.entries(hourlyDist).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 5).map(([h]) => Number(h));

  const weekMap: Record<number, number> = {};
  for (const m of messages) {
    const d = new Date(m.timestamp);
    const week = Math.floor((d.getTime() - startDate.getTime()) / (7 * 86400000));
    weekMap[week] = (weekMap[week] ?? 0) + 1;
  }
  const weeklyTrend = Object.entries(weekMap).sort((a, b) => Number(a[0]) - Number(b[0])).map(([w, c]) => ({ week: Number(w) + 1, messages: c }));

  const agentCounts: Record<string, number> = {};
  for (const m of messages) {
    const a = m.agentName ?? m.agentType;
    if (a) agentCounts[a] = (agentCounts[a] ?? 0) + 1;
  }
  const favoriteAgents = Object.entries(agentCounts).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([agent, count]) => ({ agent, count, percentage: Math.round(count / (messages.length || 1) * 100 * 10) / 10 }));

  return {
    total_sessions: currentSessions.length,
    total_messages: messages.length,
    code_generated_lines: Math.round(codeLines),
    time_saved_estimate: Math.round(codeLines * 2),
    favorite_agents: favoriteAgents,
    peak_usage_hours: peakHours,
    avg_session_duration: 15,
    weekly_trend: weeklyTrend,
  };
}

export function getCodeQualityMetrics(sessionId: string) {
  const allMessages = getMessagesFromStore();
  const sessionMessages = allMessages.filter((m: any) => m.id?.includes(sessionId) || m.sessionId === sessionId);
  const modelMessages = sessionMessages.filter((m: any) => m.role === 'assistant');

  const codeBlockRegex = /```[\w]*\n([\s\S]*?)```/g;
  const codeBlocks: string[] = [];
  for (const m of modelMessages) {
    let match;
    while ((match = codeBlockRegex.exec(m.content ?? '')) !== null) {
      codeBlocks.push(match[1]);
    }
  }

  if (codeBlocks.length === 0) {
    return { complexity_score: 0, readability_score: 0, best_practices_score: 0, security_score: 0, performance_score: 0, overall_score: 0, suggestions: ['No code found to analyze'], code_blocks_analyzed: 0 };
  }

  const totalCode = codeBlocks.join('\n');
  const lines = totalCode.split('\n');
  const maxIndent = Math.max(...lines.filter(l => l.trim()).map(l => l.length - l.trimStart().length), 0);
  const complexity = Math.max(0, 100 - maxIndent * 5);
  const commentLines = lines.filter(l => l.trim().startsWith('#') || l.trim().startsWith('//')).length;
  const readability = Math.min(100, 50 + (commentLines / (lines.length || 1)) * 100);
  const hasErrorHandling = /try|catch|except/i.test(totalCode);
  const bestPractices = hasErrorHandling ? 70 : 50;
  const dangerousPatterns = ['eval(', 'exec(', 'innerHTML', 'dangerouslySetInnerHTML'];
  const securityIssues = dangerousPatterns.filter(p => totalCode.includes(p)).length;
  const security = Math.max(0, 100 - securityIssues * 20);
  const performance = 75;
  const overall = (complexity + readability + bestPractices + security + performance) / 5;

  const suggestions: string[] = [];
  if (complexity < 70) suggestions.push('Consider breaking down complex functions into smaller ones');
  if (readability < 70) suggestions.push('Add more comments to explain complex logic');
  if (!hasErrorHandling) suggestions.push('Add error handling for robustness');
  if (securityIssues > 0) suggestions.push('Review code for potential security vulnerabilities');

  return {
    complexity_score: Math.round(complexity * 10) / 10,
    readability_score: Math.round(readability * 10) / 10,
    best_practices_score: Math.round(bestPractices * 10) / 10,
    security_score: Math.round(security * 10) / 10,
    performance_score: performance,
    overall_score: Math.round(overall * 10) / 10,
    suggestions,
    code_blocks_analyzed: codeBlocks.length,
  };
}

export function getPersonalInsights() {
  const sessions = getSessionsFromStore();
  const allMessages = getMessagesFromStore();

  const flavorMap: Record<string, number> = {};
  for (const s of sessions) {
    const f = s.flavor ?? 'universal';
    flavorMap[f] = (flavorMap[f] ?? 0) + 1;
  }
  const codingLanguages = Object.entries(flavorMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([language, sess]) => ({ language, sessions: sess, percentage: Math.round(sess / (sessions.length || 1) * 100 * 10) / 10 }));

  let consistency = 0;
  if (sessions.length > 0) {
    const dates = sessions.map((s: any) => new Date(s.created_at ?? 0));
    const oldest = Math.min(...dates.map((d: Date) => d.getTime()));
    const weeks = Math.max(1, (Date.now() - oldest) / (7 * 86400000));
    consistency = Math.min(100, (sessions.length / weeks) * 10);
  }

  const avgLen = allMessages.length > 0
    ? allMessages.reduce((s: number, m: any) => s + (m.content?.length ?? 0), 0) / allMessages.length
    : 0;
  const collaboration = Math.min(100, avgLen / 10);

  return {
    coding_languages: codingLanguages,
    project_types: [...new Set(sessions.map((s: any) => s.flavor ?? 'universal'))],
    collaboration_score: Math.round(collaboration * 10) / 10,
    consistency_score: Math.round(consistency * 10) / 10,
    recommendations: [
      'Try exploring different programming languages to expand your skills',
      'Consider contributing to open-source projects',
      'Set up regular coding sessions to improve consistency',
    ],
  };
}

export function getActivityHeatmap(timeRange: TimeRange = '30d'): ActivityHeatmap {
  const startDate = getStartDate(timeRange);
  const allMessages = getMessagesFromStore();
  const messages = allMessages.filter((m: any) => new Date(m.timestamp) >= startDate);

  // 7×24 matrix (weekday×hour)
  const matrix: number[][] = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const m of messages) {
    const d = new Date(m.timestamp);
    const wd = (d.getDay() + 6) % 7; // Mon=0
    matrix[wd][d.getHours()]++;
  }

  const heatmap = WEEKDAYS.map((day, wd) => ({
    day,
    day_index: wd,
    hours: matrix[wd].map((count, hour) => ({ hour, count })),
  }));

  let maxCount = 0;
  let peak: [number, number, number] = [0, 0, 0];
  for (let wd = 0; wd < 7; wd++) {
    for (let hr = 0; hr < 24; hr++) {
      if (matrix[wd][hr] > maxCount) { maxCount = matrix[wd][hr]; peak = [wd, hr, maxCount]; }
    }
  }

  return { time_range: timeRange, heatmap, max_count: Math.max(maxCount, 1), peak_hour: peak };
}

export function getCodeVelocity(weeks: number = 8): CodeVelocity {
  const allMessages = getMessagesFromStore();
  const now = new Date();
  const velocityTrend = [];
  for (let i = weeks; i > 0; i--) {
    const weekEnd = new Date(now.getTime() - (i - 1) * 7 * 86400000);
    const weekStart = new Date(weekEnd.getTime() - 7 * 86400000);
    const weekMsgs = allMessages.filter((m: any) => {
      const t = new Date(m.timestamp);
      return t >= weekStart && t < weekEnd && m.role === 'assistant';
    });
    const codeBlocks = weekMsgs.filter((m: any) => (m.content ?? '').includes('```')).length;
    const codeLines = weekMsgs.filter((m: any) => (m.content ?? '').includes('```'))
      .reduce((s: number, m: any) => s + (m.content ?? '').split('\n').length * 0.4, 0);
    velocityTrend.push({
      week: weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      week_start: weekStart.toISOString(),
      code_lines: Math.round(codeLines),
      code_blocks: codeBlocks,
    });
  }
  const avgWeeklyLines = Math.round(velocityTrend.reduce((s, w) => s + w.code_lines, 0) / Math.max(weeks, 1));
  return { weeks, velocity_trend: velocityTrend, avg_weekly_lines: avgWeeklyLines };
}

export function getSkillRadar(): SkillRadar {
  const allMessages = getMessagesFromStore();
  const skills: Record<string, number> = {
    Debugging: 0, Architecture: 0, Optimization: 0,
    Documentation: 0, Testing: 0, 'Code Review': 0,
  };
  const skillKeywords: Record<string, string[]> = {
    Debugging: ['error', 'bug', 'fix', 'debug', 'exception', 'traceback'],
    Architecture: ['architecture', 'design', 'structure', 'pattern', 'system'],
    Optimization: ['optimize', 'performance', 'speed', 'cache', 'efficient'],
    Documentation: ['comment', 'document', 'readme', 'explain', 'describe'],
    Testing: ['test', 'jest', 'pytest', 'unittest', 'assert', 'coverage'],
    'Code Review': ['review', 'refactor', 'clean', 'lint', 'quality'],
  };
  for (const m of allMessages) {
    const content = (m.content ?? '').toLowerCase();
    for (const [skill, kws] of Object.entries(skillKeywords)) {
      if (kws.some((kw: string) => content.includes(kw))) skills[skill]++;
    }
  }
  const maxScore = Math.max(...Object.values(skills), 1);
  const normalized = Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, Math.min(100, Math.round((v / maxScore) * 100 * 10) / 10)]));
  const topSkill = Object.entries(normalized).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'General';
  return {
    skills: Object.entries(normalized).map(([skill, score]) => ({ skill, score })),
    top_skill: topSkill,
    total_messages_analyzed: allMessages.length,
  };
}

export function exportAnalyticsCSV(timeRange: TimeRange = '30d'): void {
  const startDate = getStartDate(timeRange);
  const sessions = getSessionsFromStore();
  const filtered = sessions.filter((s: any) => new Date(s.created_at ?? 0) >= startDate);
  const rows = ['date,session_id,flavor,title'];
  for (const s of filtered) {
    rows.push(`${(s.created_at ?? '').slice(0, 10)},${(s.id ?? '').slice(0, 8)},${s.flavor ?? 'universal'},"${(s.title ?? '').replace(/"/g, '""')}"`);
  }
  const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `analytics_${timeRange}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
