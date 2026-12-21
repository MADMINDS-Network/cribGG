import { Hono, type Context } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import { secureHeaders } from 'hono/secure-headers';
import { readFileSync, existsSync } from 'node:fs';
import { config } from './config';
import {
  bumpViews, getCachedInventory, getRoomByOwner, getRoomBySlug, getUser, saveRoom,
  setCachedInventory, slugTaken, upsertUser,
} from './db';
import { fetchInventory, fetchProfile, InventoryError, steamImageUrl, steamLoginUrl, verifySteamLogin } from './steam';
import { DEMO_ITEMS, DEMO_STEAMID, seedDemo } from './demo';
import { DEFAULT_STYLE, SLOT_IDS, THEMES } from '../shared/room';
import type { InventoryItem, Me, Room, RoomStyle, SlotAssignment } from '../shared/types';

const SESSION_COOKIE = 'cribgg_sid';
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,23}$/;
const RESERVED = new Set(['api', 'auth', 'edit', 'img', 'r', 'admin', 'assets', 'login', 'logout', 'settings', 'help']);
const FLOORS = new Set(['wood', 'concrete', 'checker', 'carpet']);
const HEX_RE = /^#[0-9a-f]{6}$/i;

const app = new Hono();
// Send www.crib.gg to crib.gg, so login cookies and Steam's return URL always use one host.
app.use('*', async (c, next) => {
  const host = c.req.header('host') ?? '';
  const canonical = new URL(config.baseUrl).host;
  if (config.isProd && host === `www.${canonical}`) {
    const url = new URL(c.req.url);
    return c.redirect(`${config.baseUrl}${url.pathname}${url.search}`, 301);
  }
  await next();
});
app.use('*', secureHeaders({ crossOriginResourcePolicy: false, crossOriginEmbedderPolicy: false }));

async function currentUser(c: Context): Promise<string | null> {
  const sid = await getSignedCookie(c, config.sessionSecret, SESSION_COOKIE);
  return typeof sid === 'string' && sid ? sid : null;
}

async function startSession(c: Context, steamid: string) {
  await setSignedCookie(c, SESSION_COOKIE, steamid, config.sessionSecret, {
    path: '/', httpOnly: true, sameSite: 'Lax', secure: config.baseUrl.startsWith('https'), maxAge: 60 * 60 * 24 * 30,
  });
}

function defaultSlug(name: string, steamid: string): string {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 18);
  let slug = SLUG_RE.test(base) && !RESERVED.has(base) ? base : `player-${steamid.slice(-6)}`;
  if (slugTaken(slug, steamid)) slug = `${slug.slice(0, 16)}-${steamid.slice(-6)}`;
  return slug;
}

function toRoom(row: NonNullable<ReturnType<typeof getRoomBySlug>>): Room {
  return {
    slug: row.slug, title: row.title, ownerName: row.name, ownerAvatar: row.avatar,
    style: JSON.parse(row.style) as RoomStyle, slots: JSON.parse(row.slots) as SlotAssignment[], updatedAt: row.updated_at,
  };
}

// ---------- Auth ----------

app.get('/auth/steam', (c) => c.redirect(steamLoginUrl()));

app.get('/auth/steam/callback', async (c) => {
  const steamid = await verifySteamLogin(c.req.query());
  if (!steamid) return c.redirect('/?error=login');
  const profile = await fetchProfile(steamid);
  upsertUser({ steamid, ...profile });
  await startSession(c, steamid);
  return c.redirect('/edit');
});

app.get('/auth/demo', async (c) => {
  if (!config.demoMode) return c.notFound();
  await startSession(c, DEMO_STEAMID);
  return c.redirect('/edit');
});

app.post('/auth/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

// ---------- API ----------

app.get('/healthz', (c) => c.text('ok'));

app.get('/api/config', (c) => c.json({ demoMode: config.demoMode, baseUrl: config.baseUrl }));

app.get('/api/me', async (c) => {
  const steamid = await currentUser(c);
  const user = steamid ? getUser(steamid) : undefined;
  if (!user) return c.json({ user: null });
  const me: Me = { steamid: user.steamid, name: user.name, avatar: user.avatar, demo: user.steamid === DEMO_STEAMID };
  return c.json({ user: me });
});

async function loadInventory(steamid: string, force: boolean): Promise<{ items: InventoryItem[]; fetchedAt: number; stale?: string }> {
  if (steamid === DEMO_STEAMID) return { items: DEMO_ITEMS, fetchedAt: Date.now() };
  const cached = getCachedInventory(steamid);
  const age = cached ? Date.now() - cached.fetchedAt : Infinity;
  // Refresh at most once a minute even when forced, to stay friendly with Steam's rate limits.
  if (cached && (age < config.inventoryTtlMs && !force || age < 60_000)) return cached;
  try {
    const items = await fetchInventory(steamid);
    setCachedInventory(steamid, items);
    return { items, fetchedAt: Date.now() };
  } catch (err) {
    if (cached) return { ...cached, stale: err instanceof Error ? err.message : 'Steam request failed' };
    throw err;
  }
}

app.get('/api/inventory', async (c) => {
  const steamid = await currentUser(c);
  if (!steamid) return c.json({ error: 'Sign in first.' }, 401);
  try {
    return c.json(await loadInventory(steamid, c.req.query('refresh') === '1'));
  } catch (err) {
    if (err instanceof InventoryError) return c.json({ error: err.message }, err.status as 403);
    console.error('[inventory]', err);
    return c.json({ error: 'Could not load your inventory from Steam.' }, 502);
  }
});

app.get('/api/room/mine', async (c) => {
  const steamid = await currentUser(c);
  const user = steamid ? getUser(steamid) : undefined;
  if (!user) return c.json({ error: 'Sign in first.' }, 401);
  const row = getRoomByOwner(user.steamid);
  if (row) return c.json({ room: toRoom({ ...row, name: user.name, avatar: user.avatar }) });
  const room: Room = {
    slug: defaultSlug(user.name, user.steamid), title: `${user.name}'s crib`, ownerName: user.name,
    ownerAvatar: user.avatar, style: DEFAULT_STYLE, slots: [], updatedAt: 0,
  };
  return c.json({ room });
});

app.put('/api/room/mine', async (c) => {
  const steamid = await currentUser(c);
  const user = steamid ? getUser(steamid) : undefined;
  if (!user) return c.json({ error: 'Sign in first.' }, 401);

  const body = (await c.req.json().catch(() => null)) as Partial<{ slug: string; title: string; style: RoomStyle; slots: { slot: string; itemId: string }[] }> | null;
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const slug = String(body.slug ?? '').trim().toLowerCase();
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) {
    return c.json({ error: 'Link name must be 3 to 24 characters: lowercase letters, numbers and dashes.' }, 400);
  }
  if (user.steamid !== DEMO_STEAMID && slug === 'demo') return c.json({ error: 'That link name is reserved.' }, 400);
  if (slugTaken(slug, user.steamid)) return c.json({ error: 'That link name is taken.' }, 409);

  const title = String(body.title ?? '').trim().slice(0, 60) || `${user.name}'s crib`;

  const s = body.style ?? DEFAULT_STYLE;
  const style: RoomStyle = {
    theme: THEMES.some((t) => t.theme === s.theme) ? s.theme : 'custom',
    wall: HEX_RE.test(s.wall) ? s.wall : DEFAULT_STYLE.wall,
    floor: FLOORS.has(s.floor) ? s.floor : DEFAULT_STYLE.floor,
    accent: HEX_RE.test(s.accent) ? s.accent : DEFAULT_STYLE.accent,
  };

  // Only items the user actually owns (per the last inventory fetch) can be displayed.
  let owned: Map<string, InventoryItem>;
  try {
    owned = new Map((await loadInventory(user.steamid, false)).items.map((i) => [i.id, i]));
  } catch {
    return c.json({ error: 'Could not verify your inventory with Steam. Try again shortly.' }, 502);
  }
  const slots: SlotAssignment[] = [];
  const seen = new Set<string>();
  for (const a of Array.isArray(body.slots) ? body.slots : []) {
    if (!SLOT_IDS.has(a?.slot) || seen.has(a.slot)) continue;
    const item = owned.get(String(a.itemId));
    if (!item) continue;
    seen.add(a.slot);
    slots.push({ slot: a.slot, item });
  }

  saveRoom(user.steamid, slug, title, style, slots);
  const row = getRoomBySlug(slug)!;
  return c.json({ room: toRoom(row) });
});

app.get('/api/rooms/:slug', (c) => {
  const row = getRoomBySlug(c.req.param('slug'));
  if (!row) return c.json({ error: 'Room not found.' }, 404);
  bumpViews(row.slug);
  return c.json({ room: toRoom(row), views: row.views + 1 });
});

// Proxies Steam item images so WebGL can use them as textures without CORS surprises.
app.get('/img/:icon', async (c) => {
  const url = steamImageUrl(c.req.param('icon'));
  if (!url) return c.notFound();
  const res = await fetch(url);
  if (!res.ok || !res.body) return c.notFound();
  return new Response(res.body, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'image/png',
      'Cache-Control': 'public, max-age=604800, immutable',
    },
  });
});

// ---------- Frontend (production) ----------

if (existsSync('./dist/index.html')) {
  const indexHtml = readFileSync('./dist/index.html', 'utf8');
  const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

  app.use('/assets/*', serveStatic({ root: './dist' }));
  app.use('/favicon.svg', serveStatic({ root: './dist' }));

  // Share links get their own title and preview tags so they look good when pasted in Discord etc.
  app.get('/r/:slug', (c) => {
    const row = getRoomBySlug(c.req.param('slug'));
    if (!row) return c.html(indexHtml, 404);
    const desc = `${row.name}'s CS inventory showroom on crib.gg. ${JSON.parse(row.slots).length} skins on display.`;
    const tags = `<title>${esc(row.title)} · crib.gg</title>
<meta property="og:title" content="${esc(row.title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${esc(`${config.baseUrl}/r/${row.slug}`)}" />
${row.avatar ? `<meta property="og:image" content="${esc(row.avatar)}" />` : ''}
<meta name="theme-color" content="${esc((JSON.parse(row.style) as RoomStyle).accent)}" />`;
    return c.html(indexHtml.replace(/<title>.*?<\/title>/s, tags));
  });

  app.get('*', (c) => c.html(indexHtml));
}

seedDemo();
serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`[cribgg] API listening on http://localhost:${info.port} (public URL ${config.baseUrl})`);
});
