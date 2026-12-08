'use client';
/** Split section: copy on the left, an angled cabinet showing a QR code to join the shared match. */
import { useEffect, useState } from 'react';
import { Cabinet } from './Cabinet';
import { QrCode } from './QrCode';

export function JoinSection() {
  const [url, setUrl] = useState('https://possession.app');
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.origin), []);

  const invite = async () => {
    const data = { title: 'Possession', text: 'Join my match on Possession', url };
    if (navigator.share) {
      await navigator.share(data).catch(() => undefined);
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      id="join"
      className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 py-24 md:grid-cols-2 md:py-32"
    >
      <div className="max-w-[30rem]">
        <p className="q-eyebrow">Start</p>
        <h2 className="q-h1 mt-4 text-[clamp(32px,4.6vw,64px)] text-white">
          Old-school looks, new-school money.
        </h2>
        <p className="brand-text mt-6 text-base leading-relaxed text-white/70 md:text-lg">
          Everyone in the room plays the same match from their own phone. Scan the screen, get a
          devnet wallet in seconds, and build your slip before 30&apos;. Every pick settles on
          Solana, so the scoreboard is the chain.
        </p>
        <button type="button" onClick={invite} className="pill pill-line mt-8">
          {copied ? 'Link copied' : 'Invite your friends'}
        </button>
      </div>

      <div className="relative grid place-items-center py-6">
        <div aria-hidden className="glow-blob glow-magenta blob-drift h-[60%] w-[70%]" />
        <div aria-hidden className="glow-blob glow-blue left-[10%] top-[30%] h-[40%] w-[40%]" />
        <Cabinet
          width="clamp(220px, 26vw, 330px)"
          yaw={-26}
          pitch={6}
          screen={
            <div className="scanlines absolute inset-0 flex flex-col items-center justify-center gap-[6%] bg-[#0d0820] p-[8%]">
              <QrCode value={url} className="aspect-square w-[58%] rounded-[4px]" />
              <p className="brand-display text-center text-[clamp(10px,1.3vw,16px)] text-brand-lime">
                Scan to join in
              </p>
            </div>
          }
        />
      </div>
    </section>
  );
}
