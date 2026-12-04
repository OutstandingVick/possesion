import { WebSocket, WebSocketServer } from 'ws';

/** Price updates for the app on ws://localhost:<port>; new clients get the latest snapshot. */
export class PriceStream {
  private readonly wss: WebSocketServer;
  private last?: string;

  constructor(port: number) {
    this.wss = new WebSocketServer({ port, host: '127.0.0.1' });
    this.wss.on('connection', (ws) => {
      if (this.last) ws.send(this.last);
    });
  }

  publish(payload: unknown): void {
    this.last = JSON.stringify(payload);
    for (const c of this.wss.clients) if (c.readyState === WebSocket.OPEN) c.send(this.last);
  }

  close(): Promise<void> {
    for (const c of this.wss.clients) c.terminate();
    return new Promise((r) => this.wss.close(() => r()));
  }
}
