# Possession

**Don't bet on the match. Own it.**

Possession turns a football match into a slip of live, tradable moments. You split your stake across up to five
moments ("United get a red card", "3+ goals", "Liverpool score next"), lock them in one Solana transaction, and
watch your slip's value move with every goal, card and minute. Sell any pick, or cash out your whole slip, anytime
during the match. Or ride it to full time and claim on-chain.

- **Live demo:** https://possessionmarkets.vercel.app (house service on Fly: https://possession-house.fly.dev/health; Vercel needs `NEXT_PUBLIC_HOUSE_BOT_URL`, `NEXT_PUBLIC_HOUSE_WS_URL` and `NEXT_PUBLIC_SITE_URL`, see [docs/deploy.md](docs/deploy.md))
- **Video:** [docs/demo/full-run-390x844.webm](docs/demo/full-run-390x844.webm) (full match on a phone viewport, 25× speed)
- **Pitch script:** [docs/demo/script.md](docs/demo/script.md)

## The 60-second version

Sports betting gives you one ticket and one outcome. If the first minute goes wrong you are a spectator for 89 more.
Possession prices each moment of the match as its own small market. Your slip is a portfolio of those markets:

1. **Pick.** Swipe right to back a moment, left to fade it. Your stake is split across your picks.
2. **Lock.** One transaction buys every leg at the quoted price (a signed quote, checked on-chain).
3. **Watch.** A signed oracle feed pushes each event on-chain. Prices re-anchor on every event and every minute,
   so your slip value moves live.
4. **Sell, cash out or claim.** Sell one pick at the live price, tap **Cash out slip** to sell every open pick in
   one transaction, or wait for full time and claim winnings from the vault.

## Kick off in 3 clicks

No wallet, no install, works on a phone.

1. Open the live URL and tap **Kick off**. A throwaway devnet wallet is created and funded (100 pUSDC + gas).
2. Tap **Build your slip**, swipe 2–5 moments, tap **Lock slip**.
3. Watch the match (90 minutes in about 3.6 at 25×), sell a pick or cash out the whole slip, then **Claim**.

Short on time? **Jump to 60'** on the Pitch starts the replay at minute 55. A visitor arriving mid-match joins the
running game and can still build a slip until 15'. Otherwise the Pitch shows "next match starts in Xs".

## Landing page

A cinematic arcade room in the Possession brand: purple, lime and black, set in Special Gothic Expanded One,
Special Gothic and Rubik Iso. You start inside a glowing CRT tunnel and scroll to pull back to a 3D cabinet. Then:
a giant PRESS START hero, a QR cabinet to join the shared match, a main menu of moments (arrow keys work), a pinned
carousel that steps through pick, lock, live, sell, claim and high scores (live from the match server), and a
slip customiser with floating chips. It respects reduced motion.

| Title                         | Cabinet                         | Press start                         | Join                         |
| ----------------------------- | ------------------------------- | ----------------------------------- | ---------------------------- |
| ![](docs/landing/1-title.png) | ![](docs/landing/2-cabinet.png) | ![](docs/landing/3-press-start.png) | ![](docs/landing/4-join.png) |

| Main menu                    | Carousel                         | Options                         |
| ---------------------------- | -------------------------------- | ------------------------------- |
| ![](docs/landing/5-menu.png) | ![](docs/landing/6-carousel.png) | ![](docs/landing/7-options.png) |

## Play with friends

Everyone shares one match. Each phone gets its own demo wallet, the Pitch shows who's playing and has an
**Invite a friend** button, and late joiners can build a slip until 30' (`DEMO_JOIN_CUTOFF`). Visitors can't
restart a running match; only a broken one, or an operator with `DEMO_ADMIN_TOKEN`.

Same Wi-Fi, no deploy needed:

```bash
pnpm demo:lan             # prints http://<your-laptop-ip>:3000 — open it on any phone on the network
pnpm check:multiplayer    # two players join, both lock slips, restart is blocked
```

The faucet allows 10 wallets per IP and 150 a day (a room often shares one IP); POSTs are capped at 300/min per IP.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone / browser (Vercel)"]
    App["Next.js PWA<br/>swipe builder · live pitch · share card"]
  end
  subgraph Service["House service (Fly, one container)"]
    Bot["House bot<br/>LMSR market maker · signed quotes<br/>tx builder · faucet · director"]
    Oracle["Oracle<br/>replays match · Ed25519-signs events"]
    DB[("SQLite volume<br/>slips · faucet limits · ALTs")]
  end
  subgraph Solana["Solana devnet"]
    Program["Possession program<br/>house vault · match state · markets · slips"]
  end
  RPC["OrbitFlare RPC<br/>(fallback: public devnet)"]

  App -- "HTTPS: quotes, unsigned v0 txs" --> Bot
  App -- "WSS /ws: prices, events" --> Bot
  App -- "signed tx" --> RPC
  Oracle -- "events (relayed)" --> Bot
  Oracle -- "ingest_event (signed)" --> RPC
  Bot -- "resolve, faucet" --> RPC
  RPC --> Program
  Bot --- DB
```

- **On-chain program** (Anchor, `programs/possession`): house vault, match state written only with a valid oracle
  signature, LMSR markets, slips holding up to five legs, sell, resolve and claim.
- **Oracle** (`services/oracle`): replays a real match, signs each event, submits it on-chain, sends a tick every
  match minute.
- **House bot** (`services/house-bot`): Poisson fair value + LMSR pricing, signs short-lived quotes the program
  verifies, builds unsigned v0 transactions (address lookup tables keep a 5-leg slip in one tx), resolves markets,
  serves the demo faucet and the director that starts fresh runs.
- **Web app** (`apps/web`): Next 15 PWA, lazy-loaded web3, burner wallet or Phantom, OG share card.

## Why Solana

- **Sub-second, sub-cent transactions.** Live markets need prices that settle in the same beat as the event.
  A full slip buy costs a fraction of a cent.
- **One transaction for a whole slip.** v0 transactions + address lookup tables fit five market legs, the quote
  check and the token transfer in a single signature.
- **Ed25519 verification on-chain.** The program checks the oracle's signature on every event and the house's
  signature on every quote, so the relayer and the app are untrusted.
- **Wallets people already have.** Phantom and the wallet adapter on mobile, or a burner for the demo.

## Trust model (honest version)

This is a hackathon build on devnet. What you are trusting today:

| Piece      | Today                                                                       | Risk                                                       |
| ---------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Match data | One oracle key signs events from a replay                                   | The oracle could sign a false event                        |
| Prices     | The house bot is the only market maker; it signs quotes with a short expiry | It can quote wide or refuse to quote                       |
| Payouts    | Vault funded by the house; the program enforces payout math                 | Vault can run dry (treasury guard pauses the faucet first) |
| Upgrades   | Program is upgradeable by the deploy key                                    | The key holder can change the rules                        |

What the program does guarantee: events need a valid oracle signature, quotes need a valid house signature and
must be fresh, market resolution follows the recorded events, and only the slip owner can sell or claim.

## Roadmap

- **Oracle:** several independent signers (m-of-n) and a dispute window before markets resolve.
- **Liquidity:** let LPs fund the vault and earn the spread, instead of one house.
- **Live data:** a licensed live feed instead of replays.
- **Naira:** cNGN as a settlement currency for Nigerian fans, priced in ₦ end to end.

## On-chain

- Program: [`6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS`](https://explorer.solana.com/address/6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS?cluster=devnet) (devnet)
- House: [`7oqBwGL9FHttDXs745NtJuUydBwYLH5jNBhWTXuiCdHr`](https://explorer.solana.com/address/7oqBwGL9FHttDXs745NtJuUydBwYLH5jNBhWTXuiCdHr?cluster=devnet)
- Vault: [`D9XU9i4BmeCq5pVsrN8JcYjzz8TR21jkjgMruUZsvT31`](https://explorer.solana.com/address/D9XU9i4BmeCq5pVsrN8JcYjzz8TR21jkjgMruUZsvT31?cluster=devnet)

Each oracle event in the app's ticker links to its transaction on Explorer.

## Tests

| Suite                                                             | Count | Command                          |
| ----------------------------------------------------------------- | ----- | -------------------------------- |
| Shared encoders (byte-for-byte vs Rust), RPC retry                | 13    | `pnpm test`                      |
| Oracle                                                            | 11    | `pnpm test`                      |
| House bot (LMSR, cash out, valuation, store, director, CORS)      | 38    | `pnpm test`                      |
| Web (commentary, badges)                                          | 6     | `pnpm test`                      |
| Program on localnet (rules, oracle run, markets, slips, cash out) | 53    | `pnpm test:program`              |
| Rust encoder fixtures                                             | 5     | `cargo test -p possession --lib` |

Plus `pnpm record:demo`, a Playwright run of a whole match on a 390×844 phone viewport.

## Run it locally

Needs Node 22+, pnpm and a devnet wallet with a little SOL.

```bash
pnpm install
cp .env.example .env      # RPC_URL, keys, mint (pnpm setup fills most of it)
pnpm setup                # keys, pUSDC mint, house vault (idempotent)
pnpm demo                 # house bot (demo mode) + web app on http://localhost:3000
```

Useful extras: `pnpm top-up` (refill the vault; `--sol 0.5` to move SOL to the house key), `pnpm record:demo`,
`curl localhost:8788/health`. Hosting: [docs/deploy.md](docs/deploy.md). Per-phase design notes:
[docs/dev-notes.md](docs/dev-notes.md).

## Credits

RPC by [OrbitFlare](https://orbitflare.com). Built on Solana, Anchor and Next.js.
