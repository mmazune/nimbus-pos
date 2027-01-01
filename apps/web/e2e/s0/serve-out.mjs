#!/usr/bin/env node
/**
 * S0 part 6: a plain folder server for the built app (`out/`). It knows nothing about the app: it
 * serves files, with the clean-address rule every ordinary static host has (nginx
 * `try_files $uri $uri.html $uri/index.html /404.html`, Caddy `try_files`, any CDN):
 *
 *   /x      → out/x, else out/x.html, else out/x/index.html, else out/404.html (status 404)
 *
 * No Next.js, no rewrites per page, no secrets. Usage: node serve-out.mjs <folder> <port>
 */
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(process.argv[2] ?? "out");
const port = Number(process.argv[3] ?? 4300);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function file(p) {
  try {
    return statSync(p).isFile() ? p : null;
  } catch {
    return null;
  }
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  const base = join(root, path);
  if (!base.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  const found = file(base) ?? file(`${base.replace(/\/$/, "")}.html`) ?? file(join(base, "index.html"));
  const hit = found ?? file(join(root, "404.html"));
  if (!hit) {
    res.writeHead(404).end();
    return;
  }
  const type = TYPES[extname(hit)] ?? "application/octet-stream";
  // Text goes gzipped when the browser says it takes it, as every static host (and next start) does.
  const zip = /^(text\/|application\/(json|manifest)|image\/svg)/.test(type) && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
  res.writeHead(found ? 200 : 404, {
    "content-type": type,
    "cache-control": hit.includes("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache",
    vary: "accept-encoding",
    ...(zip ? { "content-encoding": "gzip" } : {}),
  });
  const body = createReadStream(hit);
  (zip ? body.pipe(createGzip()) : body).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serve-out: ${root} on http://localhost:${port}`));
