// The objects modelled in Blender (models/, packed into public/models/ by scripts/build-models.mjs).
// A file holds the parts that move by name. Colors come with their shading baked in; where alpha is 0 the sender's color
// goes, where it is half a color that stands out from it (white, or red on white); red is how much light
// falls there and green how much paler than the color it is.
import { orFail } from '@/lib/load';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MATERIALS, type Finish } from './kit';
import { MOVES } from './moves';
import { isReal } from '@/look';
import { realMaterial } from './real';
export { look } from '@/look';

const ready = new Map<string, THREE.Group>(), asked = new Map<string, Promise<void>>();
let loader: GLTFLoader | null = null;
/** `small`: fewer triangles, for a crowd seen from afar. */
const file = (kind: string, small: boolean) => `/models/${isReal(kind) ? 'real/' : ''}${small ? 'small/' : ''}${kind}.glb`;

export const modelReady = (kind: string, small = false) => ready.has(file(kind, small));
/** Fetch what is still missing; tells which kinds did not come. A failure is not kept: the next call tries again. */
export async function loadModels(kinds: Iterable<string>, small = false): Promise<string[]> {
  const failed: string[] = [];
  await Promise.all([...new Set(kinds)].map((k) => {
    const url = file(k, small);
    let job = asked.get(url);
    if (!job) {
      loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      job = orFail(loader.loadAsync(url), 20_000, url).then((g) => { ready.set(url, g.scene); }, (e) => { asked.delete(url); throw e; });
      asked.set(url, job);
    }
    return job.catch(() => { failed.push(k); });
  }));
  return failed;
}

const toLinear = new Float32Array(256).map((_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

/** A new copy of a model that has been loaded. */
export function buildModel(kind: string, tint: string, small = false): { group: THREE.Group; update: (t: number) => void } {
  const group = ready.get(file(kind, small))!.clone(true), color = new THREE.Color(tint || '#ffffff'), accent = new THREE.Color(tint === '#f7f4ee' ? '#d8303f' : '#fbf9f5');
  // paler, but as lively as the color itself: white mixed into red would look dusty
  const paler = new Map<string, THREE.Color>(), hsl = { h: 0, s: 0, l: 0 };
  const pale = (c: THREE.Color, w: number) => {
    if (!w) return c;
    const key = c.getHex() + '/' + w, had = paler.get(key);
    if (had) return had;
    c.getHSL(hsl, THREE.SRGBColorSpace);
    const p = new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l + (1 - hsl.l) * (w / 255), THREE.SRGBColorSpace);
    paler.set(key, p);
    return p;
  };
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // every object has its own copy, because an object frees its geometry when it goes
    m.geometry = m.geometry.clone();
    if ((m.material as THREE.Material).name === 'real') { m.material = realMaterial(m.material as THREE.Material, color, accent); return; }
    const from = m.geometry.attributes.color, n = from.count, to = new Float32Array(n * 3), raw = from.array as Uint8Array, step = (from as unknown as THREE.InterleavedBufferAttribute).data?.stride ?? from.itemSize, at = (from as unknown as THREE.InterleavedBufferAttribute).offset ?? 0;
    for (let i = 0; i < n; i++) {
      const k = i * step + at;
      if (raw[k + 3] < 200) { const l = raw[k] / 255, c = pale(raw[k + 3] < 64 ? color : accent, raw[k + 1]); to[i * 3] = c.r * l; to[i * 3 + 1] = c.g * l; to[i * 3 + 2] = c.b * l; }
      else for (let c = 0; c < 3; c++) to[i * 3 + c] = toLinear[raw[k + c]];
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(to, 3));
    const finish = (m.material as THREE.Material).name as Finish;
    m.material = MATERIALS[finish]();
    if (finish === 'glass') m.userData.noShadow = true;
  });
  const moves = Object.entries(MOVES[kind] ?? {}).map(([name, move]) => [move, group.getObjectByName(name)] as const);
  return { group, update: (t) => { for (const [move, g] of moves) if (g) move(t, g); } };
}
