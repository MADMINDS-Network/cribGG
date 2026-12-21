import { config } from './config';
import type { InventoryItem } from '../shared/types';

const OPENID_ENDPOINT = 'https://steamcommunity.com/openid/login';
const OPENID_NS = 'http://specs.openid.net/auth/2.0';
const IDENTIFIER_SELECT = 'http://specs.openid.net/auth/2.0/identifier_select';
const CLAIMED_ID_RE = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

export const CS2_APP_ID = 730;

/** URL that sends the browser to Steam's "Sign in through Steam" page. */
export function steamLoginUrl(): string {
  const params = new URLSearchParams({
    'openid.ns': OPENID_NS,
    'openid.mode': 'checkid_setup',
    'openid.return_to': `${config.baseUrl}/auth/steam/callback`,
    'openid.realm': config.baseUrl,
    'openid.identity': IDENTIFIER_SELECT,
    'openid.claimed_id': IDENTIFIER_SELECT,
  });
  return `${OPENID_ENDPOINT}?${params}`;
}

/**
 * Verifies the OpenID assertion Steam redirected back with, by asking Steam directly.
 * Returns the 64-bit SteamID on success, or null.
 */
export async function verifySteamLogin(query: Record<string, string | undefined>): Promise<string | null> {
  if (query['openid.mode'] !== 'id_res') return null;
  if (query['openid.return_to'] !== `${config.baseUrl}/auth/steam/callback`) return null;
  if (query['openid.op_endpoint'] !== OPENID_ENDPOINT) return null;

  const match = CLAIMED_ID_RE.exec(query['openid.claimed_id'] ?? '');
  if (!match) return null;

  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && k.startsWith('openid.')) body.set(k, v);
  body.set('openid.mode', 'check_authentication');

  const res = await fetch(OPENID_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const text = await res.text();
  return /is_valid\s*:\s*true/.test(text) ? match[1] : null;
}

export interface SteamProfile { name: string; avatar: string | null }

export async function fetchProfile(steamid: string): Promise<SteamProfile> {
  try {
    if (config.steamApiKey) {
      const url = `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${config.steamApiKey}&steamids=${steamid}`;
      const data = (await (await fetch(url)).json()) as any;
      const p = data?.response?.players?.[0];
      if (p) return { name: p.personaname, avatar: p.avatarfull ?? null };
    }
    // No key needed: the public XML profile.
    const xml = await (await fetch(`https://steamcommunity.com/profiles/${steamid}/?xml=1`)).text();
    const name = /<steamID><!\[CDATA\[(.*?)\]\]><\/steamID>/s.exec(xml)?.[1];
    const avatar = /<avatarFull><!\[CDATA\[(.*?)\]\]><\/avatarFull>/s.exec(xml)?.[1];
    if (name) return { name, avatar: avatar ?? null };
  } catch (err) {
    console.warn('[steam] profile lookup failed', err);
  }
  return { name: `Player ${steamid.slice(-4)}`, avatar: null };
}

export class InventoryError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

interface SteamTag { category: string; localized_tag_name: string; color?: string }
interface SteamDescription {
  classid: string; instanceid: string; name: string; market_hash_name: string;
  icon_url: string; icon_url_large?: string; name_color?: string; type?: string; tags?: SteamTag[];
}
interface SteamAsset { assetid: string; classid: string; instanceid: string }

/** Item types that don't make sense on a showroom wall. */
const HIDDEN_TYPES = new Set(['Collectible', 'Pass', 'Music Kit', 'Tool', 'Graffiti']);

/**
 * Fetches a user's public CS2 inventory from steamcommunity.com.
 * No API key is needed, but the user's inventory privacy must be set to Public.
 */
export async function fetchInventory(steamid: string): Promise<InventoryItem[]> {
  const items: InventoryItem[] = [];
  let start: string | undefined;

  for (let page = 0; page < 10; page++) {
    const url = new URL(`https://steamcommunity.com/inventory/${steamid}/${CS2_APP_ID}/2`);
    url.searchParams.set('l', 'english');
    url.searchParams.set('count', '2000');
    if (start) url.searchParams.set('start_assetid', start);

    const res = await fetch(url, { headers: { 'User-Agent': 'cribgg/0.1 (+https://crib.gg)' } });
    if (res.status === 403) throw new InventoryError('Your Steam inventory is private. Set it to Public in Steam privacy settings and try again.', 403);
    if (res.status === 429) throw new InventoryError('Steam is rate limiting inventory requests. Try again in a minute.', 429);
    if (!res.ok) throw new InventoryError(`Steam returned ${res.status} for the inventory.`, 502);

    const data = (await res.json()) as {
      assets?: SteamAsset[]; descriptions?: SteamDescription[]; more_items?: number; last_assetid?: string;
    } | null;
    if (!data?.assets) break;

    const descs = new Map<string, SteamDescription>();
    for (const d of data.descriptions ?? []) descs.set(`${d.classid}_${d.instanceid}`, d);

    for (const a of data.assets) {
      const d = descs.get(`${a.classid}_${a.instanceid}`);
      if (!d?.icon_url) continue;
      const tag = (cat: string) => d.tags?.find((t) => t.category === cat);
      const type = tag('Type')?.localized_tag_name ?? d.type ?? 'Item';
      if (HIDDEN_TYPES.has(type)) continue;
      const rarity = tag('Rarity');
      items.push({
        id: a.assetid,
        name: d.name,
        marketName: d.market_hash_name,
        icon: d.icon_url_large || d.icon_url,
        color: (rarity?.color ?? d.name_color ?? 'b0c3d9').replace('#', ''),
        rarity: rarity?.localized_tag_name ?? 'Unknown',
        exterior: tag('Exterior')?.localized_tag_name ?? null,
        type,
      });
    }

    if (!data.more_items || !data.last_assetid) break;
    start = data.last_assetid;
  }
  return items;
}

/** Only icon paths from Steam's economy CDN are proxied. */
export function steamImageUrl(icon: string): string | null {
  if (!/^[A-Za-z0-9_\-]+$/.test(icon)) return null;
  return `https://community.cloudflare.steamstatic.com/economy/image/${icon}/512fx384f`;
}
