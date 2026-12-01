// T13 — every e2e app listens once on a real loopback port as soon as it is initialised.
// Supertest given a server that is not listening opens a throwaway listener per request. On
// this Mac, shared with two other sessions' test servers, such requests were answered 404 by
// something else (even GET /api/health, a route that always exists) about once a run. Listening
// once makes every request reach this app. A later app.listen() is a no-op that hands back the
// same server. Test harness only: no product code changes.
import { NestApplication } from '@nestjs/core';

const proto = NestApplication.prototype as any;
if (!proto.__t13ListenOnce) {
  proto.__t13ListenOnce = true;
  const init = proto.init;
  const listen = proto.listen;
  proto.init = async function (...args: unknown[]) {
    const out = await init.apply(this, args);
    const server = this.getHttpServer?.();
    if (server && !server.listening) await listen.call(this, 0, '127.0.0.1');
    return out;
  };
  proto.listen = async function (...args: unknown[]) {
    const server = this.getHttpServer?.();
    if (server?.listening) return server;
    return listen.apply(this, args);
  };
}
