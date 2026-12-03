# Possession

Don't bet on the match. Own it. Your stake (e.g. $100) is split into a portfolio of LMSR micro-positions on live football moments (cards, corners, goals, shots on target), each priced live and sellable mid-match. Solana devnet hackathon build.

## Folder map

```
apps/web/              Next.js 15 PWA (App Router + Tailwind)
programs/possession/   Anchor program (init_match, ingest_event, create_market, buy, sell, resolve, create_squad, claim)
services/oracle/       signs and pushes match events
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
