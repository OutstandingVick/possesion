'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Button, Shell, Spinner } from '@/components/ui';
import { config } from '@/lib/config';

function ShareInner() {
  const q = useSearchParams();
  const qs = q.toString();
  const img = `/api/og?${qs}`;
  const pnl = Number(q.get('pnl') ?? 0);
  const score = (q.get('score') ?? '0-0').replace('-', '–');
  const text = `Possession · LIV ${score} MUN · My squad ${pnl >= 0 ? '+' : ''}${pnl.toFixed(1)}% ⚽\nDon't bet on the match. Own it.`;
  const url = `${config.siteUrl}/share?${qs}`;
  const [loaded, setLoaded] = useState(false);

  const nativeShare = async () => {
    try {
      const blob = await (await fetch(img)).blob();
      const file = new File([blob], 'possession-squad.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url });
        return;
      }
      await navigator.share?.({ text, url });
    } catch {
      /* cancelled */
    }
  };

  return (
    <Shell back="/result" title="Share">
      <div
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-pitch-900"
        style={{ aspectRatio: '1200 / 630' }}
      >
        {!loaded && (
          <div className="absolute inset-0 grid place-items-center">
            <Spinner label="Drawing your card…" />
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img}
          alt={text}
          className="h-full w-full object-cover"
          onLoad={() => setLoaded(true)}
        />
      </div>
      <div className="mt-5 flex flex-col gap-3">
        <a
          href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noreferrer"
          className="font-display glow-lime flex h-14 items-center justify-center gap-2 rounded-2xl bg-lime text-xl font-extrabold text-ink"
        >
          Share to 𝕏
        </a>
        <Button variant="ghost" onClick={nativeShare}>
          More options
        </Button>
        <a href={img} download="possession-squad.png" className="text-center text-sm text-white/60">
          Download image
        </a>
      </div>
    </Shell>
  );
}

export default function Share() {
  return (
    <Suspense fallback={<Spinner />}>
      <ShareInner />
    </Suspense>
  );
}
