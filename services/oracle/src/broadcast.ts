import { WebSocketServer, WebSocket } from 'ws';

/** Fans out confirmed events to local clients (app, house-bot) on ws://localhost:<port>. */
export class Broadcaster {
  private readonly wss: WebSocketServer;

  constructor(port: number) {
    this.wss = new WebSocketServer({ port, host: process.env.BIND_HOST ?? '127.0.0.1' });
  }

  /** Resolves once the server is listening. */
  ready(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.wss.address()) return resolve();
      this.wss.once('listening', () => resolve());
      this.wss.once('error', reject);
    });
  }

  get clients(): number {
    return this.wss.clients.size;
  }

  send(payload: unknown): void {
    const data = JSON.stringify(payload);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(data);
    }
  }

  close(): Promise<void> {
    for (const client of this.wss.clients) client.terminate();
    return new Promise((resolve) => this.wss.close(() => resolve()));
  }
}
