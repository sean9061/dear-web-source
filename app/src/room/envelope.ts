// The envelope on the recipient's first screen. It floats; pulling it up (0–1) lifts the flap and draws the letter out.
import * as THREE from 'three';
import { drawWord, whenMark } from '@/lib/brand';
import { MARK_TILE, WORD } from '@/lib/logo';

// the surface of the pages; the button of the logo closes it, so the logo needs no surface of its own. The link's picture shows the same envelope (scripts/build-cards.mjs).
const PAPER = '#eaebf8', INSIDE = '#cbc9e0', FLAP = '#f3f5ff';
const SEAL = 0.5;
export const ENVELOPE_W = 2.3;
const W = ENVELOPE_W, H = 1.5, NOTCH = 0.72;
const part = (k: number, from: number, to: number) => THREE.MathUtils.smoothstep(k, from, to);

function rounded(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = -w / 2;
  s.moveTo(x + r, 0).lineTo(x + w - r, 0).quadraticCurveTo(x + w, 0, x + w, r).lineTo(x + w, h - r).quadraticCurveTo(x + w, h, x + w - r, h).lineTo(x + r, h).quadraticCurveTo(x, h, x, h - r).lineTo(x, r).quadraticCurveTo(x, 0, x + r, 0);
  return s;
}

/** The face of the letter: the name of the service as its first word (DeAR さくらさん), from whom, small, and lines instead of the words (those come in the room). */
function letterFace(to: string, from: string) {
  const c = document.createElement('canvas'); c.width = 800; c.height = 520;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 800, 520);
  const write = (text: string, y: number, align: 'left' | 'right', room = 640) => {
    let size = 46;
    do { g.font = `700 ${size}px "LINE Seed JP", "Hiragino Sans", "Noto Sans JP", sans-serif`; size -= 3; } while (g.measureText(text).width > room && size > 18);
    g.fillStyle = '#272347'; g.textAlign = align; g.fillText(text, align === 'left' ? 728 - room : 728, y);
  };
  const w = drawWord(g, 72, 114, 46);
  if (to) write(to, 112, 'left', 656 - w - 22);
  g.fillStyle = '#dedcec';
  [600, 656, 480].forEach((w, i) => { g.beginPath(); g.roundRect(72, 182 + i * 62, w, 16, 8); g.fill(); });
  if (from) write(`${from}より`, 448, 'right');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** `redraw`: the logo has arrived */
export function makeEnvelope(to: string, from: string, redraw = () => {}) {
  const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, side: THREE.DoubleSide });
  const paper = mat(PAPER), inside = mat(INSIDE), flapMat = mat(FLAP), white = mat('#ffffff');
  const face = letterFace(to, from);
  const faceMat = new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 });
  const root = new THREE.Group();
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, z = 0) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.position.z = z; parent.add(o); return o; };
  const solid = (s: THREE.Shape, depth: number) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });

  add(root, solid(rounded(W, H, 0.09), 0.02), inside, -0.09);
  const letter = new THREE.Group();
  add(letter, solid(rounded(W * 0.88, H * 0.88, 0.05), 0.012), white);
  add(letter, new THREE.PlaneGeometry(W * 0.86, H * 0.84), faceMat, 0.028).position.y = H * 0.44;
  root.add(letter);
  // the pocket: cut in a V where the flap lies
  const p = new THREE.Shape();
  p.moveTo(-W / 2 + 0.09, 0).lineTo(W / 2 - 0.09, 0).quadraticCurveTo(W / 2, 0, W / 2, 0.09).lineTo(W / 2, H - 0.02).lineTo(0.1, H - NOTCH).quadraticCurveTo(0, H - NOTCH - 0.06, -0.1, H - NOTCH).lineTo(-W / 2, H - 0.02).lineTo(-W / 2, 0.09).quadraticCurveTo(-W / 2, 0, -W / 2 + 0.09, 0);
  add(root, solid(p, 0.02), paper, 0.07);
  const flap = new THREE.Group();
  const f = new THREE.Shape();
  f.moveTo(-W / 2, 0).lineTo(W / 2, 0).lineTo(0.12, -0.84).quadraticCurveTo(0, -0.92, -0.12, -0.84).lineTo(-W / 2, 0);
  add(flap, solid(f, 0.02), flapMat);
  const flat = (parent: THREE.Object3D, w: number, h: number, map: THREE.Texture, z: number) => {
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    o.position.z = z; parent.add(o);
    return o;
  };
  const mark = new THREE.Texture(), seal = flat(flap, SEAL / MARK_TILE, SEAL / MARK_TILE, mark, 0.06);
  seal.position.y = -0.72;
  seal.visible = false;
  whenMark((image) => { mark.image = image; mark.needsUpdate = true; redraw(); });
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.ceil((512 / WORD.box[2]) * WORD.box[3]);
  drawWord(c.getContext('2d')!, 0, c.height, c.height);
  const word = flat(root, 0.62, (0.62 * c.height) / c.width, new THREE.CanvasTexture(c), 0.106);
  word.position.y = 0.3;
  root.add(flap);

  return {
    root,
    /** k: how far it is pulled open. t: seconds, for the floating; null = hold still */
    pose(k: number, t: number | null, size: number) {
      const open = part(k, 0, 0.42), out = part(k, 0.3, 1);
      const calm = 1 - 0.6 * out, bob = t === null ? 0 : Math.sin(t * 1.7) * 0.07 * calm;
      root.scale.setScalar(size);
      root.position.set(0, 0.6 - 0.62 * out + bob, -0.1);
      root.rotation.set(t === null ? 0 : Math.sin(t * 1.1) * 0.03 * calm, t === null ? 0 : Math.sin(t * 0.8) * 0.13 * calm, t === null ? 0 : Math.sin(t * 1.3) * 0.022 * calm);
      flap.position.set(0, H, 0.115 - 0.2 * part(open, 0.45, 0.6));
      flap.rotation.x = -Math.PI * 0.985 * open;
      seal.visible = open < 0.5 && !!mark.image; // on the far side after that
      letter.position.set(0, 0.08 + H * 0.86 * out, 0.2 * part(k, 0.75, 1));
      letter.rotation.x = -0.07 * out;
    },
    dispose() { root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); for (const m of [paper, inside, flapMat, white, faceMat, seal.material, word.material]) m.dispose(); for (const t of [face, mark, word.material.map]) t?.dispose(); },
  };
}
