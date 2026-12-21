import * as THREE from 'three';
import type { RoomStyle } from '../../shared/types';

const cache = new Map<string, THREE.CanvasTexture>();

/** Procedural floor textures, so the room needs no image assets. */
export function floorTexture(kind: RoomStyle['floor']): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let rand = 1234567;
  const rnd = () => ((rand = (rand * 16807) % 2147483647) / 2147483647);

  if (kind === 'wood') {
    for (let row = 0; row < 8; row++) {
      let x = -rnd() * 200;
      while (x < 512) {
        const w = 140 + rnd() * 160;
        const l = 30 + rnd() * 10;
        g.fillStyle = `hsl(30 ${35 + rnd() * 10}% ${l}%)`;
        g.fillRect(x, row * 64, w, 64);
        g.strokeStyle = 'rgba(0,0,0,0.12)';
        for (let i = 0; i < 6; i++) {
          g.beginPath();
          const y = row * 64 + 6 + rnd() * 52;
          g.moveTo(x, y);
          g.bezierCurveTo(x + w / 3, y + rnd() * 6 - 3, x + (2 * w) / 3, y + rnd() * 6 - 3, x + w, y);
          g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x, row * 64, 2, 64);
        x += w;
      }
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, row * 64, 512, 2);
    }
  } else if (kind === 'concrete') {
    g.fillStyle = '#8b8d8f';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = 110 + rnd() * 50;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 512, 512);
  } else if (kind === 'checker') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#111016' : '#2a2833';
      g.fillRect(x * 64, y * 64, 64, 64);
    }
  } else {
    g.fillStyle = '#5b2a2f';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 20000; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},0.06)`;
      g.fillRect(rnd() * 512, rnd() * 512, 1, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(kind, tex);
  return tex;
}
