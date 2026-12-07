import type { Viewport } from 'next';
import { Hero } from '@/components/quest/Hero';
import { JoinSection } from '@/components/quest/JoinSection';
import { MenuScene } from '@/components/quest/MenuScene';
import { FeatureCarousel } from '@/components/quest/FeatureCarousel';
import { OptionsSection } from '@/components/quest/OptionsSection';
import { Header } from '@/components/quest/Header';
import { IntroScene } from '@/components/quest/IntroScene';
import { brandFontVars } from '@/components/landing/fonts';
import { FloatingSprites } from '@/components/landing/FloatingSprites';
import { Footer } from '@/components/landing/Footer';
import { HowItPlays } from '@/components/landing/HowItPlays';
import { LiveLeaders } from '@/components/landing/LiveLeaders';
import { LiveScoreboard } from '@/components/landing/LiveScoreboard';
import { Marquee } from '@/components/landing/Marquee';
import { PixelBurst } from '@/components/landing/PixelBurst';
import { PowerBar } from '@/components/landing/PowerBar';
import { PressStart } from '@/components/landing/PressStart';
import { SwipeToy } from '@/components/landing/SwipeToy';
import { WhySolana } from '@/components/landing/WhySolana';
import './landing.css';
import './quest.css';

export const viewport: Viewport = { themeColor: '#0a0a0c', viewportFit: 'cover' };

export default function Landing() {
  return (
    <div
      className={`${brandFontVars} brand-text pixel-backdrop min-h-dvh overflow-x-clip text-white`}
    >
      <Header />

      <FloatingSprites />
      <PixelBurst />
      <PowerBar />
      <main className="relative z-10">
        <IntroScene />
        <Hero />
        <JoinSection />
        <MenuScene />
        <FeatureCarousel />
        <OptionsSection />
        <Marquee />
        <HowItPlays />
        {/* Desktop: pairs side by side; phones stack them. */}
        <div className="mx-auto lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start">
          <LiveScoreboard />
          <SwipeToy />
        </div>
        <div className="mx-auto lg:grid lg:max-w-5xl lg:grid-cols-2 lg:items-start">
          <WhySolana />
          <LiveLeaders />
        </div>
        <PressStart />
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}
