'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { explorerTx } from '@/lib/config';
import { errorText } from '@/lib/errors';
import { useGame } from '@/store/game';
import { requestWallet } from './Providers';

/** "Try the demo": burner wallet -> faucet -> fresh match -> lobby. Shared by every landing CTA. */
export function useTryDemo() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const walletKind = useGame((s) => s.walletKind);
  const pubkey = useGame((s) => s.pubkey);

  // Warm the lobby route so the redirect is instant.
  useEffect(() => router.prefetch('/lobby'), [router]);

  // Real wallet connected from the modal -> go to the lobby.
  useEffect(() => {
    if (walletKind === 'wallet' && pubkey && busy === 'wallet') router.push('/lobby');
  }, [walletKind, pubkey, busy, router]);

  const tryDemo = async () => {
    const g = useGame.getState();
    setBusy('demo');
    try {
      const { createBurner } = await import('@/lib/burner');
      const kp = createBurner();
      g.setWallet('burner', kp.publicKey.toBase58());
      const t = g.toast({ kind: 'pending', text: 'Funding your demo wallet…' }, 0);
      try {
        const res = await api.fund(kp.publicKey.toBase58());
        g.setFunded(true);
        g.updateToast(
          t,
          res.alreadyFunded
            ? { kind: 'info', text: 'Demo wallet ready' }
            : {
                kind: 'success',
                text: '+100 pUSDC & 0.02 SOL (devnet)',
                href: res.signature ? explorerTx(res.signature) : undefined,
              },
          5000,
        );
      } catch (err) {
        g.updateToast(t, { kind: 'error', text: errorText(err) }, 10000);
        if (!g.funded) return;
      }
      // Go straight to the lobby: it polls the match and shows setup progress. Starting the match
      // and reading balances happen in the background so a slow call can't strand you here.
      router.push('/lobby');
      void api.startDemoMatch().catch(() => null);
      void g.refreshBalances();
    } finally {
      setBusy(null);
    }
  };

  const connect = () => {
    setBusy('wallet');
    requestWallet();
  };
  return { busy, tryDemo, connect };
}
