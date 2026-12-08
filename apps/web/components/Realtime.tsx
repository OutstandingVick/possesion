'use client';
/**
 * Keeps the store live from one socket, the house bot on :8789: prices, squad channel, and the oracle's
 * events/ticks (the bot relays ws :8787, so the app never dials an oracle that isn't running). Plus demo polling.
 */
import { useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { config } from '@/lib/config';
import { useGame } from '@/store/game';

/** WebSocket with exponential-backoff reconnect. */
function useSocket(
  url: string,
  nonce: number,
  onMessage: (data: unknown) => void,
  onState: (open: boolean) => void,
  onOpen?: (ws: WebSocket) => void,
) {
  const handlers = useRef({ onMessage, onState, onOpen });
  handlers.current = { onMessage, onState, onOpen };
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let closed = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      if (closed || !url) return;
      const ws = new WebSocket(url);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        handlers.current.onState(true);
        handlers.current.onOpen?.(ws);
      };
      ws.onmessage = (e) => {
        try {
          handlers.current.onMessage(JSON.parse(String(e.data)));
        } catch {
          /* ignore malformed frames */
        }
      };
      ws.onerror = () => ws.close();
      ws.onclose = () => {
        handlers.current.onState(false);
        if (closed) return;
        timer = setTimeout(connect, Math.min(10_000, 500 * 2 ** retry++));
      };
    };
    connect();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [url, nonce]);
  return wsRef;
}

export function Realtime() {
  const squad = useGame((s) => s.squad);
  const pubkey = useGame((s) => s.pubkey);
  const phase = useGame((s) => s.demo?.phase);

  const nonce = useGame((s) => s.connNonce);

  const subscribed = useRef<string | null>(null);
  const bot = useSocket(
    config.houseWsUrl,
    nonce,
    (raw) => {
      const msg = raw as { type?: string; channel?: string; source?: string };
      const g = useGame.getState();
      // Oracle events / ticks, relayed by the house bot from ws :8787.
      if (msg.source === 'oracle') g.onOracle(raw as Parameters<typeof g.onOracle>[0]);
      else if (msg.type === 'prices') g.onPrices(raw as Parameters<typeof g.onPrices>[0]);
      else if (msg.type === 'squad') g.onSquad(raw as Parameters<typeof g.onSquad>[0]);
    },
    (open) => {
      useGame.getState().setConn('bot', open);
      useGame.getState().setConn('oracle', open);
      if (!open) subscribed.current = null;
    },
    (ws) => {
      const sq = useGame.getState().squad;
      if (sq) {
        ws.send(JSON.stringify({ subscribe: `squad:${sq}` }));
        subscribed.current = sq;
      }
    },
  );

  // (Re)subscribe to the squad channel when the squad changes.
  useEffect(() => {
    const ws = bot.current;
    if (!squad || !ws || ws.readyState !== WebSocket.OPEN || subscribed.current === squad) return;
    if (subscribed.current) ws.send(JSON.stringify({ unsubscribe: `squad:${subscribed.current}` }));
    ws.send(JSON.stringify({ subscribe: `squad:${squad}` }));
    subscribed.current = squad;
  }, [squad, bot]);

  // Demo/director state: fast while waiting for kickoff, slower once live.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        useGame.getState().setDemo(await api.demoMatch());
      } catch {
        /* server down: sockets show offline */
      }
      if (!stop) timer = setTimeout(poll, phase === 'live' ? 5_000 : 2_000);
    };
    void poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [phase]);

  // Config (mint), initial snapshot, balances, squad restore.
  useEffect(() => {
    fetch(`${config.houseBotUrl}/config`)
      .then((r) => r.json())
      .then((c: { usdcMint?: string }) => {
        if (c.usdcMint) useGame.getState().setUsdcMint(c.usdcMint);
        void useGame.getState().refreshBalances();
      })
      .catch(() => {});
    api
      .markets()
      .then((m) =>
        useGame.getState().onPrices({ ...m, status: m.status as 'live', counts: null, run: m.run }),
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!pubkey) return;
    void useGame.getState().restoreSquad();
    void useGame.getState().refreshBalances();
    const t = setInterval(() => void useGame.getState().refreshBalances(), 15_000);
    return () => clearInterval(t);
  }, [pubkey]);

  return null;
}
