# Possession — developer notes (phases 0–4)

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
pnpm test           # unit tests: shared encoders (byte-for-byte vs Rust), oracle, house bot (LMSR, slip valuation, store)
cargo test -p possession --lib   # Rust encoder fixture
pnpm test:program   # localnet (Agave 4.x validator): program rules, oracle run, markets, slips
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

## Slips (phase 3)

A slip is one stake split into up to 5 micro-positions on one match. All legs are bought in one
transaction, valued live, can be sold one at a time mid-match, and are claimed together.

**Fitting 5 legs in one transaction (1232 bytes).** Five Ed25519 instructions plus five `buy`
instructions would not fit, so:

- The house bot signs **one `SquadQuote`**: `{owner, match_state, squad_id, legs[1..5]{market, side,
shares, usdc_amount}, total_usdc, match_last_seq, expires_at, nonce}`, Borsh-encoded as
  100 + 49 × legs bytes. `encodeSquadQuote` in `packages/shared` is tested byte for byte against the Rust fixture.
- The transaction is **v0 with an Address Lookup Table** holding the static accounts: the program, house
  config, vault, mint, token program, system program, instructions sysvar, the Ed25519 program, the match
  and its market PDAs. `pnpm alt:create --match <id> [--run <id>]` creates or extends the table and
  records its address in `data/alts.json`.
- A 5-leg `buy_squad` serializes to 1143 bytes.

**On-chain.** A `Squad` PDA `["squad", match_state, owner, squad_id u32 LE]` holds the legs. Slip shares
live in the slip, not in `Position` PDAs.

- `buy_squad(squad_quote)` checks:
  - the Ed25519 signature is from `quote_signer`, over exactly the quote's bytes
  - the quote's owner is the signer and its match is this match
  - the quote has not expired and its `last_seq` is current
  - the match is Live and every leg's market is Open and belongs to this match
  - there are 1–5 legs, no market+side appears twice, and `total_usdc` equals the sum of the legs

  It then makes **one** pUSDC transfer, adds each leg's shares to its market and enforces each market's
  `max_liability`. Markets are passed as `remaining_accounts` in leg order. Each leg also emits `Filled`,
  so the bot's LMSR follows slip fills like any other fill. A replayed quote fails because the slip
  PDA already exists.

- `sell_leg(quote, leg_index)` reuses the single-market sell `Quote`. Its side and shares must equal the
  whole leg. It pays from the vault and marks the leg sold, so a leg can't be sold twice.
- `claim_squad()` needs every leg's market (`remaining_accounts`). It fails until every unsold leg's
  market is resolved, then pays 1 pUSDC per winning share and sets the slip to `Settled`.
- Events: `SquadCreated`, `LegSold`, `SquadSettled {total_payout, total_stake}`.

**House bot.**

- `POST /squad-quote {owner, squad_id, legs:[{market, side, usdc}]}` prices each leg on a copy of the
  LMSR, applying earlier legs' impact first, and returns one signed `SquadQuote` plus the Ed25519 instruction data.
- Slips are followed from program logs and stored in SQLite (`data/possession.db`, `--db` to override).
  On startup the bot reloads them from chain.
- After every event and fill the bot streams each slip on `ws://localhost:8789/?channel=squad:<pubkey>`
  (or send `{"subscribe":"squad:<pubkey>"}`). Each message carries:
  - `{markValue, cashOutValue, pnlPct, legs:[{market, side, shares, price, value}]}`
  - `markValue` = Σ unsold shares × mid (1/0 once resolved) + Σ sold_usdc
  - `cashOutValue` = what sell quotes for every open leg would pay now, plus resolved payouts and sales
  - `cashOutNow` = what "Cash out slip" pays now: open legs only, priced exactly like `/cashout-quote`
- `POST /cashout-quote {owner, squad}` prices every unsold leg whose market is open as one full sell,
  applying each leg's sell impact to a copy of the LMSR before the next, and returns one signed
  `CashoutQuote`, the Ed25519 instruction data and a per-leg breakdown. `POST /tx/cashout-squad` returns the
  unsigned v0 transaction (same pattern as `/tx/sell-leg`).
- `GET /squads/:pubkey` returns one slip's valuation. `GET /leaderboard?match=…` ranks slips by P&L%;
  settled slips use their final payout.

```bash
pnpm alt:create --match liv-mun-2026-11-22 --run <id>
pnpm squad buy   --match liv-mun-2026-11-22 --run <id> --legs "1:yes:20,3:yes:20,4:no:20,5:yes:20,7:no:20"
pnpm squad sell  --squad <pubkey> --leg 2      # legs are numbered from 1
pnpm squad watch --squad <pubkey>              # live terminal view
pnpm squad claim --squad <pubkey>
pnpm e2e:squads   # fresh run: markets -> ALT -> bot -> oracle 20x -> 2 slips -> sell leg -> resolve -> claim
```

`e2e:squads` uses a second wallet, `.keys/test-user-2.json`, for the leaderboard. Because the devnet
faucet is closed, the wallet gets 0.03 SOL from the house key and 200 pUSDC minted by the house.

## Mobile app (phase 4)

"Don't bet on the match. Own it." `apps/web` is a mobile-first Next.js app (390px base, dark pitch
theme, installable PWA) that runs the full slip flow on devnet, with no wallet setup needed.

```bash
pnpm demo          # house bot in demo mode (faucet + director) + the web app on http://localhost:3000
pnpm demo --prod   # same, serving a `pnpm --filter @possession/web build`
```

**Flow.** Landing → _Kick off_ → lobby (fixture, kick-off countdown, ₦ stake picker) → swipe to
build a slip → _Lock slip_ (one v0 tx) → live pitch → sell a leg → full time → claim → share card.
Screens: `/`, `/lobby`, `/build`, `/live`, `/result`, `/share`, `/leaderboard`.

**Demo mode** (house bot `--demo`, enabled by `pnpm demo`):

- `POST /demo/fund {owner}`: the app creates a burner `Keypair` in localStorage, and the house sends it
  0.02 devnet SOL and mints 100 pUSDC in one tx. Limits are 3 wallets per IP per 24h and 15 per day, and
  the house keeps a 0.1 SOL reserve (`DEMO_FUND_*`). A wallet that's already funded is not paid again.
- `POST /demo/match` (director): if no match is being set up or played, it starts a fresh run of the
  LIV-MUN replay. It runs `init_match` + markets, then the ALT, switches the bot to the new run, then
  starts the oracle at `DEMO_SPEED` (10×) with a `DEMO_PREKICKOFF_SEC` (60s) window. `GET /demo/match`
  returns the phase (`preparing → lobby → live → fullTime`), `kickoffAt` for the countdown, and the events so far.
- Real wallets: Phantom, Solflare and Backpack via Wallet Standard, plus the Mobile Wallet Adapter for
  Seeker. The wallet-adapter bundle only loads when you tap _Connect wallet_.

**Transactions.** The app never builds program instructions itself. The house bot returns unsigned v0
transactions with the owner as fee payer, the Ed25519 quote check included, and the match ALT applied:

- `POST /tx/buy-squad {owner, legs}`, `POST /tx/sell-leg {owner, squad, leg}`, `POST /tx/claim-squad {owner, squad}`

The wallet (or burner) signs and sends to devnet. Toasts show the tx status with Solana Explorer links,
and stale quotes are re-quoted automatically.

**Realtime.** One zustand store (`apps/web/store/game.ts`) is fed by one socket, the house bot on
`ws :8789`. That socket carries prices, the `squad:<pubkey>` channel, and the oracle's events and ticks,
which the bot relays from `ws :8787`. It reconnects with backoff.

- The oracle broadcasts `{type:"tick", minute}` every match minute (no tx). The bot re-anchors fair
  prices on every tick (time decay), so slip values drift between events and jump on them.
- Slip timeline rows are frozen at the value seen when each event landed.
- Badges are computed in the app: Hat-trick (3+ winning legs), Clean Sheet (no losing legs), Super Sub
  (profitable mid-match sell), Giant Killer (won a leg priced under 25%), Walked Away (cashed out the whole slip in profit).
- The share card is `/api/og` (`next/og`, 1200×630) with a _Share to X_ intent.

**Config.** House bot / oracle: `.env` (`DEMO_*`, `BIND_HOST=0.0.0.0` to reach it from a phone on
your LAN). Web: `NEXT_PUBLIC_HOUSE_BOT_URL`, `NEXT_PUBLIC_HOUSE_WS_URL`, `NEXT_PUBLIC_RPC_URL`,
`NEXT_PUBLIC_NGN_PER_USD` (demo rate ₦1,600 = $1), `NEXT_PUBLIC_SITE_URL`.

Screenshots of a full devnet run are in [`docs/phase4/`](docs/phase4/).

## Whole-slip cash out

"Cash out slip" sells every open pick of a slip in one transaction.

- The house bot signs one `CashoutQuote`: `{owner, squad, legs[1..5]{leg_index, market, shares, usdc_amount},
  total_usdc, match_last_seq, expires_at, nonce}`. Its Borsh encoding (96 + 49 × legs bytes) is the signed
  message. `encodeCashoutQuote` in `packages/shared` is tested byte for byte against the Rust fixture.
- `cashout_squad(quote)` checks the Ed25519 instruction before it, owner = signer, quote squad = the slip,
  not expired, `match_last_seq` = the match's `last_seq`, match Live, and for each leg: in the slip, not sold,
  market Open, shares = the leg's full shares, no leg listed twice, total = Σ legs. It pays `total_usdc` from the
  vault in one transfer, updates each market's outstanding shares, marks the legs sold, and emits one `Filled`
  per leg plus `SquadCashedOut {squad, owner, legs_sold, total_usdc}`.
- Markets go in `remaining_accounts` in quote order; the match ALT keeps a 5-leg cash out at 1133 bytes.
- Resolved legs are never in a quote: winners still pay through `claim_squad` at full time, losers are worth 0.
  A quote with no legs fails with `NothingToCashOut`. Replaying a quote fails with `LegAlreadySold`.
- In the app, the live screen's lime "Cash out slip · $X" button shows `cashOutNow`. The confirm sheet lists each
  pick, its shares and value. If a match event lands (or the quote expires) before signing, the app re-prices and
  asks again. Cashing out the whole slip in profit earns the Walked Away badge.
