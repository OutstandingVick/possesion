import type { Viewport } from 'next';
import { brandFontVars } from '@/components/landing/fonts';
import { Footer } from '@/components/landing/Footer';
import { ContinueScene } from '@/components/quest/ContinueScene';
import { FeatureCarousel } from '@/components/quest/FeatureCarousel';
import { Header } from '@/components/quest/Header';
import { Hero } from '@/components/quest/Hero';
import { IntroScene } from '@/components/quest/IntroScene';
import { JoinSection } from '@/components/quest/JoinSection';
import { MenuScene } from '@/components/quest/MenuScene';
import { OptionsSection } from '@/components/quest/OptionsSection';
import './landing.css';
import './quest.css';

export const viewport: Viewport = { themeColor: '#050407', viewportFit: 'cover' };

export default function Landing() {
  return (
    <div className={`${brandFontVars} brand-text room min-h-dvh overflow-x-clip text-white`}>
      <Header />
      <main className="relative z-10">
        <IntroScene />
        <Hero />
        <JoinSection />
        <MenuScene />
        <FeatureCarousel />
        <OptionsSection />
        <ContinueScene />
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
      <div aria-hidden className="room-vignette" />
    </div>
  );
}
