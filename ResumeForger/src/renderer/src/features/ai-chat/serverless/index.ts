/**
 * 🚀 Serverless Module Index
 * Single import point for all serverless services.
 * Default: Serverless Mode ENABLED
 */

export * from './serverlessDevAgent';
export * from './serverlessMemoryStore';
export * from './serverlessAnalyticsEngine';
export * from './serverlessRAGEngine';
export * from './serverlessPortingEngine';
export * from './serverlessWordEngine';
export * from './serverlessBlackboard';
export * from './serverlessTaskLedger';
export * from './serverlessPostgresClient';
export * from './serverlessAgentTools';
export {
  SERVERLESS_DEV_USER,
  serverlessAuthAPI,
  type AuthUser,
  type TokenResponse
} from './serverlessAuthService';

/** Enable serverless mode globally (persists across reloads) */
export function enableServerlessMode(): void {
  localStorage.setItem('AWMS_SERVERLESS_MODE', 'true');
  try {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('auth_token');
  } catch {}
  console.info('[AWMS] Serverless mode ENABLED — FastAPI credentials cleared, using default serverless user');
}

/** Disable serverless mode (falls back to FastAPI backend & Postgres) */
export function disableServerlessMode(): void {
  localStorage.setItem('AWMS_SERVERLESS_MODE', 'false');
  console.info('[AWMS] Serverless mode DISABLED — using FastAPI backend & PostgreSQL');
}

/** Check if serverless mode is active (Default: true) */
export function isServerless(): boolean {
  try { return localStorage.getItem('AWMS_SERVERLESS_MODE') !== 'false'; } catch { return true; }
}
