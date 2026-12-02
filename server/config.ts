/** Server configuration, read from the environment (see .env.example). */
export const CONFIG = {
  port: Number(process.env.PORT ?? 8787),
  /** ODPT developer key from https://developer.odpt.org (main API). Optional: Toei works without it. */
  odptKey: process.env.ODPT_KEY ?? '',
  /** Shown to users as required by the ODPT developer guideline (3.1). */
  contactEmail: process.env.CONTACT_EMAIL ?? '',
  cacheDir: process.env.CACHE_DIR ?? 'data-cache/odpt-runtime',
  /** Building tile cache (server/buildings.ts). On serverless hosts point this at /tmp. */
  tilesDir: process.env.TILES_DIR ?? 'data-cache/tiles',
  distDir: process.env.DIST_DIR ?? 'dist',
  /** Re-fetch static data (stations, timetables) at least this often. Guideline 2.2.2 requires within a week. */
  staticMaxAgeMs: 24 * 3600 * 1000,
};
