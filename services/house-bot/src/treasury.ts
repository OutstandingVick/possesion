/** House treasury: SOL for fees/faucet, pUSDC in the vault for payouts. Cached so /health stays cheap. */
import { type Connection, LAMPORTS_PER_SOL, type PublicKey } from '@solana/web3.js';

export interface TreasuryStatus {
  houseSol: number;
  vaultUsdc: number;
  ok: boolean;
  low: string[];
  checkedAt: number;
}

export const MIN_HOUSE_SOL = Number(process.env.TREASURY_MIN_SOL ?? 0.3);
export const MIN_VAULT_USDC = Number(process.env.TREASURY_MIN_VAULT ?? 5_000);

export function assess(houseSol: number, vaultUsdc: number) {
  const low: string[] = [];
  if (houseSol < MIN_HOUSE_SOL) low.push(`house SOL ${houseSol.toFixed(3)} < ${MIN_HOUSE_SOL}`);
  if (vaultUsdc < MIN_VAULT_USDC)
    low.push(`vault pUSDC ${vaultUsdc.toFixed(0)} < ${MIN_VAULT_USDC}`);
  return { ok: low.length === 0, low };
}

export class Treasury {
  private cache?: TreasuryStatus;
  private warned = '';

  constructor(
    private readonly connection: () => Connection,
    private readonly house: PublicKey,
    private readonly vault: PublicKey,
    private readonly log: (msg: string) => void = console.warn,
    private readonly ttlMs = 15_000,
  ) {}

  async status(fresh = false): Promise<TreasuryStatus> {
    if (!fresh && this.cache && Date.now() - this.cache.checkedAt < this.ttlMs) return this.cache;
    const c = this.connection();
    const [lamports, vault] = await Promise.all([
      c.getBalance(this.house),
      c.getTokenAccountBalance(this.vault).catch(() => null),
    ]);
    const houseSol = lamports / LAMPORTS_PER_SOL;
    const vaultUsdc = Number(vault?.value.uiAmount ?? 0);
    const { ok, low } = assess(houseSol, vaultUsdc);
    const key = low.join(';');
    if (!ok && key !== this.warned) this.log(`WARN treasury low: ${key}. Run "pnpm top-up".`);
    this.warned = key;
    this.cache = { houseSol, vaultUsdc, ok, low, checkedAt: Date.now() };
    return this.cache;
  }
}
