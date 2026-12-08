import Fastify, { type FastifyReply } from 'fastify';
import {
  type CashoutQuoteRequest,
  HttpError,
  type QuoteRequest,
  type SquadQuoteRequest,
} from './bot.js';
import type { Director } from './director.js';
import type { Funder } from './funder.js';
import type { MatchRuntime } from './runtime.js';
import type { Treasury } from './treasury.js';
import { parseOwner, type TxBuilder } from './txs.js';
import { Throttle } from './throttle.js';

export interface ApiDeps {
  /** The match run currently served (swapped by the director). */
  rt: () => MatchRuntime;
  txs?: TxBuilder;
  director?: Director;
  funder?: Funder;
  /** Public config for the app. */
  info?: () => Record<string, unknown>;
  treasury?: Treasury;
  /** Allowed browser origins (ALLOWED_ORIGINS, comma-separated; `*.vercel.app` style wildcards). Empty = any. */
  origins?: string[];
}

export function originAllowed(origin: string | undefined, allowed: string[]): boolean {
  if (!allowed.length) return true;
  if (!origin) return false;
  return allowed.some((a) => {
    if (a === '*' || a === origin) return true;
    if (!a.includes('*')) return false;
    const re = new RegExp(
      `^${a
        .split('*')
        .map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*')}$`,
    );
    return re.test(origin);
  });
}

export function buildApi(deps: ApiDeps) {
  const app = Fastify({ logger: false, trustProxy: true });
  const { rt } = deps;

  // The app runs on another origin (Vercel): allow only that origin when ALLOWED_ORIGINS is set.
  const origins = deps.origins ?? [];
  const throttle = new Throttle();
  app.addHook('onRequest', async (req, reply) => {
    if (req.method !== 'POST') return;
    if (!throttle.take(req.ip))
      return reply
        .code(429)
        .send({ error: 'Slow down a little — too many requests from your network' });
  });
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (originAllowed(origin, origins)) {
      reply.header('access-control-allow-origin', origins.length ? (origin ?? '') : '*');
      reply.header('vary', 'origin');
    } else if (origin && req.method !== 'GET') {
      return reply.code(403).send({ error: 'origin not allowed' });
    }
    reply.header('access-control-allow-headers', 'content-type');
    reply.header('access-control-allow-methods', 'GET,POST,OPTIONS');
    if (req.method === 'OPTIONS') return reply.code(204).send();
  });

  const guard = async <T>(reply: FastifyReply, fn: () => Promise<T>) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
      const raw = String(err instanceof Error ? err.message || err.name : err);
      const msg = raw.split('\n').find((l) => l.trim()) ?? 'internal error';
      console.error(`api error: ${raw.slice(0, 400)}`);
      // RPC trouble reads better as "slow network" than a stack line.
      if (/429|timed? ?out|aborted|fetch failed|ECONN|blockhash/i.test(raw))
        return reply.code(503).send({ error: 'Solana devnet is busy — try again in a moment' });
      return reply.code(500).send({ error: msg });
    }
  };
  const servesMatch = (match?: string) =>
    !match || match === rt().cfg.matchName || match === rt().cfg.matchId;

  const startedAt = Date.now();
  app.get('/health', async () => {
    const r = rt();
    const t0 = Date.now();
    const treasury = deps.treasury ? await deps.treasury.status().catch(() => null) : undefined;
    const rpcOk = treasury !== null;
    const d = deps.director?.state();
    const book = r.bot.book;
    const funds = treasury ? treasury.ok : true;
    return {
      status: rpcOk && funds ? 'green' : 'amber',
      ok: true,
      rpc: rpcOk ? 'ok' : 'unreachable',
      rpcLatencyMs:
        treasury && Date.now() - treasury.checkedAt < 1000 ? Date.now() - t0 : undefined,
      houseSol: treasury ? Number(treasury.houseSol.toFixed(4)) : undefined,
      vaultUsdc: treasury ? Number(treasury.vaultUsdc.toFixed(2)) : undefined,
      low: treasury?.low ?? [],
      run: {
        id: r.cfg.runId ?? null,
        phase: d?.phase ?? book.match?.status ?? 'unknown',
        minute: d?.minute ?? book.match?.minute ?? 0,
        seq: book.seq,
        markets: book.markets.size,
        squads: r.squads.leaderboard().length,
        nextRunAt: d?.nextRunAt ?? null,
      },
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    };
  });

  app.get('/config', async () => ({
    match: rt().cfg.matchId,
    run: rt().cfg.runId ?? null,
    home: rt().cfg.home,
    away: rt().cfg.away,
    matchState: rt().chain.matchState.toBase58(),
    programId: rt().chain.program.programId.toBase58(),
    ...deps.info?.(),
  }));

  app.get<{ Querystring: { match?: string; run?: string } }>('/markets', async (req, reply) => {
    if (!servesMatch(req.query.match)) {
      return reply.code(404).send({ error: `this bot serves ${rt().cfg.matchName}` });
    }
    return { match: rt().cfg.matchId, run: rt().cfg.runId ?? null, ...rt().bot.book.snapshot() };
  });

  app.post<{ Body: QuoteRequest }>('/quote', async (req, reply) =>
    guard(reply, () => rt().bot.quote(req.body ?? ({} as QuoteRequest))),
  );

  app.post<{ Body: SquadQuoteRequest }>('/squad-quote', async (req, reply) =>
    guard(reply, () => rt().bot.squadQuote(req.body ?? ({} as SquadQuoteRequest))),
  );

  /** Sell every open pick of a slip at once: one signed CashoutQuote + per-pick breakdown. */
  app.post<{ Body: CashoutQuoteRequest }>('/cashout-quote', async (req, reply) =>
    guard(reply, () => rt().bot.cashoutQuote(req.body ?? ({} as CashoutQuoteRequest))),
  );

  app.get<{ Params: { pubkey: string } }>('/squads/:pubkey', async (req, reply) => {
    const v = rt().squads.get(req.params.pubkey);
    if (!v) return reply.code(404).send({ error: 'unknown slip' });
    return v;
  });

  /** Squads of an owner in the current run (the app restores state after a reload). */
  app.get<{ Querystring: { owner?: string } }>('/squads', async (req, reply) =>
    guard(reply, async () => {
      const owner = parseOwner(req.query.owner).toBase58();
      return { squads: rt().squads.byOwner(owner) };
    }),
  );

  app.get<{ Querystring: { match?: string } }>('/leaderboard', async (req, reply) => {
    if (!servesMatch(req.query.match)) {
      return reply.code(404).send({ error: `this bot serves ${rt().cfg.matchName}` });
    }
    return {
      match: rt().cfg.matchId,
      run: rt().cfg.runId ?? null,
      squads: rt().squads.leaderboard(),
    };
  });

  // ---- unsigned transactions for the app (wallet signs + sends)
  if (deps.txs) {
    const txs = deps.txs;
    app.post<{ Body: Parameters<TxBuilder['buySquad']>[0] }>('/tx/buy-squad', async (req, reply) =>
      guard(reply, () => {
        if (deps.director && !deps.director.canJoin()) {
          const cut = deps.director.state().joinCutoff;
          throw new HttpError(
            409,
            `Slips lock at ${cut}' — you can still watch, sell picks, cash out and claim.`,
          );
        }
        return txs.buySquad(req.body ?? {});
      }),
    );
    app.post<{ Body: Parameters<TxBuilder['sellLeg']>[0] }>('/tx/sell-leg', async (req, reply) =>
      guard(reply, () => txs.sellLeg(req.body ?? {})),
    );
    app.post<{ Body: Parameters<TxBuilder['claimSquad']>[0] }>(
      '/tx/claim-squad',
      async (req, reply) => guard(reply, () => txs.claimSquad(req.body ?? {})),
    );
    app.post<{ Body: Parameters<TxBuilder['cashoutSquad']>[0] }>(
      '/tx/cashout-squad',
      async (req, reply) => guard(reply, () => txs.cashoutSquad(req.body ?? {})),
    );
  }

  // ---- demo mode
  if (deps.funder) {
    const funder = deps.funder;
    app.post<{ Body: { owner?: string } }>('/demo/fund', async (req, reply) =>
      guard(reply, () => funder.fund(parseOwner(req.body?.owner), req.ip)),
    );
  }
  if (deps.director) {
    const director = deps.director;
    const view = () => ({
      ...director.state(),
      now: Date.now(),
      run: rt().cfg.runId ?? null,
      matchState: rt().chain.matchState.toBase58(),
      squads: rt().squads.leaderboard().length,
    });
    app.get<{ Querystring: { client?: string } }>('/demo/match', async (req) => {
      director.touch(req.query.client ?? req.ip);
      return view();
    });
    app.post<{ Body: { force?: boolean; fromMinute?: number } }>(
      '/demo/match',
      async (req, reply) =>
        guard(reply, async () => {
          director.touch();
          const from = Number(req.body?.fromMinute ?? 0);
          // Many people share one match: a visitor may only replace it if it broke.
          // Operators can force a restart with the DEMO_ADMIN_TOKEN header.
          const admin =
            !!process.env.DEMO_ADMIN_TOKEN &&
            req.headers['x-admin-token'] === process.env.DEMO_ADMIN_TOKEN;
          const force = Boolean(req.body?.force) && (admin || director.state().phase === 'error');
          director.start(force, Number.isFinite(from) ? from : 0);
          return view();
        }),
    );
  }

  return app;
}
