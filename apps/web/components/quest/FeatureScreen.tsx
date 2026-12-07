'use client';
import {
  IconArrowRight,
  IconBallFootball,
  IconCheck,
  IconLock,
  IconTrophy,
  IconX,
} from '@tabler/icons-react';
/** What the cabinet screen shows for each feature in the carousel. Sized with container units. */
import type { Feature } from './moments';
import { useLeaders } from './useLeaders';

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="brand-text text-[4.5cqi] font-bold uppercase tracking-[0.2em] text-white/55">{children}</p>
);

function Pick() {
  return (
    <>
      <Label>Moment #3</Label>
      <div className="mt-[4%] w-[70%] rotate-[-4deg] rounded-[3cqi] border-2 border-brand-lime bg-brand-purple p-[6%] shadow-[0_0_6cqi_rgb(99_49_216/0.8)]">
        <p className="brand-display text-[7cqi] text-white">3+ goals</p>
        <p className="brand-text mt-[4%] text-[4.5cqi] text-brand-lime">Price 0.41</p>
      </div>
      <div className="mt-[6%] flex w-[70%] justify-between">
        <span className="brand-display flex items-center gap-[1cqi] text-[5cqi] text-white/50">
          <IconX size="5cqi" stroke={3} aria-hidden /> Fade
        </span>
        <span className="brand-display flex items-center gap-[1cqi] text-[5cqi] text-brand-lime">
          Back <IconCheck size="5cqi" stroke={3} aria-hidden />
        </span>
      </div>
    </>
  );
}

function Lock() {
  return (
    <>
      <IconLock size="16cqi" stroke={1.6} className="text-brand-lime" aria-hidden />
      <p className="brand-display mt-[4%] text-[7cqi] text-brand-lime">Squad locked</p>
      <div className="mt-[5%] flex w-[64%] flex-col gap-[3cqi]">
        {[0.9, 0.7, 0.8, 0.55, 0.65].map((w, i) => (
          <div key={i} className="h-[2.4cqi] rounded-full bg-brand-purple-soft/70" style={{ width: `${w * 100}%` }} />
        ))}
      </div>
      <p className="brand-text mt-[5%] text-[4cqi] text-white/55">1 tx · 5 legs · 0.000005 SOL</p>
    </>
  );
}

function Live() {
  return (
    <>
      <Label>Squad value · 63&apos;</Label>
      <p className="brand-display mt-[2%] text-[12cqi] text-brand-lime">+42%</p>
      <svg viewBox="0 0 100 40" className="mt-[3%] w-[78%]" aria-hidden>
        <polyline
          points="0,34 12,30 22,32 34,22 44,24 52,12 64,16 74,8 86,10 100,3"
          fill="none"
          stroke="#f2ff49"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="52" cy="12" r="2.5" fill="#fff" />
      </svg>
      <p className="brand-text mt-[3%] flex items-center gap-[1.5cqi] text-[4.5cqi] text-white">
        <IconBallFootball size="5cqi" aria-hidden /> 58&apos; Goal, Liverpool
      </p>
    </>
  );
}

function Sell() {
  return (
    <>
      <Label>Liverpool score next</Label>
      <p className="brand-display mt-[4%] flex items-center gap-[2cqi] text-[10cqi] text-white">
        0.62 <IconArrowRight size="8cqi" stroke={2.5} aria-hidden /> 0.88
      </p>
      <div className="mt-[6%] rounded-full bg-brand-lime px-[8%] py-[3%]">
        <span className="brand-display text-[6cqi] text-black">Sold +41%</span>
      </div>
    </>
  );
}

function Claim() {
  return (
    <>
      <IconTrophy size="18cqi" stroke={1.6} className="text-brand-lime" aria-hidden />
      <p className="brand-display mt-[4%] text-[7cqi] text-white">Full time</p>
      <p className="brand-display mt-[2%] text-[12cqi] text-brand-lime">+68 pUSDC</p>
    </>
  );
}

const SAMPLE = [
  ['AAA', '+212%'],
  ['VIC', '+148%'],
  ['OGB', '+96%'],
  ['YOU', '+41%'],
];

/** Real high scores when the match server has squads, a sample table otherwise. */
function Board() {
  const live = useLeaders(4);
  const rows = live?.length
    ? live.map((r) => [r.owner.slice(0, 3).toUpperCase(), `${r.pnlPct >= 0 ? '+' : ''}${r.pnlPct.toFixed(0)}%`])
    : SAMPLE;
  return (
    <>
      <p className="brand-display text-[7cqi] text-brand-lime">High scores</p>
      <ol className="mt-[5%] w-[70%]">
        {rows.map(([n, s], i) => (
          <li key={`${n}${i}`} className={`brand-display flex justify-between py-[1.5%] text-[6cqi] ${n === 'YOU' ? 'text-brand-lime' : 'text-white'}`}>
            <span>
              {i + 1}. {n}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

const SCREENS: Record<string, () => React.ReactElement> = {
  pick: Pick,
  lock: Lock,
  live: Live,
  sell: Sell,
  claim: Claim,
  board: Board,
};

export function FeatureScreen({ feature }: { feature: Feature }) {
  const Screen = SCREENS[feature.key] ?? Pick;
  return (
    <div key={feature.key} className="scanlines @container screen-in absolute inset-0 flex flex-col items-center justify-center bg-[#0d0820] p-[6%] text-center">
      <Screen />
    </div>
  );
}
