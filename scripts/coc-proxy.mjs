// A tiny pass-through for the official Clash of Clans API. Run it on a server with a FIXED public IP,
// allow that IP when you create your API key, and point the app at it with COC_API_BASE.
//   PROXY_SECRET=choose-a-long-random-string node scripts/coc-proxy.mjs
// Environment: PORT (default 8080), TARGET (default https://api.clashofclans.com), PROXY_SECRET (recommended).
import http from 'node:http';

const PORT = process.env.PORT || 8080;
const TARGET = (process.env.TARGET || 'https://api.clashofclans.com').replace(/\/$/, '');
const SECRET = process.env.PROXY_SECRET || '';

http
  .createServer(async (req, res) => {
    if (SECRET && req.headers['x-proxy-secret'] !== SECRET) {
      res.writeHead(403);
      return res.end('forbidden');
    }
    if (req.method !== 'GET' || !req.url.startsWith('/v1/')) {
      res.writeHead(404);
      return res.end('not found');
    }
    try {
      const upstream = await fetch(TARGET + req.url, {
        headers: { Authorization: req.headers.authorization || '', Accept: 'application/json' },
      });
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json' });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.writeHead(502);
      res.end('proxy error');
    }
  })
  .listen(PORT, () => console.log(`CoC proxy listening on :${PORT} -> ${TARGET}`));
