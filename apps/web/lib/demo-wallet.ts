'use client';
/** "Get a demo wallet": burner keypair -> POST /demo/fund -> ready. Shared by the landing and /pitch. */
import { useState } from 'react';
import { api } from './api';
import { explorerTx } from './config';
import { fundErrorText } from './errors';
import { useGame } from '@/store/game';

export type DemoStep = 'idle' | 'creating' | 'funding' | 'ready' | 'error';

export function useDemoWallet() {
  const [step, setStep] = useState<DemoStep>('idle');
  const [error, setError] = useState<string | null>(null);

  const start = async (): Promise<boolean> => {
    const g = useGame.getState();
    setError(null);
    setStep('creating');
    try {
      const { createBurner } = await import('./burner');
      const kp = createBurner();
      const owner = kp.publicKey.toBase58();
      if (g.pubkey !== owner) g.setWallet('burner', owner);
      setStep('funding');
      const res = await api.fund(owner);
      g.setFunded(true);
      if (res.signature)
        g.toast(
          { kind: 'success', text: '+100 pUSDC & 0.02 SOL (devnet)', href: explorerTx(res.signature) },
          5000,
        );
      void g.refreshBalances();
      setStep('ready');
      return true;
    } catch (err) {
      setError(fundErrorText(err));
      setStep('error');
      return false;
    }
  };

  return { step, error, start, busy: step === 'creating' || step === 'funding' };
}
