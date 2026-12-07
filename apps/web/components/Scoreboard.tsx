'use client';
import { explorerTx } from '@/lib/config';
import { IconExternalLink } from '@tabler/icons-react';
import { Glyph } from './Glyph';
import { MascotSays } from './Mascot';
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

/** Live commentary: the newest line comes from the pixel mascot, older lines stack under it. */
export function Ticker({ max = 4 }: { max?: number }) {
  const feed = useGame((s) => s.feed);
  if (!feed.length)
    return <MascotSays>Waiting for the first moment…</MascotSays>;
  const [first, ...rest] = feed.slice(0, max);
  const link = (sig?: string) =>
    sig ? (
      <a
        href={explorerTx(sig)}
        target="_blank"
        rel="noreferrer"
        className="tag tag-lime ml-1 !px-1.5 !py-0"
        aria-label="Oracle transaction"
      >
        tx <IconExternalLink size={11} aria-hidden />
      </a>
    ) : null;
  return (
    <div aria-live="polite">
      <ul className="flex flex-col gap-1.5">
        <li key={first!.id} className="ticker-in">
          <MascotSays>
            <Glyph e={first!.emoji} size={16} className="mr-1 text-brand-lime" />
            <span className="font-semibold">{first!.text}</span>
            {first!.impact && <span className="text-white/75"> — {first!.impact}</span>}
            {link(first!.txSig)}
          </MascotSays>
        </li>
        {rest.map((f) => (
          <li key={f.id} className="ticker-in flex items-start gap-2 pl-[52px] text-[13px] text-white/60">
            <Glyph e={f.emoji} size={15} className="mt-0.5" />
            <span className="flex-1">{f.text}</span>
            {link(f.txSig)}
          </li>
        ))}
      </ul>
    </div>
  );
}
