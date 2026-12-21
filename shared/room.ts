import type { RoomStyle } from './types';

export type SlotKind = 'wall' | 'pedestal';

export interface SlotDef {
  id: string;
  kind: SlotKind;
  label: string;
  /** World position of the slot's centre. */
  position: [number, number, number];
  /** Y rotation in radians (wall frames face into the room). */
  rotationY: number;
}

export const ROOM = { width: 14, depth: 12, height: 5.5 };

const hw = ROOM.width / 2;
const hd = ROOM.depth / 2;
const frameY = 2.4;
const inset = 0.06;

function wall(id: string, label: string, x: number, z: number, rotationY: number): SlotDef {
  return { id, kind: 'wall', label, position: [x, frameY, z], rotationY };
}

export const SLOTS: SlotDef[] = [
  // Back wall (faces +z)
  wall('back-1', 'Back wall, left', -4.2, -hd + inset, 0),
  wall('back-2', 'Back wall, centre', 0, -hd + inset, 0),
  wall('back-3', 'Back wall, right', 4.2, -hd + inset, 0),
  // Left wall (faces +x)
  wall('left-1', 'Left wall, back', -hw + inset, -3, Math.PI / 2),
  wall('left-2', 'Left wall, middle', -hw + inset, 0.2, Math.PI / 2),
  wall('left-3', 'Left wall, front', -hw + inset, 3.4, Math.PI / 2),
  // Right wall (faces -x)
  wall('right-1', 'Right wall, back', hw - inset, -3, -Math.PI / 2),
  wall('right-2', 'Right wall, middle', hw - inset, 0.2, -Math.PI / 2),
  wall('right-3', 'Right wall, front', hw - inset, 3.4, -Math.PI / 2),
  // Pedestals
  { id: 'ped-1', kind: 'pedestal', label: 'Pedestal, left', position: [-3.2, 0, -0.6], rotationY: 0 },
  { id: 'ped-2', kind: 'pedestal', label: 'Pedestal, centre', position: [0, 0, -2.2], rotationY: 0 },
  { id: 'ped-3', kind: 'pedestal', label: 'Pedestal, right', position: [3.2, 0, -0.6], rotationY: 0 },
];

export const SLOT_IDS = new Set(SLOTS.map((s) => s.id));

export interface ThemePreset extends RoomStyle {
  label: string;
}

export const THEMES: ThemePreset[] = [
  { theme: 'gallery', label: 'Gallery', wall: '#e9e6e1', floor: 'wood', accent: '#d4a64a' },
  { theme: 'neon', label: 'Neon', wall: '#15131f', floor: 'checker', accent: '#ff3fa4' },
  { theme: 'bunker', label: 'Bunker', wall: '#6d7073', floor: 'concrete', accent: '#f2a33a' },
  { theme: 'dust', label: 'Dust', wall: '#c9a978', floor: 'concrete', accent: '#3f7fd9' },
  { theme: 'lounge', label: 'Lounge', wall: '#2c3b35', floor: 'carpet', accent: '#e8c07a' },
];

const first = THEMES[0];
export const DEFAULT_STYLE: RoomStyle = { theme: first.theme, wall: first.wall, floor: first.floor, accent: first.accent };
