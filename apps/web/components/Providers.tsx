'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { WANT_WALLET_EVENT } from '@/lib/wallet-events';
import { useGame } from '@/store/game';
import { Realtime } from './Realtime';
import { Toasts } from './Toasts';

const WalletBridge = dynamic(() => import('./WalletBridge'), { ssr: false });

export { requestWallet } from '@/lib/wallet-events';

export function Providers({ children }: { children: React.ReactNode }) {
  const walletKind = useGame((s) => s.walletKind);
  const [want, setWant] = useState(false);
  useEffect(() => {
    const on = () => setWant(true);
    window.addEventListener(WANT_WALLET_EVENT, on);
    return () => window.removeEventListener(WANT_WALLET_EVENT, on);
  }, []);
  // Installable PWA (production builds only; dev HMR and service workers don't mix).
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return (
    <>
      <Realtime />
      {(want || walletKind === 'wallet') && <WalletBridge openOnMount={want} />}
      {children}
      <Toasts />
    </>
  );
}
