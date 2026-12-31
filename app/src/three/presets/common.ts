// Shared parts for presets: materials, the floating photo, lights.
import * as THREE from 'three';
import type { Item } from '@shared/items';
import { called, type Lettering } from '@shared/lettering';
import { letteringOf, type Line } from '../lettering';
import { loadFont } from '../text';
import type { Motion } from '@shared/motion';
import type { Effects } from '../motion';
import type { Arrangement } from '../arrangement';

export interface PresetContent {
  title: string;
  recipientName: string;
  body: string;
  senderName: string;
  color: string;
  /** lines that only show what will stand there: half transparent */
  samples?: Line[];
  /** the sender's photos; an item's `p` is the place in this list */
  photoUrls?: string[];
  /** the sender's arrangement, for presets that can be rearranged */
  items?: Item[] | null;
  /** how the letters look; the plain ones if not given */
  lettering?: Lettering | null;
  /** how it makes its entrance; the preset's own if not given */
  motion?: Motion | null;
}

export interface BuiltPreset {
  root: THREE.Group;
  /** presets made of movable items */
  arrange?: Arrangement;
  /** new words, photo, color or entrance without starting over; false when it has to be built again */
  setContent(c: PresetContent): Promise<boolean>;
  effects: Effects;
  /** call every frame with seconds */
  update(t: number): void;
  /** play the entrance animation again (R-06) */
  replay(): void;
  dispose(): void;
}

export const std = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

/** Stands in for a photo that is not chosen yet or cannot be loaded. */
function placeholderPhoto(color: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffe08a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath(); g.arc(128, 110, 50, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(128, 230, 85, 60, 0, Math.PI, 0); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Instead of an address: where a photo will be. */
export const SAMPLE_PHOTO = 'sample';
export function loadPhoto(src: string, color: string): Promise<THREE.Texture> {
  if (src === SAMPLE_PHOTO) return Promise.resolve(placeholderPhoto(color));
  return new Promise((resolve) => {
    let stand: THREE.Texture | null = null; // shown after 8 seconds; the photo takes its place when it does come
    const wait = () => { stand ??= placeholderPhoto(color); resolve(stand); };
    const timer = setTimeout(wait, 8000);
    const ask = (left: number) => new THREE.TextureLoader().load(src, (t) => {
      clearTimeout(timer);
      if (stand) { stand.dispose(); stand.image = t.image; stand.needsUpdate = true; return; } // disposed first: the size on the GPU is fixed
      t.colorSpace = THREE.SRGBColorSpace;
      resolve(t);
    }, undefined, () => { if (left) setTimeout(() => ask(left - 1), 3000); else { clearTimeout(timer); wait(); } });
    ask(src.startsWith('blob:') ? 0 : 4);
  });
}

/** The typeface with all characters a message may draw, in one go. */
export const contentFont = (c: PresetContent) => { const l = letteringOf(c); return loadFont(`${l.title}${called(c.recipientName, l)}${c.body}from ${c.senderName}より?`, l.font); };

/** A photo hanging in the air (feet at y = 0): a white print with round corners, never quite still. */
export function floatingPhoto(tex: THREE.Texture, nth: number) {
  const SIDE = 0.26, EDGE = 0.011, group = new THREE.Group(), print = new THREE.Group();
  const square = (side: number, r: number) => {
    const h = side / 2, s = new THREE.Shape();
    s.moveTo(-h + r, -h).lineTo(h - r, -h).absarc(h - r, -h + r, r, -Math.PI / 2, 0).lineTo(h, h - r).absarc(h - r, h - r, r, 0, Math.PI / 2);
    s.lineTo(-h + r, h).absarc(-h + r, h - r, r, Math.PI / 2, Math.PI).lineTo(-h, -h + r).absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
    return s;
  };
  const card = new THREE.Mesh(new THREE.ExtrudeGeometry(square(SIDE - 0.004, 0.026), { depth: 0.006, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 3, curveSegments: 10 }), std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.12 }));
  const inner = SIDE - EDGE * 2, geo = new THREE.ShapeGeometry(square(inner, 0.018), 10), at = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / inner + 0.5, at.getY(i) / inner + 0.5);
  const picture = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
  picture.position.z = 0.0086;
  print.add(card, picture);
  group.add(print);
  const lean = [0.05, -0.06, 0.03][nth] ?? 0, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const update = (t: number) => {
    const w = calm.matches ? 0 : t * 1.3 + nth * 2.1;
    print.position.y = SIDE / 2 + 0.008 * Math.sin(w);
    print.rotation.set(0, 0.07 * Math.sin(w * 0.6), lean + 0.025 * Math.sin(w * 0.8));
  };
  update(0);
  return { group, update };
}

export function addLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#886666', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(0.6, 1.5, 1.0);
  scene.add(sun);
}

/** How everything is lit where the message stands, in the 3D view (room.ts) and in AR: from the front left, a little above the one who looks. */
export const SUN = { at: [-0.7, 1.9, 1.7], power: 2.6 } as const;

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    m.customDepthMaterial?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose(); }
  });
}
