import { defineConfig, type Connect, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

/**
 * Forwards /api to the realtime server (server/index.ts, port 8787). When that
 * server isn't running, answers 503 quietly (the app then simulates) and logs
 * one short hint a minute instead of a stack trace per request.
 */
function apiProxy(target = process.env.API_URL ?? 'http://localhost:8787'): Plugin {
  let lastWarn = 0;
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    try {
      const r = await fetch(target + req.url, { headers: { accept: req.headers.accept ?? '*/*' }, signal: AbortSignal.timeout(30_000) });
      res.statusCode = r.status;
      r.headers.forEach((v, k) => { if (!['content-encoding', 'content-length', 'transfer-encoding', 'connection'].includes(k)) res.setHeader(k, v); });
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      if (Date.now() - lastWarn > 60_000) {
        lastWarn = Date.now();
        console.warn(`\n  [api] Realtime server not reachable at ${target}; the app is using simulated trains.\n        Start everything with "npm run dev" (or the server alone with "npm start").\n`);
      }
      res.statusCode = 503;
      res.setHeader('content-type', 'application/json');
      res.end('{"error":"realtime server offline"}');
    }
  };
  return { name: 'api-proxy', configureServer: (s) => { s.middlewares.use(handle); }, configurePreviewServer: (s) => { s.middlewares.use(handle); } };
}

export default defineConfig({
  plugins: [preact(), apiProxy()],
  build: { chunkSizeWarningLimit: 900 },
});
