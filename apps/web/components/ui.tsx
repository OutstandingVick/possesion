'use client';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '@/store/game';
import { backendConfigured } from '@/lib/config';
import { shortKey, usd } from '@/lib/format';
import { useOffline } from '@/lib/hooks';
import { Pixel } from './landing/Pixel';
import { Mark } from './Mark';
import { TabBar } from './TabBar';
import { BALL, COIN, MASCOT } from './landing/sprites';

/** 390px-first page frame. */
export function Shell({
  children,
  back,
  title,
  tabs = true,
  className = '',
}: {
  children: React.ReactNode;
  back?: string;
  title?: string;
  /** Show the bottom tab bar (and leave room for it). On by default. */
  tabs?: boolean;
  className?: string;
}) {
  return (
    <div className="phone-stage">
      <div className="phone">
        <div className="phone-bezel">
          <div className="phone-screen">
            <div className="phone-scroll">
            <main
              className={`mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 ${tabs ? 'pb-28' : 'pb-[max(env(safe-area-inset-bottom),16px)]'} pt-[max(env(safe-area-inset-top),12px)] ${className}`}
            >
              {(back || title) && (
                <header className="mb-3 flex h-10 items-center gap-3">
                  {back && (
                    <Link
                      href={back}
                      aria-label="Back"
                      className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.07] text-lg ring-1 ring-inset ring-white/10 backdrop-blur"
                    >
                      <IconArrowLeft size={20} stroke={2.2} aria-hidden />
                    </Link>
                  )}
                  <Link href="/" aria-label="Possession home" className="shrink-0 text-brand-lime">
                    <Mark size={30} />
                  </Link>
                  {title && (
                    <h1 className="chrome-head min-w-0 truncate whitespace-nowrap text-[16px]">
                      {title}
                    </h1>
                  )}
                  <div className="ml-auto shrink-0">
                    <WalletChip />
                  </div>
                </header>
              )}
              {children}
            </main>
            </div>
            {tabs && <TabBar />}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WalletChip() {
  const pubkey = useGame((s) => s.pubkey);
  const usdc = useGame((s) => s.usdc);
  const kind = useGame((s) => s.walletKind);
  if (!pubkey) return null;
  return (
    <div className="flex items-center gap-2 rounded-full bg-white/[0.07] py-1 pl-1.5 pr-3 text-xs ring-1 ring-inset ring-white/10 backdrop-blur">
      <Pixel sprite={COIN} size={18} />
      <span className="font-display tabular-nums text-brand-lime">{usd(usdc)}</span>
      <span className="mono-label hidden !text-[10px] min-[400px]:inline">
        {kind === 'burner' ? 'demo · ' : ''}
        {shortKey(pubkey)}
      </span>
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const styles = {
    primary:
      'bg-lime text-ink shadow-[0_0_28px_rgb(242_255_73/0.35)] disabled:bg-white/12 disabled:text-white/45 disabled:shadow-none',
    ghost:
      'bg-white/[0.06] text-white ring-1 ring-inset ring-brand-purple-soft/50 backdrop-blur disabled:opacity-50',
    danger: 'bg-down/15 text-down ring-1 ring-inset ring-down/60 disabled:opacity-50',
  }[variant];
  return (
    <button
      {...props}
      className={`font-display flex h-14 items-center justify-center gap-2 rounded-full px-6 text-[15px] tracking-wide transition active:scale-[0.97] ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/** Number that tweens to its new value and flashes green/red on change. */
export function AnimatedNumber({
  value,
  format,
  className = '',
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const [shown, setShown] = useState(value);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (Math.abs(a - b) < 1e-9) return;
    setFlash(b > a ? 'up' : 'down');
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 700);
      const e = 1 - (1 - k) ** 3;
      setShown(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = b;
    };
    raf = requestAnimationFrame(step);
    const t = setTimeout(() => setFlash(null), 900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      from.current = b;
    };
  }, [value]);
  return (
    <span
      className={`tabular-nums transition-colors duration-500 ${flash === 'up' ? 'text-up' : flash === 'down' ? 'text-down' : ''} ${className}`}
    >
      {format(shown)}
    </span>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10" role="status">
      <Pixel sprite={BALL} size={36} className="pixel-bounce" />
      <span className="h-1.5 w-8 rounded-full bg-black/60 blur-[2px]" aria-hidden />
      <span className="mono-label">{label ?? 'Loading'}</span>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="glass cut-lg flex flex-col items-center gap-3 px-6 py-10 text-center">
      <Pixel sprite={MASCOT} size={56} className="bob" />
      <p className="chrome-head text-xl">{title}</p>
      {children && <div className="text-sm text-white/60">{children}</div>}
    </div>
  );
}

/** Shown when the market server can't be reached: one message and a retry. */
export function ConnBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div role="alert" className="tag tag-down mb-2 flex items-center gap-2 self-center">
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-current" />
      {backendConfigured ? 'Market offline — try again shortly' : 'Backend not configured'}
      {backendConfigured && (
        <button
          className="underline underline-offset-2"
          onClick={() => useGame.getState().retryConn()}
        >
          Retry
        </button>
      )}
    </div>
  );
}
