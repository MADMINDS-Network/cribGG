import * as THREE from 'three';
import type { InventoryItem } from '../../shared/types';

/** URL of an item's image: the proxied Steam image, or a generated picture for demo items. */
export function itemImageUrl(item: InventoryItem): string {
  if (item.icon.startsWith('demo:')) return demoCanvas(item).toDataURL();
  return `/img/${item.icon}`;
}

const demoCache = new Map<string, HTMLCanvasElement>();

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Demo items have no Steam image, so draw a stylised weapon silhouette in the rarity colour.
 * Real items use Steam's own artwork.
 */
function demoCanvas(item: InventoryItem): HTMLCanvasElement {
  const cached = demoCache.get(item.id);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const g = c.getContext('2d')!;
  const h = hash(item.name);
  const hue = h % 360;
  const col = `#${item.color}`;
  const body = g.createLinearGradient(0, 120, 512, 260);
  body.addColorStop(0, `hsl(${hue} 70% 55%)`);
  body.addColorStop(0.5, col);
  body.addColorStop(1, `hsl(${(hue + 60) % 360} 70% 40%)`);
  g.fillStyle = body;
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 5;
  g.lineJoin = 'round';

  const t = item.type;
  g.beginPath();
  if (t === 'Knife') {
    g.moveTo(90, 230); g.lineTo(300, 160); g.quadraticCurveTo(430, 120, 450, 150);
    g.quadraticCurveTo(380, 210, 300, 225); g.lineTo(200, 240); g.lineTo(90, 270); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#2a2a2a'; g.fillRect(60, 225, 150, 40); g.strokeRect(60, 225, 150, 40);
  } else if (t === 'Gloves') {
    g.moveTo(170, 320); g.lineTo(160, 170); g.quadraticCurveTo(160, 80, 200, 80); g.lineTo(210, 160);
    g.lineTo(225, 60); g.quadraticCurveTo(250, 50, 255, 70); g.lineTo(255, 160); g.lineTo(285, 70);
    g.quadraticCurveTo(310, 65, 310, 90); g.lineTo(295, 170); g.lineTo(335, 120); g.quadraticCurveTo(360, 125, 350, 150);
    g.lineTo(320, 230); g.lineTo(320, 320); g.closePath(); g.fill(); g.stroke();
  } else if (t === 'Sticker') {
    g.arc(256, 192, 120, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.moveTo(186, 222); g.lineTo(196, 150); g.lineTo(226, 190); g.lineTo(256, 140);
    g.lineTo(286, 190); g.lineTo(316, 150); g.lineTo(326, 222); g.closePath(); g.fill();
  } else {
    const pistol = t === 'Pistol';
    const len = pistol ? 260 : t === 'Sniper Rifle' ? 460 : t === 'SMG' ? 330 : 400;
    const x0 = (512 - len) / 2;
    // barrel + body
    g.rect(x0, 150, len, 48);
    g.fill(); g.stroke();
    // grip
    g.beginPath(); g.moveTo(x0 + len * (pistol ? 0.15 : 0.35), 196); g.lineTo(x0 + len * (pistol ? 0.08 : 0.3), 290);
    g.lineTo(x0 + len * (pistol ? 0.28 : 0.4), 290); g.lineTo(x0 + len * (pistol ? 0.35 : 0.45), 196); g.closePath();
    g.fill(); g.stroke();
    if (!pistol) {
      // stock + magazine
      g.beginPath(); g.moveTo(x0, 160); g.lineTo(x0 - 30, 230); g.lineTo(x0 + 60, 230); g.lineTo(x0 + 80, 196); g.closePath();
      g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x0 + len * 0.5, 196); g.lineTo(x0 + len * 0.52, 280); g.lineTo(x0 + len * 0.6, 275);
      g.lineTo(x0 + len * 0.58, 196); g.closePath(); g.fill(); g.stroke();
    }
    if (t === 'Sniper Rifle') {
      g.fillStyle = '#222'; g.fillRect(x0 + len * 0.4, 118, len * 0.25, 26); g.strokeRect(x0 + len * 0.4, 118, len * 0.25, 26);
    }
    // pattern stripes
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 5; i++) g.fillRect(x0 + ((h >> i) % len), 150, 12, 48);
  }
  demoCache.set(item.id, c);
  return c;
}

const loader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();

/** Shared, cached texture for an item's image. */
export function itemTexture(item: InventoryItem): THREE.Texture {
  const key = item.icon;
  let tex = textureCache.get(key);
  if (!tex) {
    tex = item.icon.startsWith('demo:') ? new THREE.CanvasTexture(demoCanvas(item)) : loader.load(`/img/${item.icon}`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    textureCache.set(key, tex);
  }
  return tex;
}

/** A small text label rendered to a texture, so the scene needs no web fonts. */
export function labelTexture(
  lines: { text: string; color: string; size: number; weight?: number }[],
  width = 512,
  height = 96,
  plaque?: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d')!;
  if (plaque) {
    // A dark plaque keeps the label readable on light and dark walls alike.
    g.fillStyle = plaque;
    g.beginPath();
    g.roundRect(4, 4, width - 8, height - 8, 18);
    g.fill();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
  let y = (height - total) / 2;
  for (const l of lines) {
    g.font = `${l.weight ?? 600} ${l.size}px Inter, system-ui, sans-serif`;
    g.fillStyle = l.color;
    let text = l.text;
    while (g.measureText(text).width > width - 16 && text.length > 4) text = `${text.slice(0, -2)}…`;
    g.fillText(text, width / 2, y + (l.size * 1.25) / 2);
    y += l.size * 1.25;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
