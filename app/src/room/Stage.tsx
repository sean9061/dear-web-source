// The stage at the top of each page: a colored wall and a floor that continues into the page.
// Words stand on the floor as solid letters. They fall into place once, and hop when touched.
// With `envelope`, an envelope floats there instead of words; `pull` opens it as far as the finger has moved.
import { getFile } from '@/lib/load';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import * as THREE from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { loadFont } from '@/three/text';
import { ENVELOPE_W, makeEnvelope } from './envelope';

const RED = '#d62f2a';
const WHITE = '#ffffff';

// The camera never moves, so the line where wall meets floor is at a fixed height and CSS can paint the wall.
const FOV = 26, CAM_Y = 1.9, CAM_Z = 7.5, LOOK_Y = 1.15, WALL_Z = -0.7;
const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const HORIZON = 0.5 + Math.tan(Math.atan(CAM_Y / (CAM_Z - WALL_Z)) - Math.atan((CAM_Y - LOOK_Y) / CAM_Z)) / tanHalf / 2;
const VISIBLE_H = 2 * Math.hypot(CAM_Z, CAM_Y - LOOK_Y) * tanHalf;

let displayFont: Promise<Font> | null = null;
const loadDisplayFont = () => (displayFont ??= getFile<FontData>('/glyphs-stage/font.json').then((j) => new Font(j)).catch((e) => { displayFont = null; throw e; }));

export interface StageProps {
  wall: string;
  /** one string per row, top row first */
  lines: string[];
  /** `greeting`: our own words (LINE Seed). `name`: what a sender typed (the same letters as in AR). */
  font?: 'greeting' | 'name';
  /** `tied`: with the cords of New Year */
  envelope?: { to: string; from: string; open: boolean; tied?: boolean };
  ref?: Ref<StageHandle>;
  className?: string;
  children?: React.ReactNode;
}

export interface StageHandle { /** 0 = closed, 1 = the letter is out. `glide`: move there by itself instead of at once */ pull(k: number, glide?: boolean): void }

interface Letter { mesh: THREE.Mesh; x: number; y: number; delay: number; tilt: number; start: number; hop: number }

const bounce = (t: number, h: number, d: number) => (t <= 0 || t >= d ? 0 : 4 * h * (t / d) * (1 - t / d));

export default function Stage({ wall, lines, font = 'greeting', envelope, ref, className = '', children }: StageProps) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof createStage> | null>(null);
  useImperativeHandle(ref, () => ({ pull: (k, glide) => api.current?.pull(k, glide) }), []);

  useEffect(() => {
    try { api.current = createStage(box.current!); } catch { return; } // no WebGL: the wall alone is fine
    return () => { api.current?.dispose(); api.current = null; };
  }, []);
  const text = lines.join('\n');
  useEffect(() => { api.current?.setWords(text ? text.split('\n') : [], font); }, [text, font]);
  const { to, from, open, tied } = envelope ?? {};
  useEffect(() => { api.current?.setEnvelope(to === undefined ? null : { to, from: from ?? '', tied }); }, [to, from, tied]);
  useEffect(() => { api.current?.pull(open ? 1 : 0, true); }, [open]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div className="absolute inset-x-0 top-0 transition-colors duration-500" style={{ height: `${HORIZON * 100}%`, background: wall }} />
      <div ref={box} className="absolute inset-0" role={text || envelope ? 'img' : undefined} aria-label={envelope ? (envelope.to ? `${envelope.to}への封筒` : '封筒') : text ? lines.join('') : undefined} />
      {children}
    </div>
  );
}

function createStage(el: HTMLElement) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
  el.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 30);
  camera.position.set(0, CAM_Y, CAM_Z);
  camera.lookAt(0, LOOK_Y, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#ffdcd4', 2.1));
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.position.set(-3.2, 6, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.001;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3, near: 1, far: 18 });
  scene.add(sun);
  const shade = (w: number, h: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShadowMaterial({ color: '#2a1f5a', opacity: 0.2 })); m.receiveShadow = true; scene.add(m); return m; };
  shade(30, 10).position.set(0, 5, WALL_Z);
  const floor = shade(30, 6);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = WALL_Z + 3;

  const face = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.6 });
  const side = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.55 });
  let letters: Letter[] = [];
  let env: ReturnType<typeof makeEnvelope> | null = null;
  let pulled = 0, pullTo = 0, last = 0;
  let words: [string[], 'greeting' | 'name'] = [[], 'greeting'];
  let job = 0, frame = 0, disposed = false;

  const now = () => performance.now() / 1000;
  const wake = () => { if (!frame && !disposed) frame = requestAnimationFrame(tick); };

  function tick() {
    frame = 0;
    const t = now();
    let busy = false;
    if (env) {
      const dt = Math.min(0.05, t - last);
      const step = pullTo - pulled;
      pulled = still ? pullTo : Math.abs(step) < 0.002 ? pullTo : pulled + step * Math.min(1, dt * 7);
      env.pose(pulled, still ? null : t, Math.min(0.92, (VISIBLE_H * camera.aspect * 0.7) / ENVELOPE_W));
      busy = !still; // it keeps floating
    }
    last = t;
    for (const l of letters) {
      const e = t - l.start - l.delay;
      const m = l.mesh;
      m.visible = still || e >= 0;
      let y = l.y, rz = 0, ry = 0;
      if (!still && e < 1) {
        busy = true;
        const f = Math.max(0, e) / 0.42;
        if (f < 1) { y += 4.2 * (1 - f * f); rz = l.tilt * (1 - f); } else { y += bounce(e - 0.42, 0.2, 0.3) + bounce(e - 0.72, 0.05, 0.16); rz = -l.tilt * 0.25 * Math.max(0, 1 - (e - 0.42) / 0.3) * Math.sin(((e - 0.42) / 0.3) * Math.PI); }
      }
      if (l.hop) {
        const h = t - l.hop;
        if (h < 0.9 && !still) { busy = true; y += bounce(h, 0.75, 0.55) + bounce(h - 0.55, 0.12, 0.24); const p = Math.min(1, h / 0.55); ry = Math.PI * 2 * (1 - (1 - p) ** 2); } else l.hop = 0;
      }
      m.position.set(l.x, y, 0);
      m.rotation.set(0, ry, rz);
    }
    renderer.render(scene, camera);
    if (busy) wake();
  }

  const clear = () => { for (const l of letters) { scene.remove(l.mesh); l.mesh.geometry.dispose(); } letters = []; };

  async function build(drop: boolean) {
    const id = ++job;
    const [rows, kind] = words;
    const f = rows.length ? await (kind === 'name' ? loadFont(rows.join('')) : loadDisplayFont()).catch(() => null) : null;
    if (id !== job || disposed) return;
    clear();
    if (f) {
      letters = layout(f, rows, kind, VISIBLE_H * camera.aspect, 2.2, [face, side]);
      const start = drop ? now() : -10;
      for (const l of letters) { l.start = start; scene.add(l.mesh); }
    }
    wake();
  }

  let width = 0;
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (width && width !== w) build(false);
    width = w;
    wake();
  });
  ro.observe(el);
  camera.aspect = (el.clientWidth || 1) / (el.clientHeight || 1);

  const ray = new THREE.Raycaster();
  const hit = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const o = ray.intersectObjects(letters.map((l) => l.mesh))[0]?.object;
    return letters.find((l) => l.mesh === o);
  };
  const click = (e: MouseEvent) => {
    const h = hit(e);
    if (h && !h.hop) { h.hop = now(); wake(); }
  };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : ''; };
  canvas.addEventListener('click', click);
  canvas.addEventListener('pointermove', move);

  return {
    setWords(...w: typeof words) { words = w; build(true); },
    setEnvelope(e: { to: string; from: string; tied?: boolean } | null) {
      if (env) { scene.remove(env.root); env.dispose(); env = null; }
      if (e) { env = makeEnvelope(e.to, e.from, wake, e.tied); scene.add(env.root); }
      wake();
    },
    pull(k: number, glide = false) { pullTo = k; if (!glide) pulled = k; wake(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      clear();
      env?.dispose();
      for (const m of [face, side]) m.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/** Rows set to one common width, each letter standing on the floor or on the row below it. */
function layout(font: Font, rows: string[], kind: 'greeting' | 'name', viewW: number, maxH: number, mats: THREE.Material[]): Letter[] {
  const targetW = Math.min(viewW * 0.84, 5.4);
  const GAP = 0.07, ROW_GAP = 0.06;
  const built = rows.map((row) => {
    const chars = [...row].filter((c) => c.trim());
    const items = chars.map((c) => {
      const geo = new TextGeometry(c, { font, size: 1, depth: 0.26, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments: 3 });
      geo.computeBoundingBox();
      return { geo, b: geo.boundingBox! };
    }).filter((i) => Number.isFinite(i.b.min.x));
    const low = Math.min(...items.map((i) => i.b.min.y)), high = Math.max(...items.map((i) => i.b.max.y));
    const w = items.reduce((s, i) => s + i.b.max.x - i.b.min.x, 0) + GAP * Math.max(0, items.length - 1);
    return { items, low, h: high - low, w };
  }).filter((r) => r.items.length);
  let scales = built.map((r) => targetW / r.w);
  const total = built.reduce((s, r, i) => s + r.h * scales[i], 0) + ROW_GAP * (built.length - 1);
  if (total > maxH) scales = scales.map((s) => s * (maxH / total));

  const out: Letter[] = [];
  let floorY = 0, order = 0;
  for (let i = built.length - 1; i >= 0; i--) {
    const { items, low, h, w } = built[i], s = scales[i];
    let x = (-w * s) / 2;
    for (const { geo, b } of items) {
      const lw = (b.max.x - b.min.x) * s, lh = b.max.y - b.min.y;
      // our own words stand flat on the floor; a flat stroke like ー keeps its height in the line
      const rise = kind === 'name' || lh < h * 0.4 ? (b.min.y - low) * s : 0;
      geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -0.13).scale(s, s, Math.min(1.5, Math.max(0.8, s)));
      const mesh = new THREE.Mesh(geo, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      out.push({ mesh, x: x + lw / 2, y: floorY + rise, delay: order * 0.07, tilt: (order % 2 ? 1 : -1) * (0.25 + 0.12 * (order % 3)), start: 0, hop: 0 });
      x += lw + GAP * s;
      order++;
    }
    floorY += h * s + ROW_GAP;
  }
  return out;
}
