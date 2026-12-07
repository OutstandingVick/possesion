'use client';
import Link from 'next/link';
import { Pixel } from '@/components/landing/Pixel';
import { MASCOT } from '@/components/landing/sprites';
/** Never a blank screen: any render error lands here with a retry. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <Pixel sprite={MASCOT} size={72} className="bob" />
      <h1 className="chrome-head text-2xl">Something went sideways</h1>
      <p className="text-sm text-white/60">
        Usually a slow devnet RPC. Your squad and balance are safe on-chain.
      </p>
      <button
        onClick={reset}
        className="font-display h-12 w-full rounded-full bg-lime text-[15px] text-ink shadow-[0_0_28px_rgb(242_255_73/0.35)]"
      >
        Try again
      </button>
      <Link href="/" className="text-sm text-white/50">
        Back to start
      </Link>
    </main>
  );
}
