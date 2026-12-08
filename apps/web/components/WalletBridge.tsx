'use client';
/**
 * Real wallets (loaded lazily, only when the user picks "Connect wallet"):
 * Wallet Standard auto-detects Phantom, Solflare and Backpack; Mobile Wallet Adapter covers Seeker / Android.
 */
import { useEffect, useMemo } from 'react';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { WalletModalProvider, useWalletModal } from '@solana/wallet-adapter-react-ui';
import {
  createDefaultAuthorizationCache,
  createDefaultChainSelector,
  createDefaultWalletNotFoundHandler,
  registerMwa,
} from '@solana-mobile/wallet-standard-mobile';
import type { VersionedTransaction } from '@solana/web3.js';
import '@solana/wallet-adapter-react-ui/styles.css';
import { config } from '@/lib/config';
import { setAdapterSigner } from '@/lib/tx';
import { WANT_WALLET_EVENT } from '@/lib/wallet-events';
import { useGame } from '@/store/game';

let mwaRegistered = false;
function registerMobileWallet() {
  if (mwaRegistered || typeof window === 'undefined') return;
  mwaRegistered = true;
  registerMwa({
    appIdentity: {
      name: 'Possession',
      uri: window.location.origin,
      icon: '/icons/icon-192.png',
    },
    authorizationCache: createDefaultAuthorizationCache(),
    chains: ['solana:devnet'],
    chainSelector: createDefaultChainSelector(),
    onWalletNotFound: createDefaultWalletNotFoundHandler(),
  });
}

function Sync({ openOnMount }: { openOnMount: boolean }) {
  const { publicKey, signTransaction, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const setWallet = useGame((s) => s.setWallet);

  useEffect(() => {
    if (openOnMount && !connected) setVisible(true);
    // Every later "Connect wallet" tap reopens the picker (the bridge stays mounted after the first).
    const open = () => setVisible(true);
    window.addEventListener(WANT_WALLET_EVENT, open);
    return () => window.removeEventListener(WANT_WALLET_EVENT, open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (connected && publicKey) {
      setWallet('wallet', publicKey.toBase58());
      setAdapterSigner(
        signTransaction
          ? (tx: VersionedTransaction) => signTransaction(tx) as Promise<VersionedTransaction>
          : null,
      );
    }
    return () => setAdapterSigner(null);
  }, [connected, publicKey, signTransaction, setWallet]);
  return null;
}

export default function WalletBridge({ openOnMount = false }: { openOnMount?: boolean }) {
  useMemo(registerMobileWallet, []);
  return (
    <ConnectionProvider endpoint={config.rpcUrl}>
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider>
          <Sync openOnMount={openOnMount} />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
