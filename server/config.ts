import { randomBytes } from 'node:crypto';

const port = Number(process.env.PORT ?? 8787);

export const config = {
  port,
  /** Public origin of the site, used for Steam OpenID return URLs and share links. */
  baseUrl: (process.env.BASE_URL ?? `http://localhost:${process.env.NODE_ENV === 'production' ? port : 5173}`).replace(/\/$/, ''),
  dbPath: process.env.DATABASE_PATH ?? './data/cribgg.db',
  sessionSecret: process.env.SESSION_SECRET ?? randomBytes(32).toString('hex'),
  /** Optional: Steam Web API key, only used for nicer profile lookups. */
  steamApiKey: process.env.STEAM_API_KEY ?? '',
  /** Enables /auth/demo, which signs in as a fake user with a sample inventory. */
  demoMode: process.env.DEMO_MODE === '1' || process.env.NODE_ENV !== 'production',
  inventoryTtlMs: Number(process.env.INVENTORY_TTL_MS ?? 15 * 60 * 1000),
  isProd: process.env.NODE_ENV === 'production',
};

if (config.isProd && !process.env.SESSION_SECRET) {
  console.warn('[cribgg] SESSION_SECRET is not set; sessions will reset on every restart.');
}
