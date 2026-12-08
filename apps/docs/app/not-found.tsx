import Link from 'next/link';
import { Mark } from '@/components/mark';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <Mark size={56} />
      <p className="font-mono text-sm text-brand-purple-soft">404 · OFFSIDE</p>
      <h1 className="font-display text-3xl uppercase">This page isn&apos;t on the pitch</h1>
      <p className="max-w-md text-fd-muted-foreground">The link may be old, or the page moved.</p>
      <div className="flex gap-3">
        <Link href="/docs" className="rounded-full bg-brand-lime px-5 py-2.5 font-bold text-brand-black">
          Docs home
        </Link>
        <Link href="/" className="rounded-full border border-fd-border px-5 py-2.5 font-bold">
          Landing
        </Link>
      </div>
    </main>
  );
}
