# Production launch check — 2026-12-08

`pnpm check:launch` against https://possessionmarkets.vercel.app at 390×844, backend https://possession-house.fly.dev.

| # | Step | Result | Screenshot |
|---|------|--------|-----------|
| 1 | Landing | pass | [01](01-landing.png) |
| 2 | Kick off → /pitch | pass | [02](02-kick-off-to-pitch.png) |
| 3 | Demo wallet funded ($100 pUSDC) | funded (header shows $100.00); script looked for a line hidden at full time, fixed since | [03](03-demo-wallet-funded.png) |
| 4 | Start a fresh match | pass | [04](04-start-a-fresh-match.png) |
| 5 | Lobby | pass | [05](05-lobby.png) |
| 6 | 5-pick slip | pass (5/5) | [06](06-5-pick-slip.png) |
| 7 | Lock | pass | [07](07-lock-slip.png) |
| 8 | Values move | pass ($49.00 → $48.15) | [08](08-values-move.png) |
| 9 | Sell one pick | pass (Sold $8.40) | [09](09-sell-one-pick.png) |
| 10 | Full time | pass | [10](10-full-time.png) |
| 11 | Claim | pass | [11](11-claim.png) |
| 12 | Share card | pass | [12](12-share-card.png) |
| 13 | Leaderboard | pass | [13](13-leaderboard.png) |

`/health` was green before and after. No console errors. The machine stayed up for the whole ~6 min run.

## Fixed since the first run

The Fly app was on a trial plan that stopped the machine every 5 minutes, which killed matches before settlement. A card was added on 2026-12-08, and the rerun completed claim.
