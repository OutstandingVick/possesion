import Link from 'next/link';
import { ArcadeIntro } from '@/components/landing/ArcadeIntro';
import { brandFontVars } from '@/components/landing/fonts';
import { LandingCtas } from '@/components/Landing';
import './landing.css';

export default function Landing() {
  return (
    <div className={`${brandFontVars} brand-text pixel-backdrop min-h-dvh text-white`}>
      <nav className="fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-5 pb-6 pt-[max(env(safe-area-inset-top),14px)]">
        <span className="brand-logo text-lg text-brand-lime">Possession</span>
        <Link href="/leaderboard" className="brand-text text-sm font-bold text-white/70">
          Leaderboard
        </Link>
      </nav>

      <ArcadeIntro />

      <section id="press-start" className="mx-auto w-full max-w-[440px] px-5 pb-16 pt-10">
        <LandingCtas />
      </section>
    </div>
  );
}
