import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from './config';
import type { InventoryItem, RoomStyle, SlotAssignment } from '../shared/types';

mkdirSync(dirname(config.dbPath), { recursive: true });

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  steamid TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rooms (
  steamid TEXT PRIMARY KEY REFERENCES users(steamid),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  style TEXT NOT NULL,
  slots TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS inventory_cache (
  steamid TEXT PRIMARY KEY,
  items TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
`);

export interface UserRow { steamid: string; name: string; avatar: string | null }
export interface RoomRow {
  steamid: string; slug: string; title: string; style: string; slots: string; views: number; updated_at: number;
}

export function upsertUser(u: UserRow) {
  const now = Date.now();
  db.prepare(`INSERT INTO users (steamid, name, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(steamid) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, updated_at = excluded.updated_at`)
    .run(u.steamid, u.name, u.avatar, now, now);
}

export function getUser(steamid: string): UserRow | undefined {
  return db.prepare('SELECT steamid, name, avatar FROM users WHERE steamid = ?').get(steamid) as UserRow | undefined;
}

export function getRoomByOwner(steamid: string): RoomRow | undefined {
  return db.prepare('SELECT * FROM rooms WHERE steamid = ?').get(steamid) as RoomRow | undefined;
}

export function getRoomBySlug(slug: string): (RoomRow & { name: string; avatar: string | null }) | undefined {
  return db.prepare(`SELECT rooms.*, users.name, users.avatar FROM rooms JOIN users USING (steamid) WHERE slug = ?`)
    .get(slug.toLowerCase()) as (RoomRow & { name: string; avatar: string | null }) | undefined;
}

export function slugTaken(slug: string, exceptSteamid: string): boolean {
  return !!db.prepare('SELECT 1 FROM rooms WHERE slug = ? AND steamid != ?').get(slug, exceptSteamid);
}

export function saveRoom(steamid: string, slug: string, title: string, style: RoomStyle, slots: SlotAssignment[]) {
  db.prepare(`INSERT INTO rooms (steamid, slug, title, style, slots, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(steamid) DO UPDATE SET slug = excluded.slug, title = excluded.title, style = excluded.style,
      slots = excluded.slots, updated_at = excluded.updated_at`)
    .run(steamid, slug, title, JSON.stringify(style), JSON.stringify(slots), Date.now());
}

export function bumpViews(slug: string) {
  db.prepare('UPDATE rooms SET views = views + 1 WHERE slug = ?').run(slug);
}

export function getCachedInventory(steamid: string): { items: InventoryItem[]; fetchedAt: number } | undefined {
  const row = db.prepare('SELECT items, fetched_at FROM inventory_cache WHERE steamid = ?').get(steamid) as
    { items: string; fetched_at: number } | undefined;
  return row ? { items: JSON.parse(row.items), fetchedAt: row.fetched_at } : undefined;
}

export function setCachedInventory(steamid: string, items: InventoryItem[]) {
  db.prepare(`INSERT INTO inventory_cache (steamid, items, fetched_at) VALUES (?, ?, ?)
    ON CONFLICT(steamid) DO UPDATE SET items = excluded.items, fetched_at = excluded.fetched_at`)
    .run(steamid, JSON.stringify(items), Date.now());
}
