'use client';
import { IconBrandX, IconDownload, IconShare3 } from '@tabler/icons-react';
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
        className="glass cut-lg edge-lime relative overflow-hidden"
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
          className="font-display flex h-14 items-center justify-center gap-2 rounded-full bg-lime text-[15px] text-ink shadow-[0_0_28px_rgb(242_255_73/0.35)]"
        >
          <IconBrandX size={20} aria-hidden /> Share to X
        </a>
        <Button variant="ghost" onClick={nativeShare}>
          <IconShare3 size={18} aria-hidden /> More options
        </Button>
        <a href={img} download="possession-squad.png" className="mono-label text-center">
          <IconDownload size={14} className="mr-1 inline align-[-0.15em]" aria-hidden />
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
