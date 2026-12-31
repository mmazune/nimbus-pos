import { createServer, IncomingMessage, Server, ServerResponse } from 'http';
import { AddressInfo } from 'net';
import { randomUUID } from 'crypto';

/**
 * T17 part 3: a small mail server on 127.0.0.1 that answers like Resend's `POST /emails`
 * (`{ id }` on 200; the same Idempotency-Key replays the first answer). No real key, address or
 * message ever leaves the machine. `failNext(n)` makes the next n calls answer 500.
 */
export interface Received {
  key: string | undefined;
  auth: string | undefined;
  body: { from: string; to: string[]; subject: string; text: string };
}

export class LocalMail {
  private server!: Server;
  /** Every call that reached the server, replays included. */
  calls: Received[] = [];
  /** Messages accepted, one per key. */
  delivered = new Map<string, { id: string; body: Received['body'] }>();
  private failing = 0;
  private down = false;

  get url() {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  failNext(n: number) {
    this.failing = n;
  }

  /** Answers nothing at all (the connection is dropped): "it may have arrived". */
  goDown(on = true) {
    this.down = on;
  }

  async start() {
    this.server = createServer((req, res) => this.handle(req, res));
    await new Promise<void>((ok) => this.server.listen(0, '127.0.0.1', () => ok()));
    return this;
  }

  async stop() {
    await new Promise<void>((ok) => this.server.close(() => ok()));
  }

  private handle(req: IncomingMessage, res: ServerResponse) {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      if (this.down) {
        req.socket.destroy();
        return;
      }
      const reply = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (req.method !== 'POST' || req.url !== '/emails') return reply(404, { name: 'not_found' });
      let body: Received['body'];
      try {
        body = JSON.parse(raw);
      } catch {
        return reply(422, { name: 'validation_error' });
      }
      const key = req.headers['idempotency-key'] as string | undefined;
      this.calls.push({ key, auth: req.headers.authorization, body });
      if (!req.headers.authorization?.startsWith('Bearer ')) return reply(401, { name: 'missing_api_key' });
      if (this.failing > 0) {
        this.failing--;
        return reply(500, { name: 'internal_server_error' });
      }
      if (key && this.delivered.has(key)) {
        const first = this.delivered.get(key)!;
        if (JSON.stringify(first.body) !== JSON.stringify(body))
          return reply(409, { name: 'invalid_idempotent_request' });
        res.setHeader('idempotent-replayed', 'true');
        return reply(200, { id: first.id });
      }
      const id = randomUUID();
      this.delivered.set(key ?? id, { id, body });
      return reply(200, { id });
    });
  }
}
