# Possession

Don't bet on the match. Own it. Your stake (e.g. $100) is split into a portfolio of LMSR micro-positions on live football moments (cards, corners, goals, shots on target), each priced live and sellable mid-match. Solana devnet hackathon build.

## Folder map

```
apps/web/              Next.js 15 PWA (App Router + Tailwind)
programs/possession/   Anchor program: initialize_house, fund_vault, init_match, ingest_event, set_status (+ market stubs)
services/oracle/       replays matches, signs events, submits them on-chain, broadcasts on ws://localhost:8787
services/house-bot/    fair-value model + LMSR quotes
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
pnpm test           # unit tests: shared encoder (byte-for-byte vs Rust), oracle timeline + CLI
cargo test -p possession --lib   # Rust encoder fixture
pnpm test:program   # localnet (Agave 4.x validator): program rules + end-to-end LIV-MUN oracle run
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
