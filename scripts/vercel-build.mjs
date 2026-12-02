/**
 * Vercel build (Build Output API v3): the static app from Vite plus the API
 * bundled into one streaming Node function. Vercel picks up .vercel/output
 * automatically; the same output also works with `vercel deploy --prebuilt`.
 */
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { build } from 'esbuild';

const OUT = '.vercel/output';
const FN = `${OUT}/functions/api.func`;
rmSync(OUT, { recursive: true, force: true });

execSync('npx vite build', { stdio: 'inherit' });
cpSync('dist', `${OUT}/static`, { recursive: true });

await build({
  entryPoints: ['server/entry/vercel.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: `${FN}/index.mjs`,
  // CommonJS dependencies (protobufjs) inside an ES module bundle.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: 'warning',
});

// City data the API reads at runtime (paths relative to the function's working directory).
for (const city of readdirSync('src/cities', { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const f of ['network.json', 'mta-stops.json', 'tfl-stops.json']) {
    const src = `src/cities/${city.name}/${f}`;
    if (existsSync(src)) { mkdirSync(`${FN}/src/cities/${city.name}`, { recursive: true }); cpSync(src, `${FN}/${src}`); }
  }
}

writeFileSync(`${FN}/.vc-config.json`, JSON.stringify({
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  supportsResponseStreaming: true,
  maxDuration: 300,
  environment: { SERVERLESS: '1', CACHE_DIR: '/tmp/odpt-runtime', TILES_DIR: '/tmp/tiles' },
}, null, 2));

writeFileSync(`${OUT}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/api/(.*)$', dest: '/api?__path=$1' },
    { handle: 'filesystem' },
    { src: '^/(.*)$', dest: '/index.html' },
  ],
}, null, 2));
console.log('Vercel output ready in .vercel/output');
