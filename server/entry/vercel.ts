/**
 * Vercel function entry: the whole API (/api/*) as one streaming Node function.
 * Built by scripts/vercel-build.mjs into .vercel/output/functions/api.func.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handler } from '../index.ts';

export default async function api(req: IncomingMessage, res: ServerResponse) {
  // The route rewrites /api/<path>?<query> to /api?__path=<path>&<query>: restore the original URL.
  const u = new URL(req.url ?? '/', 'http://localhost');
  const p = u.searchParams.get('__path');
  if (p !== null) {
    u.searchParams.delete('__path');
    const q = u.searchParams.toString();
    req.url = `/api/${p}${q ? `?${q}` : ''}`;
  }
  return handler(req, res);
}
