import Fastify from 'fastify';
import { HttpError, type HouseBot, type QuoteRequest } from './bot.js';

export function buildApi(bot: HouseBot) {
  const app = Fastify({ logger: false });

  app.get('/health', async () => ({ ok: true, seq: bot.book.seq }));

  app.get<{ Querystring: { match?: string; run?: string } }>('/markets', async (req, reply) => {
    const { match } = req.query;
    if (match && match !== bot.cfg.matchName && match !== bot.cfg.matchId) {
      return reply.code(404).send({ error: `this bot serves ${bot.cfg.matchName}` });
    }
    return { match: bot.cfg.matchId, run: bot.cfg.runId ?? null, ...bot.book.snapshot() };
  });

  app.post<{ Body: QuoteRequest }>('/quote', async (req, reply) => {
    try {
      return await bot.quote(req.body ?? ({} as QuoteRequest));
    } catch (err) {
      if (err instanceof HttpError) return reply.code(err.status).send({ error: err.message });
      throw err;
    }
  });

  return app;
}
