import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

/**
 * Updates for the app on ws://localhost:<port>.
 * - Default channel "prices": every client gets it (latest snapshot on connect).
 * - Named channels (e.g. "squad:<pubkey>"): subscribe via ws://host:port/?channel=squad:<pk>
 *   or by sending {"subscribe": "squad:<pk>"}. New subscribers get the latest message.
 */
export class PriceStream {
  private readonly servers: WebSocketServer[] = [];
  private readonly last = new Map<string, string>();
  private readonly subs = new Map<WebSocket, Set<string>>();

  /** `port` = standalone listener (local dev, :8789); 0 = none (attach to the HTTP server instead). */
  constructor(port: number) {
    if (port > 0)
      this.add(new WebSocketServer({ port, host: process.env.BIND_HOST ?? '127.0.0.1' }));
  }

  /** Also serve on an HTTP server at `path` (single-port hosts: wss://host/ws). */
  attach(server: Server, path = '/ws'): void {
    this.add(new WebSocketServer({ server, path }));
  }

  private get clients(): Set<WebSocket> {
    const all = new Set<WebSocket>();
    for (const w of this.servers) for (const c of w.clients) all.add(c);
    return all;
  }

  private add(wss: WebSocketServer): void {
    this.servers.push(wss);
    wss.on('connection', (ws, req: IncomingMessage) => {
      this.subs.set(ws, new Set());
      const prices = this.last.get('prices');
      if (prices) ws.send(prices);
      const url = new URL(req.url ?? '/', 'http://localhost');
      for (const ch of url.searchParams.getAll('channel')) this.subscribe(ws, ch);
      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(String(data)) as { subscribe?: string; unsubscribe?: string };
          if (msg.subscribe) this.subscribe(ws, msg.subscribe);
          if (msg.unsubscribe) this.subs.get(ws)?.delete(msg.unsubscribe);
        } catch {
          // ignore malformed frames
        }
      });
      ws.on('close', () => this.subs.delete(ws));
    });
  }

  private subscribe(ws: WebSocket, channel: string): void {
    this.subs.get(ws)?.add(channel);
    const last = this.last.get(channel);
    if (last && ws.readyState === WebSocket.OPEN) ws.send(last);
  }

  /** Send to every client without caching (relayed oracle events / ticks). */
  broadcast(payload: unknown): void {
    const text = JSON.stringify(payload);
    for (const c of this.clients) if (c.readyState === WebSocket.OPEN) c.send(text);
  }

  publish(payload: unknown): void {
    this.publishTo('prices', payload);
  }

  publishTo(channel: string, payload: unknown): void {
    const text = JSON.stringify(
      channel === 'prices' ? payload : { channel, ...(payload as object) },
    );
    this.last.set(channel, text);
    for (const c of this.clients) {
      if (c.readyState !== WebSocket.OPEN) continue;
      if (channel === 'prices' || this.subs.get(c)?.has(channel)) c.send(text);
    }
  }

  close(): Promise<void> {
    for (const c of this.clients) c.terminate();
    return Promise.all(this.servers.map((w) => new Promise<void>((r) => w.close(() => r())))).then(
      () => {},
    );
  }
}
