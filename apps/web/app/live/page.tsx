'use client';
import { IconArrowRight, IconCircleCheck, IconCircleX, IconRepeat } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CashoutButton, CashoutSheet } from '@/components/CashoutSheet';
import { LegBubbles } from '@/components/LegBubbles';
import { RingGauge } from '@/components/RingGauge';
import { Scoreboard, Ticker } from '@/components/Scoreboard';
import { AnimatedNumber, Button, ConnBanner, Empty, Shell, Spinner } from '@/components/ui';
import { pct, usd } from '@/lib/format';
import { useHydrated, useSquadLegs } from '@/lib/hooks';
import { useGame } from '@/store/game';

export default function Live() {
  const router = useRouter();
  const hydrated = useHydrated();
  const view = useGame((s) => s.view);
  const squad = useGame((s) => s.squad);
  const status = useGame((s) => s.status);
  const selling = useGame((s) => s.selling);
  const sellLeg = useGame((s) => s.sellLeg);
  const legs = useSquadLegs();
  const [confirm, setConfirm] = useState<number | null>(null);

  if (!hydrated)
    return (
      <Shell>
        <Spinner />
      </Shell>
    );
  if (!squad)
    return (
      <Shell back="/pitch" title="Live">
        <Empty title="No slip yet">
          <Link className="text-lime" href="/build">
            Build one <IconArrowRight size={14} className="inline" aria-hidden />
          </Link>
        </Empty>
      </Shell>
    );

  const pnl = view?.pnlPct ?? 0;
  const confirmLeg = confirm !== null ? legs[confirm] : undefined;

  return (
    <Shell className="gap-3">
      <ConnBanner />
      <Scoreboard />
      <Ticker max={3} />

      {/* squad value: full ring = double your stake */}
      <section className="flex flex-col items-center">
        <RingGauge
          size={230}
          value={(view?.markValue ?? 0) / Math.max(0.01, 2 * (view?.totalStake ?? 0))}
          down={pnl < 0}
        >
          <p className="mono-label">Slip value</p>
          <AnimatedNumber
            value={view?.markValue ?? 0}
            format={(n) => usd(n)}
            className="pixel-num mt-2 block text-[34px] text-white"
          />
          <span className={`tag mt-2 ${pnl >= 0 ? 'tag-up' : 'tag-down'}`}>
            <AnimatedNumber value={pnl} format={(n) => pct(n, 2)} />
          </span>
          <p className="mt-1.5 font-mono text-[10px] text-white/45">
            stake {usd(view?.totalStake ?? 0)}
          </p>
        </RingGauge>
      </section>

      {view ? (
        <LegBubbles
          height={200}
          bubbles={legs.map((l) => ({
            key: l.index,
            label: l.jersey,
            side: l.side,
            stake: l.costUsdc,
            status: l.status,
            value: l.status === 'sold' ? (l.soldUsdc ?? l.value) : l.value,
            onClick: l.status === 'open' ? () => setConfirm(l.index) : undefined,
          }))}
        />
      ) : (
        <Spinner label="Loading your slip…" />
      )}

      {view && <CashoutButton />}

      <ul className="flex flex-col gap-2">
        {legs.map((l) => (
          <li
            key={l.index}
            className={`glass cut-sm flex items-center gap-3 px-3 py-2.5 ${l.side === 'yes' ? 'edge-lime' : 'edge-purple'}`}
          >
            <span
              className={`pixel-num grid h-8 [text-shadow:none] w-8 place-items-center rounded-full text-sm ${l.side === 'yes' ? 'bg-lime text-ink' : 'bg-brand-purple text-white'}`}
            >
              {l.index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{l.title}</p>
              <p className="font-mono text-[10.5px] text-white/50">
                {l.side === 'yes' ? 'BACK' : 'FADE'} · cost {usd(l.costUsdc)}
                {l.status === 'open' && ` · ${Math.round(l.price * 100)}%`}
              </p>
            </div>
            {l.status === 'open' ? (
              <button
                onClick={() => setConfirm(l.index)}
                disabled={selling[l.index] || status !== 'live' || l.cashOut <= 0}
                className="font-display flex flex-col items-center rounded-full bg-lime px-4 py-1.5 text-ink shadow-[0_0_16px_rgb(242_255_73/0.35)] active:scale-95 disabled:bg-white/12 disabled:text-white/45 disabled:shadow-none"
              >
                <span className="text-[12px] leading-none">
                  {selling[l.index] ? 'Selling…' : 'Sell'}
                </span>
                <span className="font-mono text-[10px] font-bold tabular-nums leading-tight">
                  {usd(l.cashOut)}
                </span>
              </button>
            ) : (
              <span
                className={`tag ${l.status === 'won' ? 'tag-up' : l.status === 'lost' ? 'tag-down' : ''}`}
              >
                {l.status === 'won' ? (
                  <>
                    <IconCircleCheck size={13} aria-hidden /> {usd(l.value)}
                  </>
                ) : l.status === 'lost' ? (
                  <>
                    <IconCircleX size={13} aria-hidden /> $0
                  </>
                ) : (
                  <>
                    <IconRepeat size={13} aria-hidden /> Sold {usd(l.soldUsdc ?? l.value)}
                  </>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>

      {status === 'fullTime' && (
        <Button className="sticky bottom-[calc(max(env(safe-area-inset-bottom),12px)+64px)] mt-2" onClick={() => router.push('/result')}>
          Full time — see your result
        </Button>
      )}

      <CashoutSheet />

      {confirmLeg && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/70 backdrop-blur-sm"
          onClick={() => setConfirm(null)}
        >
          <div
            className="glass cut-lg edge-lime mx-auto w-full max-w-[440px] !bg-[#120f1c]/95 p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mono-label">Sell player #{confirmLeg.index + 1}</p>
            <h3 className="chrome-head mt-1 text-2xl">{confirmLeg.title}</h3>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-white/60">You paid</span>
              <span className="tabular-nums">{usd(confirmLeg.costUsdc)}</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="font-display text-sm">Cash out now</span>
              <span
                className={`pixel-num text-2xl ${confirmLeg.cashOut >= confirmLeg.costUsdc ? 'text-up' : 'text-down'}`}
              >
                {usd(confirmLeg.cashOut)}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={() => setConfirm(null)}>
                Keep
              </Button>
              <Button
                onClick={() => {
                  void sellLeg(confirmLeg.index);
                  setConfirm(null);
                }}
              >
                Sell
              </Button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
