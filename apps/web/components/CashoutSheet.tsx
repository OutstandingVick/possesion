'use client';
/** "Cash out slip": one button with the live total, and a confirm sheet with the per-pick breakdown. */
import { IconAlertTriangle, IconCash } from '@tabler/icons-react';
import { Button, Spinner } from '@/components/ui';
import { usd } from '@/lib/format';
import { useSquadLegs } from '@/lib/hooks';
import { useGame } from '@/store/game';

/** Why the button is disabled, or null when a cash out is possible. */
function blockedReason(status: string, settled: boolean, openLegs: number): string | null {
  if (settled) return 'This slip is settled.';
  if (status === 'fullTime')
    return 'Full time: open picks resolve now, claim on the result screen.';
  if (status !== 'live') return 'Cash out opens at kickoff.';
  if (openLegs === 0) return 'Nothing left to sell. Resolved winning picks pay at full time.';
  return null;
}

export function CashoutButton() {
  const view = useGame((s) => s.view);
  const status = useGame((s) => s.status);
  const cashout = useGame((s) => s.cashout);
  const openCashout = useGame((s) => s.openCashout);
  const legs = useSquadLegs();

  const open = legs.filter((l) => l.status === 'open' && l.cashOut > 0);
  const total = view?.cashOutNow ?? open.reduce((s, l) => s + l.cashOut, 0);
  const count = view?.cashOutLegs ?? open.length;
  const reason = blockedReason(status, view?.status === 'settled', count);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={() => void openCashout()}
        disabled={!!reason || cashout.sending}
        className="font-display flex w-full items-center justify-center gap-2 rounded-full bg-lime px-5 py-3.5 text-[15px] text-ink shadow-[0_0_28px_rgb(242_255_73/0.45)] transition active:scale-[0.98] disabled:bg-white/10 disabled:text-white/45 disabled:shadow-none"
      >
        <IconCash size={18} aria-hidden />
        {cashout.sending ? 'Cashing out…' : `Cash out slip · ${usd(total)}`}
      </button>
      <p className="text-center font-mono text-[10.5px] text-white/50">
        {reason ?? `Sells ${count} open pick${count === 1 ? '' : 's'} in one transaction`}
      </p>
    </div>
  );
}

export function CashoutSheet() {
  const cashout = useGame((s) => s.cashout);
  const confirmCashout = useGame((s) => s.confirmCashout);
  const closeCashout = useGame((s) => s.closeCashout);
  const legs = useSquadLegs();
  if (!cashout.open) return null;

  const q = cashout.quote;
  const held = legs.filter((l) => l.status === 'won');
  const cost = q
    ? q.legs.reduce((s, l) => s + (legs.find((x) => x.index === l.leg)?.costUsdc ?? 0), 0)
    : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end bg-black/70 backdrop-blur-sm"
      onClick={() => !cashout.sending && closeCashout()}
    >
      <div
        role="dialog"
        aria-label="Cash out slip"
        className="glass cut-lg edge-lime mx-auto w-full max-w-[440px] !bg-[#120f1c]/95 p-5 pb-[max(env(safe-area-inset-bottom),20px)]"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="mono-label">Cash out slip</p>
        <h3 className="chrome-head mt-1 text-2xl">Sell every open pick</h3>

        {cashout.repriced && q && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-purple/25 px-3 py-2 text-[12.5px] text-white/85">
            <IconAlertTriangle size={16} className="mt-0.5 shrink-0 text-lime" aria-hidden />
            The match moved, so the price changed. Check the new total and confirm again.
          </p>
        )}

        {!q && cashout.loading && <Spinner label="Pricing your picks…" />}
        {!q && !cashout.loading && cashout.error && (
          <p className="mt-4 text-sm text-down">{cashout.error}</p>
        )}

        {q && (
          <>
            <ul className="mt-4 flex flex-col gap-1.5">
              <li className="grid grid-cols-[1fr_auto_auto] gap-3 font-mono text-[10px] uppercase text-white/45">
                <span>Pick</span>
                <span className="text-right">Shares</span>
                <span className="w-16 text-right">Cash out</span>
              </li>
              {q.legs.map((l) => {
                const leg = legs.find((x) => x.index === l.leg);
                return (
                  <li
                    key={l.leg}
                    className="grid grid-cols-[1fr_auto_auto] items-baseline gap-3 text-sm"
                  >
                    <span className="truncate">
                      <span className="text-white/45">#{l.leg + 1}</span> {leg?.title ?? 'Pick'}
                    </span>
                    <span className="text-right font-mono text-[12px] tabular-nums text-white/70">
                      {l.shares.toFixed(2)}
                    </span>
                    <span className="w-16 text-right tabular-nums">{usd(l.usdc)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex items-baseline justify-between border-t border-white/10 pt-3">
              <span className="font-display text-sm">You get</span>
              <span
                className={`pixel-num text-2xl ${q.totalUsdc >= cost ? 'text-up' : 'text-down'} ${cashout.loading ? 'opacity-50' : ''}`}
              >
                {usd(q.totalUsdc)}
              </span>
            </div>
            <p className="mt-1 text-right font-mono text-[10.5px] text-white/45">
              these picks cost {usd(cost)}
            </p>
          </>
        )}

        {held.length > 0 && (
          <p className="mt-3 text-[12px] leading-relaxed text-white/60">
            {held.length} resolved winning pick{held.length === 1 ? ' stays' : 's stay'} on your slip and
            {held.length === 1 ? 'pays' : 'pay'} {usd(held.reduce((s, l) => s + l.value, 0))} at full time.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={closeCashout} disabled={cashout.sending}>
            Keep
          </Button>
          <Button
            onClick={() => void confirmCashout()}
            disabled={!q || cashout.loading || cashout.sending}
          >
            {cashout.sending
              ? 'Cashing out…'
              : cashout.repriced
                ? `Confirm ${q ? usd(q.totalUsdc) : ''}`
                : 'Cash out'}
          </Button>
        </div>
      </div>
    </div>
  );
}
