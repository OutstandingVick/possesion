'use client';
import Link from 'next/link';
/** Never a blank screen: any render error lands here with a retry. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-5xl">🟨</div>
      <h1 className="font-display text-3xl font-extrabold">Something went sideways</h1>
      <p className="text-sm text-white/60">
        Usually a slow devnet RPC. Your squad and balance are safe on-chain.
      </p>
      <button
        onClick={reset}
        className="font-display h-12 w-full rounded-2xl bg-lime text-lg font-extrabold text-ink"
      >
        Try again
      </button>
      <Link href="/" className="text-sm text-white/50">
        Back to start
      </Link>
    </main>
  );
}
