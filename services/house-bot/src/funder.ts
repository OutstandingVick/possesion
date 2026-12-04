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
  perIpPerDay: Number(process.env.DEMO_FUND_PER_IP ?? 3),
  dailyCap: Number(process.env.DEMO_FUND_DAILY_CAP ?? 15),
  reserveSol: Number(process.env.DEMO_FUND_RESERVE_SOL ?? 0.1),
};

const DAY = 24 * 60 * 60 * 1000;

/** Sliding 24h window counters (in memory; resets on restart). */
export class RateLimiter {
  private readonly byIp = new Map<string, number[]>();
  private all: number[] = [];

  constructor(
    private readonly limits: Pick<FundLimits, 'perIpPerDay' | 'dailyCap'>,
    private readonly now: () => number = Date.now,
  ) {}

  private prune(list: number[]): number[] {
    const cutoff = this.now() - DAY;
    return list.filter((t) => t > cutoff);
  }

  /** Throws 429 if this IP or the whole faucet is over its limit. */
  check(ip: string): void {
    this.all = this.prune(this.all);
    const mine = this.prune(this.byIp.get(ip) ?? []);
    this.byIp.set(ip, mine);
    if (this.all.length >= this.limits.dailyCap)
      throw new HttpError(429, 'demo faucet is out for today, connect a devnet wallet instead');
    if (mine.length >= this.limits.perIpPerDay)
      throw new HttpError(429, 'too many demo wallets from this network today');
  }

  record(ip: string): void {
    const t = this.now();
    this.all.push(t);
    this.byIp.set(ip, [...(this.byIp.get(ip) ?? []), t]);
  }
}

export class Funder {
  readonly limiter: RateLimiter;

  constructor(
    private readonly connection: Connection,
    private readonly house: Keypair,
    private readonly usdcMint: PublicKey,
    readonly limits: FundLimits = DEFAULT_LIMITS,
  ) {
    this.limiter = new RateLimiter(limits);
  }

  async fund(owner: PublicKey, ip: string) {
    const ata = getAssociatedTokenAddressSync(this.usdcMint, owner);
    // Already funded (e.g. page reload): don't spend again.
    const existing = await this.connection.getTokenAccountBalance(ata).catch(() => null);
    if (existing && Number(existing.value.uiAmount ?? 0) >= this.limits.usdc / 2) {
      return { signature: null, alreadyFunded: true, sol: 0, usdc: 0 };
    }
    this.limiter.check(ip);
    const balance = (await this.connection.getBalance(this.house.publicKey)) / LAMPORTS_PER_SOL;
    if (balance - this.limits.sol < this.limits.reserveSol) {
      throw new HttpError(503, 'house wallet is low on devnet SOL');
    }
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
    this.limiter.record(ip);
    return { signature, alreadyFunded: false, sol: this.limits.sol, usdc: this.limits.usdc };
  }
}
