'use client';
/**
 * Pinned feature carousel: the cabinet stays put on the left while scrolling steps through the
 * features. Right: "MOMENT n/6", title, subtitle, body and note. Bottom: tabs. Side: progress.
 */
import { useEffect, useRef } from 'react';
import { useScrollProgress } from '../landing/hooks';
import { Cabinet } from './Cabinet';
import { FeatureScreen } from './FeatureScreen';
import { FEATURES } from './moments';

export function FeatureCarousel() {
  const ref = useRef<HTMLElement>(null);
  const p = useScrollProgress(ref);
  const n = FEATURES.length;
  const i = Math.min(n - 1, Math.floor(p * n));
  const f = FEATURES[i]!;
  const tabs = useRef<HTMLDivElement>(null);

  // Phones: keep the active tab in view inside the scrolling tab bar.
  useEffect(() => {
    const bar = tabs.current;
    const tab = bar?.children[i] as HTMLElement | undefined;
    if (bar && tab) bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }, [i]);

  const jump = (k: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((k + 0.5) / n) * span, behavior: 'smooth' });
  };

  return (
    <section ref={ref} aria-label="How it plays" className="relative" style={{ height: `${n * 90 + 20}vh` }}>
      {/* scroll anchors for the main-menu tiles */}
      {FEATURES.map((g, k) => (
        <span key={g.key} id={`feature-${g.key}`} className="absolute left-0" style={{ top: `${((k + 0.5) / n) * 100}%` }} />
      ))}
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
        <div aria-hidden className="glow-blob glow-purple blob-drift left-[5%] top-[15%] h-[60vmin] w-[60vmin]" />
        <div aria-hidden className="glow-blob glow-magenta left-[20%] top-[40%] h-[40vmin] w-[40vmin]" />

        <div className="relative mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-4 px-6 pt-20 md:grid-cols-[1fr_1.1fr] md:gap-12">
          <div className="grid place-items-center">
            <Cabinet
              width="clamp(120px, min(24vw, 34vh), 300px)"
              yaw={18}
              pitch={4}
              screen={<FeatureScreen feature={f} />}
            />
          </div>

          <div key={f.key} className="screen-in max-w-[32rem] pb-4" aria-live="polite">
            <p className="q-eyebrow">
              Moment {i + 1}/{n}
            </p>
            <h3 className="q-h1 mt-3 text-[clamp(30px,4.4vw,60px)] text-white">{f.title}</h3>
            <p className="brand-display mt-3 text-[clamp(14px,1.4vw,18px)] text-brand-lime">{f.sub}</p>
            <p className="brand-text mt-4 text-[15px] leading-relaxed text-white/70 md:text-base">{f.body}</p>
            <p className="brand-text mt-4 flex gap-2 text-sm text-white/50">
              <span className="text-brand-purple-soft">+</span>
              {f.note}
            </p>
          </div>
        </div>

        {/* vertical progress */}
        <div aria-hidden className="absolute right-4 top-1/2 hidden h-40 w-[3px] -translate-y-1/2 rounded-full bg-white/10 md:block">
          <div className="w-full rounded-full bg-brand-lime" style={{ height: `${p * 100}%` }} />
        </div>

        {/* tabs */}
        <div ref={tabs} role="tablist" aria-label="Features" className="relative mx-auto mb-[max(env(safe-area-inset-bottom),20px)] flex max-w-full gap-1 overflow-x-auto px-4 [scrollbar-width:none]">
          {FEATURES.map((g, k) => (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={k === i}
              onClick={() => jump(k)}
              className={`brand-text shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
                k === i ? 'bg-brand-purple text-white' : 'text-white/45 hover:text-white'
              }`}
            >
              {g.tab}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
