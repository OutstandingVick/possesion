'use client';
/** Bottom pill tab bar; the active tab is a solid lime pill. */
import {
  IconBuildingStadium,
  IconChartLine,
  IconShirtSport,
  IconTrophy,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useGame } from '@/store/game';

const TABS = [
  { href: '/lobby', label: 'Lobby', icon: IconBuildingStadium },
  { href: '/build', label: 'Squad', icon: IconShirtSport },
  { href: '/live', label: 'Live', icon: IconChartLine },
  { href: '/leaderboard', label: 'Board', icon: IconTrophy },
];

export function TabBar() {
  const path = usePathname();
  const squad = useGame((s) => s.squad);
  const lastMatch = useGame((s) => s.lastMatch);
  return (
    <nav
      aria-label="App"
      className="tabbar fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),12px)] z-30 mx-auto flex w-[min(92vw,400px,calc(100%-20px))] justify-between rounded-full p-1.5"
    >
      {TABS.map((t) => {
        // After locking, "Squad" points at the live squad.
        const href = t.href === '/build' && squad && !lastMatch ? '/live' : t.href;
        const active = path === t.href || (t.href === '/live' && path === '/result');
        return (
          <Link
            key={t.href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold transition ${
              active ? 'bg-lime text-ink shadow-[0_0_18px_rgb(242_255_73/0.4)]' : 'text-white/60'
            }`}
          >
            <t.icon size={16} stroke={2.2} aria-hidden />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
