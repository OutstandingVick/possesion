/**
 * Unsigned transactions for the app: the bot prices + signs the quote, builds the
 * instruction(s) with the owner as fee payer, and returns a v0 tx for the wallet to sign.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  type AddressLookupTableAccount,
  PublicKey,
  type VersionedTransaction,
} from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { fromUnits, type Side } from '@possession/shared';
import {
  buildV0Tx,
  buySquadIx,
  cashoutSquadIx,
  claimSquadIx,
  quoteArg,
  quoteVerifyIx,
  sellLegIx,
  squadPda,
  squadVerifyIx,
} from '@possession/shared/client';
import { HttpError } from './bot.js';
import { DATA_DIR } from './config.js';
import type { MatchRuntime } from './runtime.js';

const ALTS_PATH = resolve(DATA_DIR, 'alts.json');

export function parseOwner(raw: unknown): PublicKey {
  try {
    return new PublicKey(String(raw));
  } catch {
    throw new HttpError(400, 'invalid owner');
  }
}

export class TxBuilder {
  private altCache = new Map<string, AddressLookupTableAccount>();

  constructor(
    private readonly rt: () => MatchRuntime,
    private readonly usdcMint: PublicKey,
  ) {}

  private accounts(owner: PublicKey) {
    return {
      owner,
      usdcMint: this.usdcMint,
      ownerTokenAccount: getAssociatedTokenAddressSync(this.usdcMint, owner),
      tokenProgram: TOKEN_PROGRAM_ID,
    };
  }

  /** The match's lookup table (data/alts.json, written by create-alt). */
  private async alt(): Promise<AddressLookupTableAccount[]> {
    const label = this.rt().label;
    const cached = this.altCache.get(label);
    if (cached) return [cached];
    const file = existsSync(ALTS_PATH)
      ? (JSON.parse(readFileSync(ALTS_PATH, 'utf8')) as Record<string, { address: string }>)
      : {};
    const entry = file[label];
    if (!entry) return [];
    const table = (
      await this.rt().chain.connection.getAddressLookupTable(new PublicKey(entry.address))
    ).value;
    if (!table) return [];
    this.altCache.set(label, table);
    return [table];
  }

  private async finish(owner: PublicKey, ixs: Parameters<typeof buildV0Tx>[2]) {
    const conn = this.rt().chain.connection;
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
    const tx: VersionedTransaction = buildV0Tx(owner, blockhash, ixs, await this.alt());
    const bytes = tx.serialize();
    return {
      tx: Buffer.from(bytes).toString('base64'),
      txBytes: bytes.length,
      blockhash,
      lastValidBlockHeight,
    };
  }

  /** Lowest squad id this owner has not used in the current match. */
  async nextSquadId(owner: PublicKey): Promise<number> {
    const { chain } = this.rt();
    for (let start = 1; ; start += 50) {
      const ids = Array.from({ length: 50 }, (_, i) => start + i);
      const infos = await chain.connection.getMultipleAccountsInfo(
        ids.map((id) => squadPda(chain.program.programId, chain.matchState, owner, id)),
      );
      const free = infos.findIndex((i) => i === null);
      if (free >= 0) return ids[free]!;
    }
  }

  async buySquad(body: {
    owner?: string;
    legs?: { market: string | number; side: Side; usdc: number }[];
  }) {
    const owner = parseOwner(body.owner);
    const { bot, chain } = this.rt();
    const squadId = await this.nextSquadId(owner);
    const { fields, signed, priced, squad } = await bot.signSquad({
      owner: owner.toBase58(),
      squad_id: squadId,
      legs: body.legs ?? [],
    });
    const ix = await buySquadIx(chain.program, fields, this.accounts(owner));
    return {
      ...(await this.finish(owner, [squadVerifyIx(signed), ix])),
      squad: squad.toBase58(),
      squadId,
      totalUsdc: fromUnits(fields.totalUsdc),
      legs: priced.map((l) => ({
        market: l.market,
        marketId: l.marketId,
        side: l.side,
        shares: fromUnits(BigInt(l.shares)),
        usdc: fromUnits(BigInt(l.usdcAmount)),
        avg: l.avg,
      })),
    };
  }

  async sellLeg(body: { owner?: string; squad?: string; leg?: number }) {
    const owner = parseOwner(body.owner);
    const { bot, chain } = this.rt();
    const squad = parseOwner(body.squad);
    const s = await chain.program.account.squad.fetchNullable(squad);
    if (!s) throw new HttpError(404, 'unknown slip');
    if (!s.owner.equals(owner)) throw new HttpError(403, 'not your slip');
    const legIndex = Number(body.leg);
    const leg = s.legs[legIndex];
    if (!leg) throw new HttpError(400, `no leg ${legIndex}`);
    if (leg.sold) throw new HttpError(409, 'leg already sold');
    const { fields, signed } = await bot.signTrade({
      market: leg.market.toBase58(),
      owner: owner.toBase58(),
      side: leg.side === 0 ? 'yes' : 'no',
      action: 'sell',
      shares: fromUnits(BigInt(leg.shares.toString())),
    });
    const ix = await sellLegIx(chain.program, quoteArg(fields), {
      ...this.accounts(owner),
      squad,
      matchState: s.matchState,
      market: leg.market,
      legIndex,
    });
    return {
      ...(await this.finish(owner, [quoteVerifyIx(signed), ix])),
      leg: legIndex,
      shares: fromUnits(fields.shares),
      usdc: fromUnits(fields.usdcAmount),
    };
  }

  async claimSquad(body: { owner?: string; squad?: string }) {
    const owner = parseOwner(body.owner);
    const { chain, bot } = this.rt();
    const squad = parseOwner(body.squad);
    const s = await chain.program.account.squad.fetchNullable(squad);
    if (!s) throw new HttpError(404, 'unknown slip');
    if (!s.owner.equals(owner)) throw new HttpError(403, 'not your slip');
    const open = s.legs.filter(
      (l) => !l.sold && bot.book.markets.get(l.market.toBase58())?.status === 'open',
    );
    if (open.length) throw new HttpError(409, `${open.length} leg(s) not resolved yet`);
    const ix = await claimSquadIx(chain.program, {
      ...this.accounts(owner),
      squad,
      markets: s.legs.map((l) => l.market),
    });
    return await this.finish(owner, [ix]);
  }

  /** Cash out every open pick of a slip: one signed CashoutQuote, one v0 tx. */
  async cashoutSquad(body: { owner?: string; squad?: string }) {
    const owner = parseOwner(body.owner);
    const squad = parseOwner(body.squad);
    const { bot, chain } = this.rt();
    const { fields, signed, breakdown, matchState } = await bot.signCashout({
      owner: owner.toBase58(),
      squad: squad.toBase58(),
    });
    const ix = await cashoutSquadIx(chain.program, fields, {
      ...this.accounts(owner),
      matchState,
    });
    return {
      ...(await this.finish(owner, [squadVerifyIx(signed), ix])),
      squad: squad.toBase58(),
      totalUsdc: fromUnits(fields.totalUsdc),
      matchLastSeq: fields.matchLastSeq,
      expiresAt: Number(fields.expiresAt),
      legs: breakdown,
    };
  }
}
