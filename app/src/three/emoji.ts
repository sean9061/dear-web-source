// Emoji among the 3D letters: every colored area is a solid of its own, a little higher than the areas it covers.
// The shapes are made by scripts/build-emoji.mjs (public/emoji, Twemoji, CC BY 4.0). Only the ones a message uses are downloaded.
import * as THREE from 'three';
import { emojiOf, letters } from '@shared/emoji';

type Area = [color: string, level: number, shape: string];
type Drawing = [outline: string, ...areas: Area[]];
const GRID = 720; // the width of a drawing in the files
export const EMOJI_WIDTH = 1.14; // of a full-size character, with the space around it
const COARSE = GRID / 40;
const drawings = new Map<string, Drawing>();

export async function loadEmoji(text: string): Promise<void> {
  const wanted = new Map<string, string[]>();
  for (const l of new Set(letters(text))) if (!drawings.has(l) && emojiOf(l)) { const { file } = emojiOf(l)!; wanted.set(file, [...(wanted.get(file) ?? []), l]); }
  await Promise.all([...wanted].map(async ([file, all]) => {
    const r = await fetch(`/emoji/${file}.json`);
    if (!r.ok) return;
    const tones: Record<string, Drawing> = await r.json();
    for (const l of all) drawings.set(l, tones[emojiOf(l)!.tone] ?? tones[''] ?? Object.values(tones)[0]);
  }).map((p) => p.catch(() => {}))); // an emoji that does not load leaves a gap, the words are still there
}
export const isEmoji = (letter: string) => !!emojiOf(letter);

/** `skip`: leave out points closer than this to the one before */
const shapesOf = (packed: string, size: number, skip = 0) => packed.split('|').map((poly) => {
  const [outer, ...holes] = poly.split(';').map((ring) => {
    const d = ring.split(' ').map(Number), out: THREE.Vector2[] = [];
    for (let i = 0, x = 0, y = 0, px = 1e9, py = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; if (d.length > 12 && Math.hypot(x - px, y - py) < skip) continue; px = x; py = y; out.push(new THREE.Vector2((x / GRID) * size, (y / GRID) * size)); }
    return out;
  });
  const s = new THREE.Shape(outer);
  s.holes = holes.filter((h) => h.length > 2).map((h) => new THREE.Path(h));
  return s;
});

/** the larger of width and height, in steps of the grid */
const reach = (packed: string) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of packed.split('|')) { const d = poly.split(';')[0].split(' ').map(Number); for (let i = 0, x = 0, y = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }
  return Math.max(b[2] - b[0], b[3] - b[1]);
};
/** ExtrudeGeometry writes the back faces first, then as many front faces, then the sides, for each shape. */
function withoutBack(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position').array, n = g.getAttribute('normal').array, pos: number[] = [], nor: number[] = [], out = new THREE.BufferGeometry();
  for (const r of g.groups) {
    const from = r.materialIndex ? r.start : r.start + r.count / 2, at = pos.length / 3;
    for (let i = from * 3; i < (r.start + r.count) * 3; i++) { pos.push(p[i]); nor.push(n[i]); }
    out.addGroup(at, pos.length / 3 - at, r.materialIndex);
  }
  g.dispose();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

export interface Solid { geo: THREE.BufferGeometry; /** one color per vertex */ colors: Float32Array | null }
/** An emoji `size` wide around the middle, with its colors: the same from behind, so it can turn.
 *  `light`, for long messages: nothing smaller than a twentieth of it, coarser curves, and only the lowest areas from behind. */
export function emojiSolid(letter: string, size: number, depth: number, light = false): Solid | null {
  const d = drawings.get(letter);
  if (!d) return null;
  let areas = d.slice(1) as Area[];
  if (light) areas = areas.filter(([, level, shape]) => !level || reach(shape) > GRID / 20);
  const top = Math.max(...areas.map((a) => a[1])), step = Math.min(size * 0.028, (size * 0.13) / Math.max(1, top));
  const geos = areas.map(([, level, shape]) => {
    const h = depth / 2 + step * level;
    const g = new THREE.ExtrudeGeometry(shapesOf(shape, size, light ? COARSE : 0), { depth: h * 2, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -h);
    return light && level ? withoutBack(g) : g;
  });
  const count = geos.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), colors = new Float32Array(count * 3), geo = new THREE.BufferGeometry();
  let n = 0;
  geos.forEach((g, i) => {
    const front = new THREE.Color('#' + areas[i][0]), side = front.clone().multiplyScalar(0.72);
    pos.set(g.getAttribute('position').array, n * 3); nor.set(g.getAttribute('normal').array, n * 3);
    for (const r of g.groups) for (let v = r.start; v < r.start + r.count; v++) (r.materialIndex ? side : front).toArray(colors, (n + v) * 3);
    n += g.getAttribute('position').count;
    g.dispose();
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.addGroup(0, count, 0);
  return { geo, colors };
}
/** Its outline as a plate, `grow` wider all around. */
export function emojiPlate(letter: string, size: number, depth: number, grow: number, light = false): Solid | null {
  const d = drawings.get(letter);
  if (!d) return null;
  const thin = size * 0.004;
  return { geo: new THREE.ExtrudeGeometry(shapesOf(d[0], size, light ? COARSE * 1.5 : 0), { depth, curveSegments: 1, bevelEnabled: true, bevelSize: 0, bevelOffset: grow, bevelThickness: thin, bevelSegments: 1 }), colors: null };
}
