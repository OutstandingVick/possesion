'use client';
import { useGame } from '@/store/game';

const ICON = { pending: '⏳', success: '✅', error: '⚠️', info: 'ℹ️' } as const;

/** Tx status toasts with Solana Explorer (devnet) links. */
export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto flex max-w-[420px] flex-col gap-2 px-3"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`glass cut-sm toast-in pointer-events-auto flex items-center gap-3 bg-[#110f18]/90 px-4 py-3 text-sm shadow-xl ${
            t.kind === 'error' ? 'edge-down' : t.kind === 'success' ? 'edge-lime' : 'edge-purple'
          }`}
        >
          <span className={t.kind === 'pending' ? 'animate-spin-slow' : ''}>{ICON[t.kind]}</span>
          <span className="flex-1 font-medium">{t.text}</span>
          {t.href && (
            <a
              href={t.href}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 font-semibold text-lime underline-offset-2 hover:underline"
            >
              Explorer ↗
            </a>
          )}
          <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-white/50">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
