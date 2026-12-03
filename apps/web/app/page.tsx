import type { EventType } from '@possession/shared';

const moments: EventType[] = ['goal', 'corner', 'card', 'shot_on_target'];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="text-3xl font-bold leading-tight">
        Possession <span className="text-neutral-400">—</span> Don&apos;t bet on the match. Own it.
      </h1>
      <p className="text-sm text-neutral-400">Micro-moments: {moments.join(' · ')}</p>
    </main>
  );
}
