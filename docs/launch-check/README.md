# Production launch check — 2026-12-08

`pnpm check:launch` against https://possessionmarkets.vercel.app at 390×844, backend https://possession-house.fly.dev.

| # | Step | Result | Screenshot |
|---|------|--------|-----------|
| 1 | Landing | pass | [01](01-landing.png) |
| 2 | Kick off → /pitch | pass | [02](02-kick-off-to-pitch.png) |
| 3 | Demo wallet funded ($100 pUSDC) | pass | [03](03-demo-wallet-funded.png) |
| 4 | Start a fresh match | pass (Kick off started it) | [04](04-start-a-fresh-match.png) |
| 5 | Lobby | pass | [05](05-lobby.png) |
| 6 | 5-pick slip | pass (5/5) | [06](06-5-pick-slip.png) |
| 7 | Lock | pass (one tx, 1,143 bytes) | [07](07-lock-slip.png) |
| 8 | Values move | pass ($49.00 → $50.09) | [08](08-values-move.png) |
| 9 | Sell one pick | works in app (Sold $9.61); script's text match failed, fixed since | [09](09-sell-one-pick.png) |
| 10 | Full time | pass | [10](10-full-time.png) |
| 11 | Claim | **blocked**: stuck on "Waiting for results…" | [11](11-claim.png) |
| 12 | Share card | pass | [12](12-share-card.png) |
| 13 | Leaderboard | pass | [13](13-leaderboard.png) |

`/health` was green before and after. No console errors.

## Still broken

The Fly app runs on a **trial plan, which stops the machine every 5 minutes**. The log says "Trial machine stopping. To run for longer than 5m0s, add a credit card". A full match (setup + 30 s pre-kickoff + 90' at 25×) takes about 5 minutes, so the machine gets killed mid-match or before the markets resolve. Claim never unlocks, and a visitor sees the clock freeze.

Fix: add a card at fly.io/trial. Nothing in the code needs to change. After a restart, an interrupted run now shows as `idle` with "Start a fresh match", not "Setup failed".
