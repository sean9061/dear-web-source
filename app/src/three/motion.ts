// Entrances and effects (shared/motion.ts). `entrance` moves the objects into place; `Effects` adds the gift box they
// jump out of, the burst at that moment, and what falls around them. Everything is computed from the time since the start,
// so playing it again is only a new start time.
import * as THREE from 'three';
import type { Air, Burst, Enter, Motion } from '@shared/motion';
import { Kit, starShape } from './objects/kit';

const PI = Math.PI;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const outBack = (x: number) => { const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const outCubic = (x: number) => 1 - (1 - x) ** 3;
const hill = (x: number) => (x <= 0 || x >= 1 ? 0 : 4 * x * (1 - x));

const BOX = { x: 0, z: 0.2, size: 0.24, opens: 1.15 };
/** how long one object takes, how far apart they start, and when the burst goes off */
const TIMING: Record<Enter, { dur: number; gap: number; from: number; burst: number }> = {
  pop: { dur: 0.6, gap: 1, from: 0, burst: 0.3 },
  fall: { dur: 0.85, gap: 1.5, from: 0, burst: 0.55 },
  grow: { dur: 2.6, gap: 1.5, from: 0.12, burst: 1.5 },
  spin: { dur: 1.0, gap: 1.2, from: 0, burst: 0.6 },
  fly: { dur: 1.0, gap: 1.6, from: 0, burst: 0.9 },
  box: { dur: 0.85, gap: 1.1, from: BOX.opens, burst: BOX.opens },
};

/** A spring let go at 0 that comes to rest at 1: `w` how fast, `z` how damped. */
const spring = (t: number, w: number, z: number) => { if (t <= 0) return 0; const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); };
/** when that spring is at 1 for the first time */
const arrives = (w: number, z: number) => { const d = w * Math.sqrt(1 - z * z); return (PI - Math.atan2(d, z * w)) / d; };
const STANDS = [6.6, 0.5] as const, FLOATS = [4.6, 0.74] as const, LANDED = arrives(...STANDS);

// ---------- entrance
interface Actor { obj: THREE.Object3D; /** stands there already */ there: boolean; delay: number; pos: THREE.Vector3; ry: number; rz: number; scale: THREE.Vector3; start: THREE.Vector3; side: number; /** its highest point, before it is placed */ top: number }

/** A line of words can bring its letters up one by one. */
export interface Letters { /** `since` it began, from `down` below */ rise(since: number, down: number): void; /** all of them where they belong */ rest(): void }
const letters = (o: THREE.Object3D) => o.userData.letters as Letters | undefined;

/** `root` is the scene the objects belong to: flying in and the gift box use its coordinates. */
export function entrance(root: THREE.Object3D, style: Enter = 'pop') {
  const actors: Actor[] = [];
  let begun: number | null = null, settled = false;
  const hide = () => { for (const a of actors) { a.obj.scale.setScalar(0.0001); letters(a.obj)?.rest(); } };
  const prepare = () => {
    const m = new THREE.Matrix4();
    for (const a of actors) {
      m.identity();
      for (let p = a.obj.parent; p && p !== root; p = p.parent) { p.updateMatrix(); m.premultiply(p.matrix); }
      if (style === 'box') a.start.set(BOX.x, BOX.size * 0.8, BOX.z);
      else if (style === 'fly') a.start.copy(a.pos).applyMatrix4(m).add(new THREE.Vector3(a.side * 1.5, 0.35, 0.5));
      else if (style === 'grow') { a.start.copy(a.pos).applyMatrix4(m); a.start.y = 0; } // the floor below it
      a.start.applyMatrix4(m.invert());
    }
  };
  const pose = (a: Actor, e: number, dur: number) => {
    const k = clamp01(e / dur);
    let sx = 1, sy = 1, ry = 0, rz = 0;
    a.obj.position.copy(a.pos);
    if (k >= 1) letters(a.obj)?.rest();
    if (e < 0) sx = sy = 0;
    else if (k < 1) switch (style) {
      // bursts out too big, hops, and settles
      case 'pop': {
        const f = (k - 0.35) / 0.65;
        sx = sy = f < 0 ? 1.28 * outCubic(k / 0.35) : 1 + 0.28 * Math.exp(-f * 5) * Math.cos(f * 11);
        a.obj.position.y += 0.13 * hill(k);
        break;
      }
      case 'fall': {
        const f = k / 0.55, land = (k - 0.55) / 0.45;
        a.obj.position.y += f < 1 ? 1.5 * (1 - f * f) : 0.07 * hill(land);
        const squash = f < 1 ? 0 : 0.2 * Math.exp(-land * 5) * Math.cos(land * 14);
        sx = 1 + squash * 0.6; sy = 1 - squash;
        rz = f < 1 ? a.side * 0.35 * (1 - f) : 0;
        break;
      }
      // pushes up through the floor in its own shape, turning; what stands there stretches at the end and springs back, its foot on the floor
      case 'grow': {
        const word = letters(a.obj);
        if (word) { word.rise(e, a.pos.y - a.start.y); break; } // one letter after another (lettering.ts)
        const stands = a.pos.y - a.start.y < 0.03, [speed, damping] = stands ? STANDS : FLOATS, x = spring(e, speed, damping), under = a.top - a.start.y + 0.01;
        if (stands && e > LANDED) { sy = 1 + (x - 1) * 1.15; sx = 1 / Math.sqrt(sy); }
        else { a.obj.position.y -= under * (1 - x); sx = sy = 0.8 + 0.2 * x; }
        ry = a.side * (stands ? 0.5 : 0.3) * (1 - x);
        rz = a.side * 0.05 * (1 - x);
        break;
      }
      case 'spin': sx = sy = outBack(k); ry = (1 - outCubic(k)) * PI * 5 * a.side; a.obj.position.y += 0.22 * hill(k); break;
      case 'fly': { const f = outCubic(k); a.obj.position.lerpVectors(a.start, a.pos, f); a.obj.position.y += 0.28 * hill(f); sx = sy = 0.3 + 0.7 * clamp01(k * 2); rz = -a.side * 0.7 * (1 - f); ry = a.side * PI * 2 * (1 - f); break; }
      case 'box': { const f = 1 - (1 - k) ** 2; a.obj.position.lerpVectors(a.start, a.pos, f); a.obj.position.y += 0.5 * hill(f * 0.98); sx = sy = 0.08 + 0.92 * outBack(clamp01(k * 1.1)); ry = a.side * PI * 2 * (1 - f); break; }
    }
    a.obj.rotation.y = a.ry + ry;
    a.obj.rotation.z = a.rz + rz;
    a.obj.scale.set(a.scale.x * sx, a.scale.y * sy, a.scale.z * sx).clampScalar(0.0001, 100);
  };
  return {
    add(obj: THREE.Object3D, delay: number, there = false) {
      actors.push({ obj, there, delay, pos: obj.position.clone(), ry: obj.rotation.y, rz: obj.rotation.z, scale: obj.scale.clone(), start: new THREE.Vector3(), side: actors.length % 2 ? 1 : -1, top: letters(obj) ? 0 : new THREE.Box3().setFromObject(obj).max.y });
      if (!there) obj.scale.setScalar(0.0001);
    },
    replay(next: Enter = style) { for (const a of actors) a.there = false; style = next; begun = null; settled = false; hide(); },
    /** which way an odd one out comes in; objects with one entrance each would all come from the left */
    side(s: number) { for (const a of actors) a.side = s; },
    update(t: number) {
      if (settled) return;
      if (begun === null) { begun = t; prepare(); }
      const { dur, gap, from } = TIMING[style], e = still() ? Infinity : t - begun - from;
      settled = true;
      for (const a of actors) if (!a.there) { const own = e - a.delay * gap; if (own < dur) settled = false; pose(a, own, dur); }
    },
  };
}

// ---------- effects
interface Effect { object: THREE.Object3D; /** seconds since the start, and seconds on the clock */ update(since: number, t: number): void }
const PARTY = ['#ffd34d', '#ffffff', '#7ad3ff', '#ff8fb4', '#6fd79a'];

function heartShape(r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(-r * 1.5, -r * 0.05, -r * 0.95, r * 1.05, 0, r * 0.42);
  s.bezierCurveTo(r * 0.95, r * 1.05, r * 1.5, -r * 0.05, 0, -r);
  return s;
}
const flat = (shape: THREE.Shape) => new THREE.ShapeGeometry(shape, 6);
const solid = (shape: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: depth * 0.3, bevelThickness: depth * 0.3, bevelSegments: 2, curveSegments: 8 });

/** Many small pieces of one shape, placed one by one each frame. */
function pieces(geo: THREE.BufferGeometry, colors: THREE.ColorRepresentation[], count: number, set: (o: THREE.Object3D, i: number, since: number, t: number) => void, lit = false): Effect {
  const mat = lit ? new THREE.MeshStandardMaterial({ roughness: 0.35, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.userData.noShadow = true;
  const c = new THREE.Color(), o = new THREE.Object3D();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, c.set(colors[i % colors.length]));
  return {
    object: mesh,
    update(since, t) {
      for (let i = 0; i < count; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); set(o, i, since, t); if (o.scale.x < 0.0001) o.scale.setScalar(0.0001); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
/** the same "random" numbers for the same piece */
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const BURST: Record<Exclude<Burst, 'none'>, (theme: string) => Effect> = {
  // two party poppers from the front corners
  cracker: (theme) => pieces(new THREE.PlaneGeometry(0.02, 0.013), [theme, ...PARTY], 220, (o, i, s) => {
    const side = i % 2 ? 1 : -1, power = 2.1 + rnd(i, 1) * 2.3, up = 1.0 + rnd(i, 2) * 0.42, turn = (rnd(i, 3) - 0.5) * 1.1;
    const drag = 2.6, go = (1 - Math.exp(-drag * s)) / drag, life = 3.2 + rnd(i, 4) * 1.4;
    if (s < 0 || s > life) return void o.scale.setScalar(0);
    o.position.set(side * 0.62 - side * Math.cos(up) * power * go, Math.max(0.004, 0.02 + Math.sin(up) * power * go - 0.42 * (s - go)), 0.42 - Math.sin(turn) * power * 0.5 * go - 0.12 * go * power);
    const spin = o.position.y > 0.005 ? s : 0;
    o.position.x += 0.03 * Math.sin(s * 3 + i) * Math.min(1, s);
    o.rotation.set(o.position.y > 0.005 ? spin * (4 + rnd(i, 5) * 6) : PI / 2, spin * 3, i);
    o.scale.setScalar(Math.min(1, s * 12) * clamp01((life - s) * 3));
  }),
  // five fireworks, one after another
  firework: (theme) => pieces(new THREE.OctahedronGeometry(0.0135), ['#ffd34d', theme, '#ffffff', '#7ad3ff', '#ff8fb4'].flatMap((c) => Array<string>(64).fill(c)), 320, (o, i, s) => {
    const n = Math.floor(i / 64), j = i % 64, e = s - n * 0.42;
    const cx = [0.05, -0.42, 0.44, -0.2, 0.3][n], cy = [0.84, 0.6, 0.66, 0.9, 0.82][n], cz = -0.32;
    if (e < -0.35 || e > 1.6) return void o.scale.setScalar(0);
    if (e < 0) { const f = 1 + e / 0.35; o.position.set(cx, cy * outCubic(f), cz); return void o.scale.setScalar(j < 6 ? 0.8 - j * 0.1 : 0); }
    const y = 1 - (2 * (j + 0.5)) / 64, r = Math.sqrt(1 - y * y), a = j * 2.39996, go = (0.27 + (j % 2) * 0.07) * (1 - Math.exp(-4.2 * e));
    o.position.set(cx + Math.cos(a) * r * go, cy + y * go - 0.13 * e * e, cz + Math.sin(a) * r * go);
    o.scale.setScalar(1.15 * clamp01((1.6 - e) * 1.4) * (0.75 + 0.25 * Math.sin(e * 30 + j)));
  }),
  heart: (theme) => pieces(solid(heartShape(0.026), 0.012), [theme, '#ff8fb4', '#ff5d7d', '#ffffff'], 34, (o, i, s) => {
    const e = s - rnd(i, 1) * 0.9, life = 2 + rnd(i, 2);
    if (e < 0 || e > life) return void o.scale.setScalar(0);
    const a = rnd(i, 3) * PI * 2, r = 0.12 + 0.5 * outCubic(clamp01(e / 1.4)) * (0.4 + rnd(i, 4) * 0.7);
    o.position.set(Math.cos(a) * r + 0.03 * Math.sin(e * 3 + i), 0.12 + e * (0.32 + rnd(i, 5) * 0.2), Math.sin(a) * r * 0.55 + 0.1);
    o.rotation.set(0, Math.sin(e * 2.2 + i) * 0.8, Math.sin(e * 2 + i) * 0.25);
    o.scale.setScalar((0.7 + rnd(i, 6) * 0.9) * outBack(clamp01(e * 3)) * clamp01((life - e) * 2.5));
  }, true),
  // a ring of light runs over the floor while glitter spirals up
  magic: (theme) => {
    const g = new THREE.Group();
    const rings = [0, 1, 2].map((n) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72), new THREE.MeshBasicMaterial({ color: n === 1 ? theme : '#ffd34d', transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = 0.006 + n * 0.001; m.userData.noShadow = true; g.add(m); return m; });
    const glitter = pieces(flat(starShape(0.016, 0.006, 4)), ['#ffd34d', '#fff3c0', '#ffffff', theme], 130, (o, i, s, t) => {
      const e = s - (i / 130) * 1.1, life = 1.5;
      if (e < 0 || e > life) return void o.scale.setScalar(0);
      const a = i * 0.42 + e * 3.4, r = 0.62 - e * 0.18;
      o.position.set(Math.cos(a) * r, 0.02 + e * (0.5 + rnd(i, 1) * 0.35), Math.sin(a) * r * 0.8);
      o.rotation.z = t * 2 + i;
      o.scale.setScalar((0.5 + rnd(i, 2)) * hill(e / life) * 1.3);
    });
    g.add(glitter.object);
    return { object: g, update(s, t) { rings.forEach((m, n) => { const e = (s - n * 0.22) / 1.1; m.visible = e > 0 && e < 1; m.scale.setScalar(0.05 + 0.95 * outCubic(clamp01(e))); (m.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - clamp01(e)); }); glitter.update(s, t); } };
  },
};

const SPACE = [1.4, 1.05, 1.0];
/** pieces that keep falling through the space, each at its own pace */
const falling = (geo: THREE.BufferGeometry, colors: THREE.ColorRepresentation[], count: number, speed: number, sway: number, turn: (o: THREE.Object3D, i: number, t: number) => void) =>
  pieces(geo, colors, count, (o, i, _s, t) => {
    const f = (rnd(i, 1) + (t * speed * (0.7 + rnd(i, 2) * 0.6)) / SPACE[1]) % 1;
    o.position.set((rnd(i, 3) - 0.5) * SPACE[0] + sway * Math.sin(t * 1.2 + i), (1 - f) * SPACE[1], (rnd(i, 4) - 0.5) * SPACE[2] + sway * 0.6 * Math.cos(t * 0.9 + i * 2));
    turn(o, i, t);
    o.scale.multiplyScalar(clamp01(f * 8) * clamp01((1 - f) * 8)); // no popping at the top and on the floor
  });
const AIR: Record<Exclude<Air, 'none'>, (theme: string) => Effect> = {
  snow: () => falling(new THREE.IcosahedronGeometry(0.0055), ['#ffffff', '#eef6ff'], 200, 0.075, 0.035, (o, i) => { o.scale.setScalar(0.55 + rnd(i, 5) * 0.75); }),
  confetti: (theme) => falling(new THREE.PlaneGeometry(0.018, 0.012), [theme, ...PARTY], 130, 0.13, 0.04, (o, i, t) => { o.rotation.set(t * (1.5 + rnd(i, 5) * 2) + i, t * 1.3 + i, i); }),
  heart: (theme) => falling(flat(heartShape(0.014)), [theme, '#ff8fb4', '#ffffff', '#ff5d7d'], 60, 0.08, 0.05, (o, i, t) => { o.rotation.set(0.2, Math.sin(t * 1.4 + i) * 0.9, Math.sin(t + i) * 0.4); o.scale.setScalar(0.7 + rnd(i, 5) * 0.7); }),
  petal: () => {
    const p = new THREE.Shape(); // round, with a small notch at the tip
    p.moveTo(0, -0.011); p.bezierCurveTo(0.012, -0.006, 0.012, 0.009, 0.003, 0.0115); p.lineTo(0, 0.0085); p.lineTo(-0.003, 0.0115); p.bezierCurveTo(-0.012, 0.009, -0.012, -0.006, 0, -0.011);
    return falling(flat(p), ['#ffffff', '#f2567f', '#fff3f6', '#ff7fa0'], 110, 0.07, 0.07, (o, i, t) => { o.rotation.set(t * (0.7 + rnd(i, 5)) + i, Math.sin(t * 1.1 + i) * 1.2, t * 0.6 + i); o.scale.setScalar(0.75 + rnd(i, 6) * 0.6); });
  },
  // stars stay where they are and twinkle
  star: () => pieces(flat(starShape(0.021, 0.0068, 4)), ['#ffd34d', '#ffffff', '#ffe9a0'], 120, (o, i, _s, t) => {
    o.position.set((rnd(i, 3) - 0.5) * SPACE[0], 0.12 + rnd(i, 1) * 0.95, (rnd(i, 4) - 0.5) * SPACE[2] + 0.015 * Math.sin(t + i));
    o.scale.setScalar((0.5 + rnd(i, 5) * 0.8) * Math.max(0, Math.sin(t * (0.9 + rnd(i, 6) * 0.9) + i * 1.7)));
  }),
};

/** The big present the objects jump out of. It is gone again when they have landed. */
function giftBox(theme: string): Effect {
  const S = BOX.size, white = new THREE.Color(theme).getHSL({ h: 0, s: 0, l: 0 }).l > 0.85, ribbon = white ? '#d8303f' : '#ffffff';
  const body = new Kit(), lid = new Kit();
  const t = 0.012;
  // open at the top: four walls and a bottom
  body.box(S, t, S, theme, { p: [0, t / 2, 0] });
  for (const s of [-1, 1]) body.box(S, S * 0.8, t, theme, { p: [0, S * 0.4, s * (S - t) / 2] }).box(t, S * 0.8, S, theme, { p: [s * (S - t) / 2, S * 0.4, 0] })
    .box(S * 0.16, S * 0.8, 0.004, ribbon, { p: [0, S * 0.4, s * (S / 2 + 0.002)] }, 0.001).box(0.004, S * 0.8, S * 0.16, ribbon, { p: [s * (S / 2 + 0.002), S * 0.4, 0] }, 0.001);
  lid.box(S * 1.08, S * 0.2, S * 1.08, theme, { p: [0, S * 0.1, 0] }).box(S * 0.16, S * 0.205, S * 1.095, ribbon, { p: [0, S * 0.1, 0] }, 0.002).box(S * 1.095, S * 0.205, S * 0.16, ribbon, { p: [0, S * 0.1, 0] }, 0.002);
  for (const s of [-1, 1]) lid.ball(S * 0.16, ribbon, { p: [s * S * 0.15, S * 0.29, 0], s: [1, 0.62, 0.42], r: [0, 0, s * 0.35], f: 'gloss' });
  lid.ball(S * 0.07, ribbon, { p: [0, S * 0.28, 0], f: 'gloss' });
  const g = new THREE.Group(), b = body.done(), l = lid.done();
  g.add(b, l);
  g.position.set(BOX.x, 0, BOX.z);
  return {
    object: g,
    update(s) {
      const away = clamp01((s - BOX.opens - 1.1) / 0.4);
      g.visible = s >= 0 && away < 1 && !still();
      if (!g.visible) return;
      const f = clamp01(s / 0.35), wait = clamp01((s - 0.55) / 0.55), open = s - BOX.opens;
      g.position.y = 1.2 * (1 - f * f) + (s > 0.35 ? 0.05 * hill((s - 0.35) / 0.2) : 0);
      // it trembles harder and harder, then bursts open
      const shake = open < 0 ? wait * wait : 0;
      g.rotation.set(0, 0.35 + 0.1 * shake * Math.sin(s * 38), 0.09 * shake * Math.sin(s * 47));
      const swell = open < 0 ? 1 - 0.1 * shake : 1 + 0.2 * Math.exp(-open * 7) * Math.cos(open * 20);
      const k = 1 - away * away;
      g.scale.set(k * (2 - swell), k * swell, k * (2 - swell)).clampScalar(0.0001, 10);
      const o = Math.max(0, open);
      l.position.set(-0.55 * o, S * 0.8 + 2.3 * o - 3.4 * o * o, -0.35 * o);
      l.rotation.set(-o * 5, 0, o * 4);
      l.visible = l.position.y > -0.05;
    },
  };
}

/** Where something comes up through the floor, how wide it is, and when. */
export interface Spot { x: number; z: number; r: number; delay: number }

let swell: THREE.Texture | null = null;
/** A ring that stands out from the floor: only the light on one side and the shade on the other, like the buttons. */
function swelling() {
  if (swell) return swell;
  const n = 192, d = new Uint8ClampedArray(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 2 - 1, y = ((j + 0.5) / n) * 2 - 1, r = Math.hypot(x, y) || 1, u = (r - 0.66) / 0.15;
    const slope = u * Math.exp(-u * u) * 2.33 * ((x * -0.62 + y * 0.78) / r), k = (j * n + i) * 4; // lit from the front left, as everything is
    d.set(slope > 0 ? [255, 255, 255, slope * 255] : [70, 52, 120, -slope * 120], k);
  }
  const c = document.createElement('canvas'); c.width = c.height = n;
  c.getContext('2d')!.putImageData(new ImageData(d, n, n), 0, 0);
  swell = new THREE.CanvasTexture(c); swell.colorSpace = THREE.SRGBColorSpace;
  return swell;
}
const SPOTS = 24, CRUMBS = 9;
/** What the floor does when things grow out of it: it swells and settles again, and crumbs of light hop away. Until they have come up,
 *  what is still below it is hidden (in AR there is no floor to do that). */
function ground(theme: string, spots: () => Spot[]): Effect {
  const g = new THREE.Group(), { gap, from, dur } = TIMING.grow;
  const cover = new THREE.Mesh(new THREE.CircleGeometry(2.5, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
  cover.position.y = -0.004; cover.renderOrder = -1; cover.userData.noShadow = true;
  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2);
  const rings = Array.from({ length: SPOTS }, (_, i) => { const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: swelling(), transparent: true, depthWrite: false })); m.position.y = 0.001 + i * 0.00005; m.userData.noShadow = true; return m; });
  const crumbs = pieces(new THREE.IcosahedronGeometry(0.0085, 1), ['#ffffff', theme, '#ffffff', '#ffd34d'], SPOTS * CRUMBS, (o, i, s) => {
    const at = list[Math.floor(i / CRUMBS)], e = at ? s - from - at.delay * gap - 0.05 - rnd(i, 1) * 0.12 : -1, life = 0.5 + rnd(i, 2) * 0.3;
    if (e < 0 || e > life) return void o.scale.setScalar(0);
    const a = ((i % CRUMBS) + rnd(i, 3) * 0.7) / CRUMBS * PI * 2, out = at.r * 0.75 + (0.05 + rnd(i, 4) * 0.09) * outCubic(e / life);
    o.position.set(at.x + Math.cos(a) * out, 0.006 + (0.05 + rnd(i, 5) * 0.09) * hill(e / life), at.z + Math.sin(a) * out);
    o.scale.setScalar((0.55 + rnd(i, 6) * 0.75) * clamp01(e * 14) * clamp01((life - e) * 7));
  });
  let list: Spot[] = [];
  g.add(cover, ...rings, crumbs.object);
  return {
    object: g,
    update(s, t) {
      g.visible = s < from + dur + 2 && !still();
      if (!g.visible) return;
      list = spots();
      rings.forEach((m, i) => {
        const at = list[i], e = at ? s - at.delay * gap : -1, k = clamp01(e / 1.05);
        m.visible = e > 0 && k < 1;
        if (!m.visible) return;
        m.position.x = at.x; m.position.z = at.z;
        m.scale.setScalar((at.r + 0.02) * (0.7 + 1.35 * outCubic(k)));
        m.material.opacity = clamp01(e / 0.14) * (1 - k) ** 1.4;
      });
      crumbs.update(s, t);
    },
  };
}

export class Effects {
  readonly root = new THREE.Group();
  private box: Effect | null = null;
  private burst: Effect | null = null;
  private air: Effect | null = null;
  private ground: Effect | null = null;
  private start: number | null = null;
  /** called with what was just built (shadows) */
  onBuilt?: (o: THREE.Object3D) => void;

  /** @param spots where the objects come up, if they grow out of the floor */
  constructor(public motion: Motion, private theme: string, private spots: () => Spot[]) { this.build(); }

  set(motion: Motion, theme: string) {
    if (motion.enter === this.motion.enter && motion.burst === this.motion.burst && motion.air === this.motion.air && theme === this.theme) return;
    this.motion = motion;
    this.theme = theme;
    this.clear();
    this.build();
  }
  private build() {
    const { enter, burst, air } = this.motion;
    this.box = enter === 'box' ? giftBox(this.theme) : null;
    this.burst = burst === 'none' ? null : BURST[burst](this.theme);
    this.air = air === 'none' ? null : AIR[air](this.theme);
    this.ground = enter === 'grow' ? ground(this.theme, this.spots) : null;
    for (const e of [this.box, this.burst, this.air, this.ground]) if (e) this.root.add(e.object);
    if (this.box) this.onBuilt?.(this.box.object);
  }
  private clear() {
    this.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (m.material as THREE.Material).dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); });
    this.root.clear();
  }
  replay() { this.start = null; }
  update(t: number) {
    this.start ??= t;
    const s = t - this.start;
    this.box?.update(s, t);
    this.ground?.update(s, t);
    if (this.burst) { this.burst.object.visible = !still(); this.burst.update(s - TIMING[this.motion.enter].burst, t); }
    if (this.air) { this.air.object.visible = !still(); this.air.update(s, t); }
  }
  dispose() { this.clear(); }
}
