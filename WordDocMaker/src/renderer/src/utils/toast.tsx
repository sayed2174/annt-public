/**
 * 🔔 Toast Notification System
 * Ported from frontend/src/utils/toast.jsx → Vanilla CSS version
 */

import { useState, useEffect } from 'react'

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const createToastEvent = (message: string, type: ToastType = 'info', duration = 3000): void => {
  const event = new CustomEvent('nexus-toast', {
    detail: { message, type, duration },
  });
  window.dispatchEvent(event);
};

export const showToast = (message: string, type: ToastType = 'info', duration = 3000): void => {
  createToastEvent(message, type, duration);
};

export const toast = {
  success: (message: string, duration?: number) => showToast(message, 'success', duration),
  error: (message: string, duration?: number) => showToast(message, 'error', duration),
  warning: (message: string, duration?: number) => showToast(message, 'warning', duration),
  info: (message: string, duration?: number) => showToast(message, 'info', duration),
};

const TOAST_STYLES: Record<ToastType, { bg: string; border: string; color: string; icon: string }> = {
  success: { bg: 'rgba(74, 222, 128, 0.1)', border: 'rgba(74, 222, 128, 0.3)', color: '#4ade80', icon: '✓' },
  error: { bg: 'rgba(248, 113, 113, 0.1)', border: 'rgba(248, 113, 113, 0.3)', color: '#f87171', icon: '✕' },
  warning: { bg: 'rgba(251, 191, 36, 0.1)', border: 'rgba(251, 191, 36, 0.3)', color: '#fbbf24', icon: '!' },
  info: { bg: 'rgba(96, 165, 250, 0.1)', border: 'rgba(96, 165, 250, 0.3)', color: '#60a5fa', icon: 'ℹ' },
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const { message, type, duration } = (e as CustomEvent).detail;
      const id = Date.now();
      setToasts(prev => [...prev, { id, message, type }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
    };

    window.addEventListener('nexus-toast', handleToast);
    return () => window.removeEventListener('nexus-toast', handleToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 16, right: 16, zIndex: 10000,
      display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      {toasts.map(t => {
        const s = TOAST_STYLES[t.type];
        return (
          <div key={t.id} style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 16px', borderRadius: 'var(--radius-md)',
            background: s.bg, border: `1px solid ${s.border}`, color: s.color,
            minWidth: 280, fontSize: 13, fontFamily: 'var(--font-sans)',
            boxShadow: 'var(--shadow-lg)',
            animation: 'slideDown 0.2s ease',
          }}>
            <span style={{ fontWeight: 700, fontSize: 14, flexShrink: 0 }}>{s.icon}</span>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              style={{ opacity: 0.5, cursor: 'pointer', fontSize: 16, background: 'none', color: 'inherit' }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
