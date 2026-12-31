// The 3D letters of a message (shared/lettering.ts): typeface, material, layout and movement.
// Every letter of a line is placed one by one and then joined into one mesh, so a long message is still a few draw calls.
// The movement runs in the vertex shader: each vertex knows the middle of its letter and the letter's turn in the line.
import * as THREE from 'three';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { called, LETTER_COLORS, oldLettering, type LetterFont, type Lettering, type Part } from '@shared/lettering';
import { letters } from '@shared/emoji';
import { emojiPlate, emojiSolid, EMOJI_WIDTH, isEmoji, type Solid as Ready } from './emoji';
import type { Letters } from './motion';
import { lineWidth, splitLines } from './text';

const PI = Math.PI;
const EM = 100000 / 72 / 1000; // width of a full-size character for size 1
const MID = 0.38 * EM; // its middle, above the baseline
const WIDE = 0.62; // the message fits in this width unless its letters are made larger

export interface Words { title: string; recipientName: string; body: string; senderName: string; color: string; lettering?: Lettering | null; samples?: Line[] }
/** The kinds of lines; `from` is the sender's name. */
export type Line = Part | 'from';
export const letteringOf = (c: Words): Lettering => c.lettering ?? oldLettering(c.title);

// ---------- what goes where
interface Row { part: Part; text: string; size: number; depth: number; from?: boolean; x: number; y: number; max: number }

/** Lines with the place of each one's baseline (vertical writing: of each column's top). */
function lines(c: Words): Row[] {
  const l = letteringOf(c), s = l.size, out: Row[] = [];
  const tate = l.shape === 'tate';
  const wide = (k: number) => WIDE * Math.min(1.45, Math.max(1, k));
  // large letters: shorter lines, as long as the message stays within 8 of them
  let perLine = Math.max(5, Math.min(14, Math.floor(wide(s.body) / (0.032 * EM * s.body) + 0.4)));
  while (perLine < 14 && splitLines(c.body, perLine).length > 8) perLine++;
  const add = (part: Part, text: string, size: number, depth: number, from = false) => out.push({ part, text, size: size * s[part], depth: depth * l.thick, from, x: 0, y: 0, max: tate ? 0.58 : wide(s[part]) });
  // without a name the heading takes its place as the largest line
  const lead = !c.recipientName;
  if (l.title) add('title', l.title, lead ? 0.064 : 0.045, lead ? 0.017 : 0.012);
  if (!lead) add('name', called(c.recipientName, l), 0.07, 0.018);
  for (const t of splitLines(c.body, perLine)) add('body', t, 0.032, 0.008);
  if (c.senderName) add('body', tate ? `${c.senderName}より` : `from ${c.senderName}`, 0.028, 0.006, true);
  // a line that is too long makes the whole message smaller, not only itself
  const body = out.filter((o) => o.part === 'body'), k = Math.min(1, ...body.filter((o) => !o.from).map((o) => o.max / (lineWidth(o.text) * o.size * EM)));
  for (const o of body) { o.size *= k; o.depth *= k; }

  if (tate) {
    // columns from right to left
    const pitch = out.map((o) => o.size * EM * (o.part === 'body' ? 1.35 : 1.25));
    let x = pitch.reduce((a, b) => a + b, 0) / 2;
    out.forEach((o, i) => { o.x = x - pitch[i] / 2; o.y = o.from ? 0.72 : 0.88; x -= pitch[i]; });
    return out;
  }
  const loose = l.shape === 'arc' ? 1.12 : 1; // tilted letters come closer to the next line
  const step = out.map((o, i) => loose * (i === 0 ? 0 : o.part === 'name' ? 0.105 * s.name : (o.from ? 0.05 : 0.048) * s.body + (out[i - 1].part !== 'body' ? 0.03 : 0)));
  const height = step.reduce((a, b) => a + b, 0);
  let y = Math.max(0.76, height + 0.12) + (l.shape === 'arc' ? 0.05 : 0);
  out.forEach((o, i) => { y -= step[i]; o.y = y; });
  return out;
}

/** Where each part stands when the words are taken apart: the point below its middle. */
export function partSpots(c: Words): Partial<Record<Part, { x: number; y: number }>> {
  const spots: Partial<Record<Part, { x: number; y: number }>> = {}, all = lines(c);
  for (const part of ['title', 'name', 'body'] as const) {
    const own = all.filter((o) => o.part === part);
    if (own.length) spots[part] = letteringOf(c).shape === 'tate' ? { x: (own[0].x + own.at(-1)!.x) / 2, y: 0.28 } : { x: 0, y: own.at(-1)!.y };
  }
  return spots;
}
/** How far the words can come down while nothing stands on the floor yet. */
export function wordsDrop(c: Words) {
  const all = lines(c);
  return Math.min(0.3, Math.max(0, (letteringOf(c).shape === 'tate' ? 0.3 : all.at(-1)?.y ?? 0) - 0.12));
}
/** Rough half width and height of the words, for the camera. */
export function wordsReach(c: Words) {
  const all = lines(c), l = letteringOf(c);
  if (!all.length) return { half: 0.33, top: 0.8 };
  const half = l.shape === 'tate' ? Math.max(...all.map((o) => Math.abs(o.x) + o.size * 0.7)) : Math.max(...all.map((o) => Math.min(o.max, letters(o.text).length * o.size * EM) / 2));
  return { half: Math.max(0.33, half + 0.02), top: Math.max(0.8, all[0].y + all[0].size * 1.1) };
}

// ---------- one line
interface Glyph { ch: string; x: number; y: number; z: number; rz: number; ry: number; /** the way along the line, from its middle, and 0..1 */ run: number; at: number }
const TURNED = /[A-Za-z0-9ー〜～\-‐–—―…‥=＝:：;；（）()「」『』【】[\]{}<>〈〉《》“”‘’'"_|→←]/;
const SMALL = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/;

function setLine(font: Font, o: Row, shape: Lettering['shape']): { glyphs: Glyph[]; k: number } {
  const chars = letters(o.text), data = font.data as unknown as { glyphs: Record<string, { ha: number }> };
  const em = o.size * EM, turned = (ch: string) => !isEmoji(ch) && TURNED.test(ch);
  const ha = (ch: string) => (isEmoji(ch) ? em * EMOJI_WIDTH : ((data.glyphs[ch] ?? data.glyphs['?'])?.ha ?? 1000) / 1000 * o.size);
  if (shape === 'tate') {
    const step = chars.map((ch) => (turned(ch) || ch === ' ' || isEmoji(ch) ? ha(ch) : em));
    const total = step.reduce((a, b) => a + b, 0), k = Math.min(1, o.max / total);
    let y = 0;
    return { k, glyphs: chars.map((ch, i) => {
      const mid = y - step[i] / 2;
      y -= step[i];
      const comma = /[、。，．]/.test(ch), small = SMALL.test(ch);
      return { ch, x: (comma ? 0.6 : small ? 0.08 : 0) * em * k, y: (mid + (comma ? 0.6 : small ? 0.08 : 0) * em) * k, z: 0, rz: turned(ch) ? -PI / 2 : 0, ry: 0, run: -mid * k, at: -mid / total };
    }) };
  }
  const widths = chars.map(ha), total = widths.reduce((a, b) => a + b, 0), k = Math.min(1, o.max / total);
  let x = -total / 2;
  const glyphs = chars.map((ch, i): Glyph => {
    const mid = (x + widths[i] / 2) * k;
    x += widths[i];
    const g: Glyph = { ch, x: mid, y: MID * o.size * k, z: 0, rz: 0, ry: 0, run: mid, at: mid / (total * k) + 0.5 };
    if (shape === 'arc') { const R = 0.5, a = mid / R; g.x = (R + g.y) * Math.sin(a); g.y = (R + g.y) * Math.cos(a) - R; g.rz = -a; }
    else if (shape === 'wave') { const f = 17, h = 0.018; g.y += h * Math.sin(mid * f); g.rz = Math.atan(h * f * Math.cos(mid * f)); }
    else if (shape === 'slope') { const a = 0.17; g.x = mid * Math.cos(a) - g.y * Math.sin(a); g.y = mid * Math.sin(a) + g.y * Math.cos(a); g.rz = a; }
    else if (shape === 'round') { const R = 0.36, a = mid / R; g.x = R * Math.sin(a); g.z = R * (1 - Math.cos(a)); g.ry = -a; }
    return g;
  });
  return { glyphs, k };
}

/** thin typefaces are drawn a little heavier, or they get lost on a camera picture */
const BOLD: Partial<Record<LetterFont, number>> = { dot: 0.026, fude: 0.016, pen: 0.008 };
interface Solid { depth: number; /** wider than the letter all around, faces too */ grow?: number; bevel?: number; bevelDepth?: number; round?: number; /** behind the letters */ back?: number }
type Paint = (along: number, up: number) => THREE.Color;

/** All letters of a line as one geometry with two groups: faces (0) and sides (1). Emoji have their own colors: they are left out here,
    except from a plate, and are the only ones in the geometry that `emoji` asks for. */
function lineGeometry(font: Font, glyphs: Glyph[], size: number, solid: Solid, first: number, bold: number, paint?: Paint, light = false, emoji = false): THREE.BufferGeometry | null {
  const shapes = new Map<string, THREE.BufferGeometry | null>(), colors = new Map<string, Float32Array>();
  const drawn = (ch: string): Ready | null => (emoji ? emojiSolid(ch, size * EM, solid.depth, light) : solid.grow ? emojiPlate(ch, size * EM, solid.depth, solid.grow, light) : null);
  const bevel = solid.bevel ?? 0, grow = (solid.grow ?? 0) + bold * size;
  const shapeOf = (ch: string) => {
    if (!shapes.has(ch) && isEmoji(ch)) {
      const e = drawn(ch);
      shapes.set(ch, e?.geo ?? null);
      if (e?.colors) colors.set(ch, e.colors);
    }
    if (!shapes.has(ch)) {
      const g = new TextGeometry(ch, { font, size, depth: solid.depth, curveSegments: 3, bevelEnabled: bevel + grow > 0, bevelSize: bevel, bevelOffset: grow, bevelThickness: solid.bevelDepth ?? (bevel || size * 0.004), bevelSegments: solid.round ?? 1 });
      shapes.set(ch, g.getAttribute('position')?.count ? g : null);
    }
    return shapes.get(ch)!;
  };
  const ha = (ch: string) => ((font.data as unknown as { glyphs: Record<string, { ha: number }> }).glyphs[ch]?.ha ?? 1000) / 1000 * size;
  const parts = glyphs.flatMap((g, i) => { const geo = g.ch.trim() && (!emoji || isEmoji(g.ch)) ? shapeOf(g.ch) : null; return geo ? [{ g, geo, order: first + i }] : []; });
  const count = parts.reduce((n, p) => n + p.geo.getAttribute('position').count, 0);
  if (!count) return null;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), mid = new Float32Array(count * 4), col = paint || emoji ? new Float32Array(count * 3) : null;
  const m = new THREE.Matrix4(), r = new THREE.Matrix4(), v = new THREE.Vector3(), out = new THREE.BufferGeometry();
  let n = 0;
  for (const side of [0, 1]) {
    const from = n;
    for (const { g, geo, order } of parts) {
      const own = isEmoji(g.ch), cx = own ? 0 : ha(g.ch) / 2, cy = own ? 0 : MID * size, lift = emoji ? 0 : solid.depth / 2, tint = colors.get(g.ch), p = geo.getAttribute('position'), q = geo.getAttribute('normal');
      r.makeRotationFromEuler(new THREE.Euler(0, g.ry, g.rz, 'YXZ'));
      m.copy(r).setPosition(g.x, g.y, g.z);
      for (const range of geo.groups) {
        if (range.materialIndex !== side) continue;
        for (let i = range.start; i < range.start + range.count; i++, n++) {
          const lx = p.getX(i) - cx, ly = p.getY(i) - cy;
          v.set(lx, ly, p.getZ(i) - lift - (solid.back ?? 0)).applyMatrix4(m).toArray(pos, n * 3);
          v.set(q.getX(i), q.getY(i), q.getZ(i)).applyMatrix4(r).toArray(nor, n * 3);
          uv[n * 2] = (g.run + lx) / size; uv[n * 2 + 1] = ly / size;
          mid.set([g.x, g.y, g.z, order], n * 4);
          if (col && tint) col.set(tint.subarray(i * 3, i * 3 + 3), n * 3);
          else if (col && paint) paint(g.at + lx / (glyphs.length * size * EM), Math.min(1, Math.max(0, ly / (size * 0.95) + 0.5))).toArray(col, n * 3);
        }
      }
    }
    out.addGroup(from, n - from, side);
  }
  for (const g of shapes.values()) g?.dispose();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('aLetter', new THREE.BufferAttribute(mid, 4));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// ---------- movement
const IDLE: Record<Exclude<Lettering['idle'], 'still'>, string> = {
  float: 'o.y = uSize * 0.2 * sin(uTime * 2.0 - n * 0.6); a = 0.05 * sin(uTime * 1.7 - n * 0.6);',
  hop: 'float p = mod(uTime - n * 0.13, 2.8) / 0.42; if (p < 1.0) { o.y = uSize * 0.26 * sin(p * 3.14159); a = 0.12 * sin(p * 6.28318); }',
  swing: 'a = 0.17 * sin(uTime * 2.6 + n * 1.3);',
  turn: 'float p = mod(uTime - n * 0.12, 4.2) / 0.9; if (p < 1.0) b = 6.28318 * p * p * (3.0 - 2.0 * p);',
};
/** The letters of one line on their way up from the floor: seconds since it began (long ago: they are there), how far down it is, its first letter. */
interface Rise { since: { value: number }; down: { value: number }; first: { value: number } }
const THERE = 1e3;
function move<M extends THREE.Material>(mat: M, idle: Lettering['idle'], size: number, time: { value: number }, rise: Rise): M {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.uniforms.uSize = { value: size };
    s.uniforms.uRise = rise.since; s.uniforms.uDown = rise.down; s.uniforms.uFirst = rise.first;
    s.vertexShader = s.vertexShader
      .replace('void main() {', `attribute vec4 aLetter; uniform float uTime; uniform float uSize; uniform float uRise; uniform float uDown; uniform float uFirst;
mat3 letterMove(out vec3 o) {
  float n = aLetter.w, a = 0.0, b = 0.0, k = 1.0; o = vec3(0.0);
  ${idle === 'still' ? '' : IDLE[idle]}
  if (uRise < 100.0) { // a spring each, a little after the one before
    float e = max(0.0, uRise - (n - uFirst) * 0.045), x = 1.0 - exp(-4.1 * e) * (cos(3.9 * e) + 1.05 * sin(3.9 * e));
    o.y -= (uDown + aLetter.y + uSize * 1.3) * (1.0 - x);
    a += 0.55 * sin(n * 2.4 + 0.6) * (1.0 - x);
    k = mix(0.55, 1.0, x);
  }
  float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  return k * mat3(cb, 0.0, -sb, 0.0, 1.0, 0.0, sb, 0.0, cb) * mat3(ca, sa, 0.0, -sa, ca, 0.0, 0.0, 0.0, 1.0);
}
void main() {`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec3 o; objectNormal = letterMove(o) * objectNormal; }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 o; mat3 r = letterMove(o); transformed = r * (transformed - aLetter.xyz) + aLetter.xyz + o; }');
  };
  mat.customProgramCacheKey = () => 'letter-' + idle;
  return mat;
}

// ---------- materials
const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const made = new Map<string, THREE.Texture>(); // shared by all messages on the page
const once = (key: string, make: () => THREE.Texture) => { let t = made.get(key); if (!t) made.set(key, (t = make())); return t; };
/** Bands of light and dark as a polished surface reflects them; the letter's color is multiplied in. */
const metalLight = () => once('metal', () => canvasTexture(256, 256, (g) => {
  const l = g.createLinearGradient(40, 0, 200, 256);
  for (const [at, v] of [[0, 255], [0.24, 250], [0.36, 176], [0.46, 214], [0.53, 255], [0.6, 236], [0.72, 104], [0.86, 150], [1, 220]]) l.addColorStop(at, `rgb(${v},${v},${v})`);
  g.fillStyle = l; g.fillRect(0, 0, 256, 256);
}));
const stripes = (color: string, other: string) => once('stripe' + color + other, () => {
  const t = canvasTexture(64, 64, (g) => {
    g.fillStyle = other; g.fillRect(0, 0, 64, 64);
    g.fillStyle = color;
    for (const x of [-64, 0, 64]) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.9, 1.9);
  return t;
});

interface Layer { solid: Solid; face: THREE.Material; side: THREE.Material; paint?: Paint; noShadow?: boolean }
const lightness = (c: THREE.Color) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; // linear light
const std = (color: THREE.ColorRepresentation, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });

function layers(look: Lettering['look'], front: THREE.Color, side: THREE.Color, theme: THREE.Color, size: number, depth: number, small: boolean, many = false): Layer[] {
  const pale = lightness(front) > 0.6;
  switch (look) {
    case 'plain': return [{ solid: { depth }, face: std(front, 0.4), side: std(side, 0.6) }];
    case 'outline': {
      // a sticker: the letter stands out of a wider plate
      const plate = pale ? (lightness(theme) > 0.6 ? new THREE.Color('#2b2740') : theme) : new THREE.Color('#ffffff');
      const edge = plate.clone().lerp(new THREE.Color(pale ? '#000000' : '#a9a4c4'), 0.4);
      return [
        { solid: { depth }, face: std(front, 0.4), side: std(side, 0.6), noShadow: true },
        { solid: { depth: depth * 0.5, grow: size * 0.125, back: depth * 0.45 }, face: std(plate, 0.5), side: std(edge, 0.6) },
      ];
    }
    case 'puffy': {
      const mat = () => std(front, 0.22, { emissive: front, emissiveIntensity: 0.12 });
      return [{ solid: { depth: depth * 0.5, bevel: size * 0.05, bevelDepth: size * 0.09 + depth * 0.2, round: many ? 1 : small ? 2 : 4 }, face: mat(), side: mat() }];
    }
    case 'metal': {
      const lit = front.clone().lerp(new THREE.Color('#ffffff'), 0.12), deep = front.clone().multiplyScalar(0.55);
      const paint: Paint = (_a, up) => (up > 0.5 ? front.clone().lerp(lit, (up - 0.5) * 2) : deep.clone().lerp(front, up * 2));
      const mat = () => new THREE.MeshMatcapMaterial({ matcap: metalLight(), vertexColors: true });
      return [{ solid: { depth, bevel: size * 0.028, bevelDepth: size * 0.05, round: small ? 1 : 2 }, face: mat(), side: mat(), paint }];
    }
    case 'stripe': return small ? layers('plain', front, side, theme, size, depth, small) : [ // stripes make small letters hard to read
      { solid: { depth, bevel: size * 0.03, bevelDepth: size * 0.03 }, face: std('#ffffff', 0.3, { map: stripes('#' + front.getHexString(), pale ? '#' + theme.getHexString() : '#ffffff') }), side: std(pale ? theme : front, 0.4) },
    ];
    case 'neon': {
      const glow = (o: number) => new THREE.MeshBasicMaterial({ color: front, transparent: true, opacity: o, depthWrite: false });
      return [
        { solid: { depth, bevel: size * 0.012 }, face: new THREE.MeshBasicMaterial({ color: front.clone().lerp(new THREE.Color('#ffffff'), 0.72) }), side: new THREE.MeshBasicMaterial({ color: front }) },
        ...(many ? [0.1] : [0.06, 0.13, 0.21]).map((w, i) => ({ solid: { depth: 0.0004, grow: size * w, back: depth * 0.5 + size * 0.02 * (i + 1) }, face: glow(0.5 - i * 0.14), side: glow(0), noShadow: true })),
      ];
    }
    case 'jelly': {
      // light gathers at the foot of a clear thing
      const lit = front.clone().lerp(new THREE.Color('#ffffff'), 0.6), deep = front.clone().offsetHSL(0, 0.1, -0.04);
      const paint: Paint = (_a, up) => lit.clone().lerp(deep, Math.min(1, up * 1.5));
      const mat = (o: number) => std('#ffffff', 0.06, { vertexColors: true, transparent: true, opacity: o });
      return [{ solid: { depth: depth * 1.3, bevel: size * 0.045, bevelDepth: size * 0.07, round: small ? 1 : 3 }, face: mat(0.74), side: mat(0.88), paint }];
    }
    case 'rainbow': {
      const paint: Paint = (a) => new THREE.Color().setHSL((((a * 0.86 + 0.97) % 1) + 1) % 1, 0.86, 0.6);
      return [{ solid: { depth, bevel: size * 0.02, bevelDepth: size * 0.02 }, face: std('#ffffff', 0.35, { vertexColors: true }), side: std('#9a93b8', 0.5, { vertexColors: true }), paint }];
    }
  }
}

/** How something looks that only shows what will stand there. */
export function fade(o: THREE.Object3D, to = 0.55) {
  o.traverse((m) => { const mat = (m as THREE.Mesh).material; for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { x.transparent = true; x.opacity *= to; } });
}

// ---------- the words
/** The words, or one part of them standing on its own (feet at y = 0). `parts` are the lines in reading order. */
export function buildWords(font: Font, c: Words, only?: Part) {
  const l = letteringOf(c), theme = new THREE.Color(c.color);
  const light = theme.clone().offsetHSL(0, -0.1, 0.18), dark = theme.clone().offsetHSL(0, 0, -0.2);
  const group = new THREE.Group(), parts: THREE.Object3D[] = [], time = { value: 0 };
  const spot = only ? partSpots(c)[only] : null;
  const many = c.body.length > 40; // a long message: fewer triangles, no shadow
  let order = 0;
  for (const o of lines(c)) {
    if (only && o.part !== only) continue;
    const { glyphs, k } = setLine(font, o, l.shape);
    const picked = LETTER_COLORS.find((x) => x.id === l.color[o.part])?.color;
    const front = picked ? new THREE.Color(picked) : o.part === (c.recipientName ? 'name' : 'title') ? theme : o.from ? light : new THREE.Color('#ffffff');
    const side = picked && picked !== '#ffffff' ? front.clone().offsetHSL(0, 0, -0.16) : o.part === 'title' && c.recipientName ? theme : o.part !== 'body' && !picked ? dark : new THREE.Color('#555555');
    const kind = o.from ? 'from' : o.part, sample = !!c.samples?.includes(kind);
    const line = new THREE.Group(), size = o.size * k;
    const rise: Rise = { since: { value: THERE }, down: { value: 0 }, first: { value: order } };
    const depth = move(new THREE.MeshDepthMaterial(), l.idle, size, time, rise);
    line.userData.letters = { rise: (since, down) => { rise.since.value = since; rise.down.value = down; }, rest: () => { rise.since.value = THERE; } } satisfies Letters;
    for (const layer of layers(l.look, front, side, theme, size, o.depth * k, o.part === 'body', many && o.part === 'body')) {
      const geo = lineGeometry(font, glyphs, size, layer.solid, order, BOLD[l.font] ?? 0, layer.paint, many && o.part === 'body');
      if (!geo) { layer.face.dispose(); layer.side.dispose(); continue; }
      const mesh = new THREE.Mesh(geo, [move(layer.face, l.idle, size, time, rise), move(layer.side, l.idle, size, time, rise)]);
      mesh.customDepthMaterial = depth; // the shadow comes up with them
      if (sample) fade(mesh, o.part === 'body' ? 0.75 : 0.55);
      if (sample || layer.noShadow || (many && o.part === 'body')) mesh.userData.noShadow = true;
      line.add(mesh);
    }
    if (glyphs.some((g) => isEmoji(g.ch))) {
      const geo = lineGeometry(font, glyphs, size, { depth: o.depth * k }, order, 0, undefined, many && o.part === 'body', true);
      if (geo) {
        const mesh = new THREE.Mesh(geo, move(std('#ffffff', 0.4, { vertexColors: true }), l.idle, size, time, rise));
        mesh.customDepthMaterial = depth;
        if (many && o.part === 'body') mesh.userData.noShadow = true;
        line.add(mesh);
      }
    }
    order += glyphs.length;
    line.position.set(o.x - (spot?.x ?? 0), o.y - (spot?.y ?? 0), 0);
    line.name = kind + (sample ? ' sample' : ''); // the real one makes an entrance when it takes the place
    group.add(line);
    parts.push(line);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  return { group, parts, update: (t: number) => { if (!calm.matches) time.value = t; } };
}
