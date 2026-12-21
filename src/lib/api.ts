import type { InventoryItem, Me, Room, RoomStyle } from '../../shared/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  config: () => request<{ demoMode: boolean; baseUrl: string }>('/api/config'),
  me: () => request<{ user: Me | null }>('/api/me').then((r) => r.user),
  logout: () => request('/auth/logout', { method: 'POST' }),
  inventory: (refresh = false) =>
    request<{ items: InventoryItem[]; fetchedAt: number; stale?: string }>(`/api/inventory${refresh ? '?refresh=1' : ''}`),
  myRoom: () => request<{ room: Room }>('/api/room/mine').then((r) => r.room),
  saveRoom: (body: { slug: string; title: string; style: RoomStyle; slots: { slot: string; itemId: string }[] }) =>
    request<{ room: Room }>('/api/room/mine', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((r) => r.room),
  room: (slug: string) => request<{ room: Room; views: number }>(`/api/rooms/${encodeURIComponent(slug)}`),
};
