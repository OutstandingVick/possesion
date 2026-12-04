import WebSocket from 'ws';

export interface OracleMessage {
  type: 'event' | 'status' | 'tick';
  event?: {
    seq: number;
    minute: number;
    type: string;
    team: string;
    player?: string;
    detail?: string;
  };
  counts?: unknown;
  txSig?: string;
  status?: string;
  minute?: number;
}

/** Subscribes to the oracle WebSocket, reconnecting until closed. */
export class OracleFeed {
  private ws?: WebSocket;
  private closed = false;

  constructor(
    private readonly url: string,
    private readonly onMessage: (msg: OracleMessage) => void,
    private readonly log: (msg: string) => void = console.log,
  ) {}

  start(): void {
    if (this.closed) return;
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.on('open', () => this.log(`oracle feed connected (${this.url})`));
    ws.on('message', (data) => {
      try {
        this.onMessage(JSON.parse(String(data)) as OracleMessage);
      } catch {
        // ignore malformed frames
      }
    });
    ws.on('error', () => {});
    ws.on('close', () => {
      if (!this.closed) setTimeout(() => this.start(), 2_000);
    });
  }

  close(): void {
    this.closed = true;
    this.ws?.terminate();
  }
}
