'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useGame } from '@/store/game';
import { requestWallet } from './Providers';

/**
 * Landing CTAs. "Kick off" goes straight to the pitch, which runs the demo-wallet flow there
 * (with progress and retry) when there's no funded wallet yet. "Connect wallet" opens the picker.
 */
export function useTryDemo() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const walletKind = useGame((s) => s.walletKind);
  const pubkey = useGame((s) => s.pubkey);

  useEffect(() => router.prefetch('/pitch'), [router]);

  // Real wallet connected from the picker -> go to the pitch.
  useEffect(() => {
    if (walletKind === 'wallet' && pubkey && busy === 'wallet') router.push('/pitch');
  }, [walletKind, pubkey, busy, router]);

  const tryDemo = () => {
    setBusy('demo');
    const { pubkey: pk, funded } = useGame.getState();
    router.push(pk && funded ? '/pitch' : '/pitch?demo=1');
  };

  const connect = () => {
    setBusy('wallet');
    requestWallet();
  };
  return { busy, tryDemo, connect };
}
