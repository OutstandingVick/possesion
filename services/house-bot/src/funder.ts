/** Demo faucet: 0.02 devnet SOL + 100 pUSDC to a burner wallet. Rate-limited per IP and capped per day. */
import {
  type Connection,
  type Keypair,
  LAMPORTS_PER_SOL,
  type PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { HttpError } from './bot.js';
import type { Treasury } from './treasury.js';

export interface FundLimits {
  sol: number;
  usdc: number;
  perIpPerDay: number;
  dailyCap: number;
  /** Keep at least this much SOL in the house wallet. */
  reserveSol: number;
}

export const DEFAULT_LIMITS: FundLimits = {
  sol: 0.02,
  usdc: 100,
  perIpPerDay: Number(process.env.DEMO_FUND_PER_IP ?? 10),
  dailyCap: Number(process.env.DEMO_FUND_DAILY_CAP ?? 150),
  reserveSol: Number(process.env.DEMO_FUND_RESERVE_SOL ?? 0.1),
};

const DAY = 24 * 60 * 60 * 1000;

export const REFILLING = 'The demo is refilling its tank. Try again in a few minutes.';

/** Where faucet payouts are remembered (SQLite in production, memory in tests). */
export interface FaucetLog {
  count(since: number, ip?: string): number;
  add(ip: string, at: number, owner?: string): void;
}

export class MemoryFaucetLog implements FaucetLog {
  private rows: { ip: string; at: number }[] = [];
  count(since: number, ip?: string) {
    return this.rows.filter((r) => r.at > since && (!ip || r.ip === ip)).length;
  }
  add(ip: string, at: number) {
    this.rows.push({ ip, at });
  }
}

/** Sliding 24h window per IP and overall, persisted via FaucetLog (survives restarts). */
export class RateLimiter {
  constructor(
    private readonly limits: Pick<FundLimits, 'perIpPerDay' | 'dailyCap'>,
    private readonly now: () => number = Date.now,
    private readonly store: FaucetLog = new MemoryFaucetLog(),
  ) {}

  /** Throws 429 if this IP or the whole faucet is over its limit. */
  check(ip: string): void {
    const since = this.now() - DAY;
    if (this.store.count(since) >= this.limits.dailyCap)
      throw new HttpError(429, 'demo faucet is out for today, connect a devnet wallet instead');
    if (this.store.count(since, ip) >= this.limits.perIpPerDay)
      throw new HttpError(429, 'too many demo wallets from this network today');
  }

  record(ip: string, owner?: string): void {
    this.store.add(ip, this.now(), owner);
  }
}

export class Funder {
  readonly limiter: RateLimiter;

  constructor(
    private readonly connection: Connection,
    private readonly house: Keypair,
    private readonly usdcMint: PublicKey,
    readonly limits: FundLimits = DEFAULT_LIMITS,
    store?: FaucetLog,
    private readonly treasury?: Treasury,
  ) {
    this.limiter = new RateLimiter(limits, Date.now, store);
  }

  async fund(owner: PublicKey, ip: string) {
    const ata = getAssociatedTokenAddressSync(this.usdcMint, owner);
    // Already funded (e.g. page reload): don't spend again.
    const existing = await this.connection.getTokenAccountBalance(ata).catch(() => null);
    if (existing && Number(existing.value.uiAmount ?? 0) >= this.limits.usdc / 2) {
      return { signature: null, alreadyFunded: true, sol: 0, usdc: 0 };
    }
    this.limiter.check(ip);
    // Treasury guard: never drain the house; tell the visitor kindly.
    const t = await this.treasury?.status(true);
    if (t && !t.ok) throw new HttpError(503, REFILLING);
    const balance = (await this.connection.getBalance(this.house.publicKey)) / LAMPORTS_PER_SOL;
    if (balance - this.limits.sol < this.limits.reserveSol) throw new HttpError(503, REFILLING);
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: this.house.publicKey,
        toPubkey: owner,
        lamports: Math.round(this.limits.sol * LAMPORTS_PER_SOL),
      }),
      createAssociatedTokenAccountIdempotentInstruction(
        this.house.publicKey,
        ata,
        owner,
        this.usdcMint,
      ),
      createMintToInstruction(
        this.usdcMint,
        ata,
        this.house.publicKey,
        BigInt(Math.round(this.limits.usdc * 1e6)),
      ),
    );
    const signature = await sendAndConfirmTransaction(this.connection, tx, [this.house], {
      commitment: 'confirmed',
    });
    this.limiter.record(ip, owner.toBase58());
    return { signature, alreadyFunded: false, sol: this.limits.sol, usdc: this.limits.usdc };
  }
}
