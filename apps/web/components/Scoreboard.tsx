'use client';
import { explorerTx } from '@/lib/config';
import { TEAMS } from '@/lib/markets';
import { useGame } from '@/store/game';

export function Scoreboard() {
  const home = useGame((s) => s.home);
  const away = useGame((s) => s.away);
  const minute = useGame((s) => s.minute);
  const status = useGame((s) => s.status);
  return (
    <div className="glass cut-sm edge-cyan flex items-center justify-between px-4 py-3">
      <Team short={TEAMS.home.short} name={TEAMS.home.name} color="bg-red-600" reds={0} />
      <div className="flex flex-col items-center">
        <div className="pixel-num text-4xl text-white">
          {home.goals}
          <span className="mx-1.5 text-white/40">–</span>
          {away.goals}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest">
          {status === 'live' ? (
            <>
              <span className="live-dot h-2 w-2 rounded-full bg-down" />
              <span className="tabular-nums text-down">{minute}&apos;</span>
            </>
          ) : status === 'fullTime' ? (
            <span className="text-white/70">FULL TIME</span>
          ) : (
            <span className="text-white/60">KICK-OFF SOON</span>
          )}
        </div>
      </div>
      <Team
        short={TEAMS.away.short}
        name={TEAMS.away.name}
        color="bg-red-800"
        reds={away.cards > 0 ? 1 : 0}
        right
      />
    </div>
  );
}

function Team({
  short,
  name,
  color,
  right,
}: {
  short: string;
  name: string;
  color: string;
  reds: number;
  right?: boolean;
}) {
  return (
    <div className={`flex w-24 items-center gap-2 ${right ? 'flex-row-reverse text-right' : ''}`}>
      <span
        className={`grid h-9 w-9 place-items-center ${color} font-display text-[9px] ring-1 ring-white/25 [clip-path:polygon(50%_0,100%_18%,92%_80%,50%_100%,8%_80%,0_18%)]`}
      >
        {short}
      </span>
      <span className="font-display text-[11px] leading-tight">
        {name.split(' ').slice(-1)[0]}
      </span>
    </div>
  );
}

/** Live event ticker with commentary lines. */
export function Ticker({ max = 4 }: { max?: number }) {
  const feed = useGame((s) => s.feed);
  if (!feed.length)
    return <p className="px-1 py-2 text-sm text-white/50">Waiting for the first moment…</p>;
  return (
    <ul className="flex flex-col gap-1.5" aria-live="polite">
      {feed.slice(0, max).map((f, i) => (
        <li
          key={f.id}
          className={`ticker-in flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${i === 0 ? 'bg-white/10' : 'bg-white/[0.04] text-white/70'}`}
        >
          <span className="text-base leading-5">{f.emoji}</span>
          <span className="flex-1">
            <span className="font-semibold">{f.text}</span>
            {f.impact && <span className="text-white/80"> — {f.impact}</span>}
          </span>
          {f.txSig && (
            <a
              href={explorerTx(f.txSig)}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-lime/80"
              aria-label="Oracle transaction"
            >
              ↗
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
