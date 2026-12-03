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
data/replays/          match replay JSON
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
