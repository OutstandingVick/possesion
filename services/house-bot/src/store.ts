/** Squad persistence (SQLite, data/possession.db by default). */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import type { SquadState } from './valuation.js';

export class SquadStore {
  private readonly db: Database.Database;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS squads (
        pubkey       TEXT PRIMARY KEY,
        owner        TEXT NOT NULL,
        match_state  TEXT NOT NULL,
        squad_id     INTEGER NOT NULL,
        total_stake  REAL NOT NULL,
        status       TEXT NOT NULL,
        payout       REAL,
        legs         TEXT NOT NULL,
        created_at   INTEGER NOT NULL,
        updated_at   INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS squads_match ON squads(match_state);
      CREATE TABLE IF NOT EXISTS faucet (
        ip     TEXT NOT NULL,
        owner  TEXT,
        at     INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS faucet_at ON faucet(at);
    `);
  }

  /** Faucet payouts, for rate limits that survive restarts. */
  readonly faucet = {
    count: (since: number, ip?: string): number =>
      (
        (ip
          ? this.db.prepare('SELECT COUNT(*) n FROM faucet WHERE at > ? AND ip = ?').get(since, ip)
          : this.db.prepare('SELECT COUNT(*) n FROM faucet WHERE at > ?').get(since)) as {
          n: number;
        }
      ).n,
    add: (ip: string, at: number, owner?: string): void => {
      this.db
        .prepare('INSERT INTO faucet (ip, owner, at) VALUES (?, ?, ?)')
        .run(ip, owner ?? null, at);
    },
  };

  upsert(s: SquadState): void {
    this.db
      .prepare(
        `INSERT INTO squads (pubkey, owner, match_state, squad_id, total_stake, status, payout, legs, created_at, updated_at)
         VALUES (@pubkey, @owner, @matchState, @squadId, @totalStake, @status, @payout, @legs, @createdAt, @now)
         ON CONFLICT(pubkey) DO UPDATE SET
           status = excluded.status, payout = excluded.payout, legs = excluded.legs, updated_at = excluded.updated_at`,
      )
      .run({ ...s, payout: s.payout ?? null, legs: JSON.stringify(s.legs), now: Date.now() });
  }

  get(pubkey: string): SquadState | undefined {
    const row = this.db.prepare('SELECT * FROM squads WHERE pubkey = ?').get(pubkey);
    return row ? fromRow(row as Row) : undefined;
  }

  byMatch(matchState: string): SquadState[] {
    return (
      this.db.prepare('SELECT * FROM squads WHERE match_state = ?').all(matchState) as Row[]
    ).map(fromRow);
  }

  close(): void {
    this.db.close();
  }
}

interface Row {
  pubkey: string;
  owner: string;
  match_state: string;
  squad_id: number;
  total_stake: number;
  status: 'active' | 'settled';
  payout: number | null;
  legs: string;
  created_at: number;
}

const fromRow = (r: Row): SquadState => ({
  pubkey: r.pubkey,
  owner: r.owner,
  matchState: r.match_state,
  squadId: r.squad_id,
  totalStake: r.total_stake,
  status: r.status,
  payout: r.payout ?? undefined,
  legs: JSON.parse(r.legs),
  createdAt: r.created_at,
});
