/** "Connect wallet" anywhere fires this; the wallet adapter bundle loads (or reopens its picker) on it. */
export const WANT_WALLET_EVENT = 'possession:want-wallet';
export const requestWallet = () => window.dispatchEvent(new Event(WANT_WALLET_EVENT));
