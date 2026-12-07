'use client';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconExternalLink,
  IconInfoCircle,
  IconLoader2,
  IconX,
} from '@tabler/icons-react';
import { useGame } from '@/store/game';

const ICON = {
  pending: IconLoader2,
  success: IconCircleCheck,
  error: IconAlertTriangle,
  info: IconInfoCircle,
} as const;
const TONE = {
  pending: 'text-white/70',
  success: 'text-up',
  error: 'text-down',
  info: 'text-brand-purple-soft',
} as const;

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
          className={`glass cut-sm toast-in pointer-events-auto flex items-center gap-3 bg-[#0a0a0c]/90 px-4 py-3 text-sm shadow-xl ${
            t.kind === 'error' ? 'edge-down' : t.kind === 'success' ? 'edge-lime' : 'edge-purple'
          }`}
        >
          {(() => {
            const I = ICON[t.kind];
            return (
              <I
                size={20}
                stroke={2}
                aria-hidden
                className={`shrink-0 ${TONE[t.kind]} ${t.kind === 'pending' ? 'animate-spin-slow' : ''}`}
              />
            );
          })()}
          <span className="flex-1 font-medium">{t.text}</span>
          {t.href && (
            <a
              href={t.href}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 font-semibold text-lime underline-offset-2 hover:underline"
            >
              Explorer <IconExternalLink size={14} className="inline align-[-0.1em]" aria-hidden />
            </a>
          )}
          <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-white/50">
            <IconX size={16} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
