# House bot + oracle (director spawns the oracle per run) as one service.
# Railway/Fly: mount a volume at /data; secrets come from env (see .env.example).
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/* && corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter "@possession/house-bot..." --filter "@possession/oracle..." --filter "@possession/scripts..." --filter "possession" \
  && pnpm --filter @possession/shared build
ENV NODE_ENV=production \
    DATA_DIR=/data \
    BIND_HOST=0.0.0.0 \
    HOUSE_WS_PORT=0 \
    DEMO_SPEED=25 \
    DEMO_PREKICKOFF_SEC=30
VOLUME ["/data"]
EXPOSE 8788
CMD ["sh", "-c", "cd services/house-bot && exec node_modules/.bin/tsx src/index.ts --match ${DEMO_MATCH:-liv-mun-2026-11-22} --demo"]
