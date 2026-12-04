# Deploying Possession

Two pieces: the **web app** on Vercel and the **house bot + oracle** as one container (Railway or Fly).

## 1. House bot + oracle (Railway)

```bash
railway login
railway init            # or link an existing project
railway volume add --mount-path /data
railway variables --set "RPC_URL=<OrbitFlare devnet URL>" \
  --set "RPC_FALLBACK_URL=https://api.devnet.solana.com" \
  --set "HOUSE_SECRET_KEY=<base58>" --set "ORACLE_SECRET_KEY=<base58>" \
  --set "QUOTER_SECRET_KEY=<base58>" --set "USDC_MINT=<mint>" \
  --set "PROGRAM_ID=6Ji6N6pzAPfRTRKTFhzFLZpjkz2f7JHwtDnJPTEz95zS" \
  --set "ALLOWED_ORIGINS=https://<your-app>.vercel.app"
railway up
railway domain          # gives https://<service>.up.railway.app
```

- Builds from `Dockerfile` (`railway.json` sets the `/health` check).
- One port: HTTP on `$PORT`, WebSocket on the same port at `/ws` (`wss://<host>/ws`).
- The volume at `/data` keeps `possession.db` (squads, faucet limits), `alts.json` and `demo-run.json` across restarts.
- Keys: print a base58 secret with
  `node -e "console.log(require('bs58').default.encode(Buffer.from(require('./.keys/house.json'))))"`.
  Never commit them.

Fly works the same way with `fly.toml` (`fly volumes create possession_data`, `fly secrets set ...`).

## 2. Web app (Vercel)

Import the repo, set **Root Directory** to `apps/web`, and add:

| Variable                    | Value                                    |
| --------------------------- | ---------------------------------------- |
| `NEXT_PUBLIC_HOUSE_BOT_URL` | `https://<service>.up.railway.app`       |
| `NEXT_PUBLIC_HOUSE_WS_URL`  | `wss://<service>.up.railway.app/ws`      |
| `NEXT_PUBLIC_RPC_URL`       | OrbitFlare devnet URL (or public devnet) |
| `NEXT_PUBLIC_SITE_URL`      | `https://<your-app>.vercel.app`          |
| `NEXT_PUBLIC_NGN_PER_USD`   | `1600`                                   |

Then put the Vercel URL in the bot's `ALLOWED_ORIGINS` (preview deploys: `https://*-<team>.vercel.app`).

## 3. Check

```bash
curl https://<service>.up.railway.app/health
```

`status: "green"` means RPC reachable, house SOL ≥ 0.3 and vault ≥ 5,000 pUSDC. Amber: run `pnpm top-up`
(pUSDC) or `pnpm top-up --sol 0.5` (moves SOL from your CLI wallet to the house key).
