// The finishes all objects share, and a small kit for things made of simple solids (the box that everything springs out of,
// motion.ts). Solids with the same finish become one mesh with vertex colors.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
export type Finish = 'soft' | 'gloss' | 'glow' | 'glass';
export interface Put { p?: V3; r?: V3; s?: V3 | number; f?: Finish }

export const MATERIALS: Record<Finish, () => THREE.Material> = {
  soft: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
  gloss: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 }),
  glow: () => new THREE.MeshBasicMaterial({ vertexColors: true }),
  glass: () => new THREE.MeshStandardMaterial({ color: '#dff1ff', transparent: true, opacity: 0.24, roughness: 0.05, depthWrite: false }),
};

export class Kit {
  readonly group = new THREE.Group();
  private solids: Partial<Record<Finish, THREE.BufferGeometry[]>> = {};

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, { p = [0, 0, 0], r = [0, 0, 0], s = 1, f = 'soft' }: Put = {}) {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
    const scale = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale));
    const c = new THREE.Color(color), n = flat.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (this.solids[f] ??= []).push(flat);
    return this;
  }
  ball(r: number, c: THREE.ColorRepresentation, o?: Put) { const n = r < 0.01 ? 8 : r < 0.025 ? 12 : r < 0.05 ? 16 : 22; return this.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), c, o); }
  box(w: number, h: number, d: number, c: THREE.ColorRepresentation, o?: Put, round = 0.006) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), c, o); }
  done(): THREE.Group {
    for (const [f, list] of Object.entries(this.solids) as [Finish, THREE.BufferGeometry[]][]) {
      this.group.add(new THREE.Mesh(mergeGeometries(list), MATERIALS[f]()));
      for (const g of list) g.dispose();
    }
    return this.group;
  }
}

export function starShape(outer: number, inner: number, points = 5): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = Math.PI / 2 + (i * Math.PI) / points;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}
