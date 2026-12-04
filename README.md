# Possession

Don't bet on the match. Own it. Your stake (e.g. $100) is split into a portfolio of LMSR micro-positions on live football moments (cards, corners, goals, shots on target), each priced live and sellable mid-match. Solana devnet hackathon build.

## Folder map

```
apps/web/              Next.js 15 PWA (App Router + Tailwind)
programs/possession/   Anchor program: house/vault, match state (oracle), markets, quote-verified buy/sell, resolve, claim
services/oracle/       replays matches, signs events, submits them on-chain, broadcasts on ws://localhost:8787
services/house-bot/    Poisson fair value + LMSR market maker; signs quotes, resolves markets (HTTP 8788, WS 8789)
packages/shared/       shared TS types (MatchEvent, MarketSpec, Quote, SquadPosition)
packages/config/       shared ESLint + Prettier config
scripts/               devnet setup + smoke test (tsx), committed IDL in scripts/idl/
data/replays/          match replay JSON (validated by loadReplay)
```

## Setup

Needs Node 22+, pnpm, Rust, Solana CLI and Anchor 0.32.

```bash
pnpm install
cp .env.example .env
pnpm build          # shared, services, web
anchor build        # on-chain program
pnpm dev            # web app on http://localhost:3000
pnpm oracle         # oracle service
pnpm housebot       # house-bot service
pnpm lint
```

## Devnet setup (phase 0, part 2)

```bash
pnpm setup          # setup:devnet -> setup:usdc -> setup:house (all idempotent)
pnpm check:env      # program, house config, vault + test-user balances, LIV-MUN replay
```

- `setup:devnet` creates/reuses `.keys/{oracle,house,test-user}.json` (gitignored), writes their pubkeys to `.env`
  and funds them. The devnet RPC faucet is closed, so set `FUNDER_KEYPAIR` in `.env` to top up from your own
  devnet wallet, or use https://faucet.solana.com.
- `setup:usdc` creates the pUSDC mint (6 decimals, authority = house), mints 100,000 to house and 1,000 to test-user.
- `setup:house` calls `initialize_house(oracle)` and `fund_vault(50,000 pUSDC)`.

### Building and deploying the program

Devnet only accepts **sBPFv3** programs (SIMD-0500). `anchor build` (0.32) produces v0, so use:

```bash
pnpm program:build                                  # cargo build-sbf --arch v3 + IDL, copies IDL to scripts/idl
SOLANA_BIN=/path/to/agave-4.x/bin/solana pnpm program:deploy
```

Deploying v3 needs Solana CLI 4.x (3.x can't parse v3 ELFs).

## Oracle (phase 1)

Signed match events flow from a replay into on-chain `MatchState`:

```bash
pnpm oracle --match liv-mun-2026-11-22 --speed 20   # 90 minutes in 4.5
pnpm check:match --match liv-mun-2026-11-22         # status, minute, last_seq, counts
```

- Kickoff (`set_status Live`) at 0', each event at its minute, `set_status FullTime` at 90'.
- Each event is Borsh-encoded (`{match_id, seq, minute, type, team}`, 39 bytes), signed with `.keys/oracle.json`
  and submitted as `[Ed25519 verify, ingest_event]`. The program checks the signer and message via the
  instructions sysvar, then enforces `seq == last_seq + 1`, non-decreasing minutes and `Live` status.
- Failed submissions retry with backoff and never skip a seq; restarting resumes from on-chain `last_seq`.
- Confirmed events are broadcast on `ws://localhost:8787` as `{type, event, signature, txSig, counts}`.
- Flags: `--from-minute N` (catch up instantly to N'), `--run <id>` (fresh MatchState to replay the same match),
  `--no-init` (don't create the MatchState with the house key).
- `EventSource` is the plug-in point: `ReplaySource` today, `LiveApiSource` for real feeds later.

## Tests

```bash
pnpm test           # unit tests: shared encoders (byte-for-byte vs Rust), oracle, house bot (LMSR, squad valuation, store)
cargo test -p possession --lib   # Rust encoder fixture
pnpm test:program   # localnet (Agave 4.x validator): program rules, oracle run, markets, squads
```

`test:program` starts `.tools/solana-release/bin/solana-test-validator` with the program as upgradeable
(test upgrade authority in `.tools/test/`), runs `scripts/tests/*.test.ts`, then stops it.

## Access control

| Instruction        | Who can call it                                             |
| ------------------ | ----------------------------------------------------------- |
| `initialize_house` | program upgrade authority only (checked via ProgramData)    |
| `init_match`       | `HouseConfig.authority` (house key)                         |
| `set_status`       | the match oracle (tx signer), Scheduled→Live→FullTime only  |
| `ingest_event`     | any relayer, but only with a valid Ed25519 oracle signature |

## Markets (phase 2): hybrid LMSR

Pricing runs off-chain; settlement runs on-chain.

1. The **house bot** computes a Poisson fair value for each market,
   `P(final count >= threshold | current count, minutes left)`, using per-90 rates from
   `services/house-bot/config/rates.json`. It runs an LMSR (b = 200 pUSDC by default) that
   re-anchors to fair value after every oracle event and moves on every on-chain `Filled` event.
   Prices are clamped to [0.01, 0.99], with a 2% spread.
2. `POST /quote` returns a **signed quote**: a Borsh `Quote` of 102 bytes, signed by `.keys/quoter.json`.
   It expires after 15 s and is bound to the current `MatchState.last_seq`.
3. `buy` / `sell` check the following, then move pUSDC between the user and the vault and record the shares:
   - the transaction includes an Ed25519 instruction signed by `HouseConfig.quote_signer` over exactly those bytes
   - the quote's owner is the transaction signer
   - the quote has not expired
   - the quote's `last_seq` is still current (any new match event invalidates outstanding quotes)
   - the market is Open and the match is Live
   - the nonce is the position's last nonce + 1
   - the market's `max_liability` cap is not exceeded
4. `resolve_market` is permissionless:
   - YES as soon as the count reaches the threshold
   - NO only at full time

   The house bot resolves markets as a keeper right after each event, so `resolved_minute` is the
   minute the market was decided.

5. `claim` pays 1 pUSDC per winning share and zeroes the position.

```bash
pnpm housebot --match liv-mun-2026-11-22 [--run <id>]       # GET /markets, POST /quote, ws://localhost:8789
pnpm markets:create --match liv-mun-2026-11-22 [--run <id>]
pnpm trade --market 1 --side yes --buy --usdc 20 [--run <id>]
pnpm resolve:all --match liv-mun-2026-11-22 [--run <id>]
pnpm claim:all --match liv-mun-2026-11-22 [--run <id>]
pnpm e2e:devnet          # fresh run id: markets -> bot -> oracle 20x -> trades -> resolve -> claim -> summary
```

### HouseConfig migration (v1 -> v2)

The decision was to **realloc in place**, not create a v2 PDA:

- `quote_signer` is appended to the end of `HouseConfig`, so v1 bytes are a prefix of v2 and every
  existing field keeps its offset.
- `migrate_house_config(quote_signer)` takes the ["house"] PDA as an unchecked account. Before
  resizing it, it checks the owner, seeds, discriminator, the v1 length (106 bytes) and that the
  signer is the stored house authority. It then tops up rent from the authority, resizes the account
  to 138 bytes and writes the key.
- The PDA address does not change, so the vault, matches and scripts need no changes.
- Re-running fails with `AlreadyMigrated`.
- `pnpm setup:migrate` is idempotent: it migrates a v1 account, or calls `set_quote_signer` if the
  key differs.

