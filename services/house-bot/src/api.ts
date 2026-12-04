import Fastify from 'fastify';
import { HttpError, type HouseBot, type QuoteRequest, type SquadQuoteRequest } from './bot.js';
import type { SquadTracker } from './squads.js';

export function buildApi(bot: HouseBot, squads?: SquadTracker) {
  const app = Fastify({ logger: false });
  const guard = async <T>(
    reply: { code(n: number): { send(b: unknown): unknown } },
    fn: () => Promise<T>,
  ) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
      throw err;
    }
  };
  const servesMatch = (match?: string) =>
    !match || match === bot.cfg.matchName || match === bot.cfg.matchId;

  app.get('/health', async () => ({ ok: true, seq: bot.book.seq }));

  app.get<{ Querystring: { match?: string; run?: string } }>('/markets', async (req, reply) => {
    if (!servesMatch(req.query.match)) {
      return reply.code(404).send({ error: `this bot serves ${bot.cfg.matchName}` });
    }
    return { match: bot.cfg.matchId, run: bot.cfg.runId ?? null, ...bot.book.snapshot() };
  });

  app.post<{ Body: QuoteRequest }>('/quote', async (req, reply) =>
    guard(reply, () => bot.quote(req.body ?? ({} as QuoteRequest))),
  );

  app.post<{ Body: SquadQuoteRequest }>('/squad-quote', async (req, reply) =>
    guard(reply, () => bot.squadQuote(req.body ?? ({} as SquadQuoteRequest))),
  );

  app.get<{ Params: { pubkey: string } }>('/squads/:pubkey', async (req, reply) => {
    const v = squads?.get(req.params.pubkey);
    if (!v) return reply.code(404).send({ error: 'unknown squad' });
    return v;
  });

  app.get<{ Querystring: { match?: string } }>('/leaderboard', async (req, reply) => {
    if (!servesMatch(req.query.match)) {
      return reply.code(404).send({ error: `this bot serves ${bot.cfg.matchName}` });
    }
    return {
      match: bot.cfg.matchId,
      run: bot.cfg.runId ?? null,
      squads: squads?.leaderboard() ?? [],
    };
  });

  return app;
}
