// The envelope on the recipient's first screen. It floats; pulling it up (0–1) lifts the flap and draws the letter out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

/** 水引 (New Year): five cords around the envelope, tied in a bow under the seal. The bow has its middle at 0, each half of the band its outer end. */
const CORDS = ['#d8321f', '#d8321f', '#e8b33c', '#fff6e4', '#d8321f'], CORD = 0.0165, KNOT = 0.78, END = W / 2 + 0.015;
function makeCord() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
  const tube = (points: THREE.Vector3[], color: string, steps: number) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, CORD, 8), c = new THREE.Color(color), n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return g;
  };
  const bow: THREE.BufferGeometry[] = [], band: Record<number, THREE.BufferGeometry[]> = { [-1]: [], 1: [] };
  CORDS.forEach((color, i) => {
    const d = (i - 2) * CORD * 2.02, R = 1 + (2 - i) * 0.115;
    for (const s of [-1, 1]) {
      band[s].push(tube([new THREE.Vector3(0, d, 0), new THREE.Vector3(-s * END, d, 0)], color, 1));
      bow.push(tube(Array.from({ length: 25 }, (_, k) => { // a loop, like a drop lying on its side
        const a = (k / 24) * Math.PI * 2, q = 0.5 - 0.5 * Math.cos(a);
        return new THREE.Vector3(s * (0.12 + 0.64 * q * R), 0.1 * q + 0.235 * R * Math.sin(a) * q ** 0.6, 0.155 + 0.05 * Math.sin(a / 2));
      }), color, 56));
      bow.push(tube([[0.12, -0.1, 0.15], [0.42, -0.2, 0.17], [0.68, -0.4, 0.15], [0.9, -0.5, 0.14]].map(([x, y, z]) => new THREE.Vector3(s * (x + 0.55 * d), y + 0.83 * d, z)), color, 20));
    }
  });
  const root = new THREE.Group();
  root.position.y = KNOT;
  const add = (parts: THREE.BufferGeometry[], x: number, z: number) => {
    const o = new THREE.Mesh(mergeGeometries(parts), mat);
    for (const p of parts) p.dispose();
    o.castShadow = o.receiveShadow = true; o.position.set(x, 0, z); root.add(o);
    return o;
  };
  const knot = add(bow, 0, 0), halves = [-1, 1].map((s) => add(band[s], s * END, 0.125));
  return {
    root, mat,
    /** 0 = tied, 1 = gone: the bow is drawn into the knot, the band runs off to both sides */
    loosen(u: number) { root.visible = u < 1; knot.scale.setScalar(Math.max(0.001, 1 - u)); for (const h of halves) h.scale.x = Math.max(0.001, 1 - u); },
  };
}

/** The button of the logo without the light around it: that light is made for paper, over cords it is a fog. */
function buttonOnly(mark: HTMLImageElement) {
  const c = document.createElement('canvas'), n = mark.naturalWidth, side = n * MARK_TILE; c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.beginPath(); g.roundRect(3, 3, 506, 506, 131); g.clip();
  g.drawImage(mark, (n - side) / 2, (n - side) / 2, side, side, 0, 0, 512, 512);
  return c;
}

/** `redraw`: the logo has arrived. `tied`: with the cords of New Year */
export function makeEnvelope(to: string, from: string, redraw = () => {}, tied = false) {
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
  const cord = tied ? makeCord() : null; if (cord) root.add(cord.root);
  const sealSize = cord ? SEAL : SEAL / MARK_TILE, sealZ = cord ? 0.09 : 0.06;
  const mark = new THREE.Texture(), seal = flat(flap, sealSize, sealSize, mark, sealZ);
  seal.position.y = -0.72;
  seal.visible = false;
  whenMark((image) => { mark.image = cord ? buttonOnly(image) : image; mark.needsUpdate = true; redraw(); });
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.ceil((512 / WORD.box[2]) * WORD.box[3]);
  drawWord(c.getContext('2d')!, 0, c.height, c.height);
  const word = flat(root, 0.62, (0.62 * c.height) / c.width, new THREE.CanvasTexture(c), 0.106);
  word.position.y = 0.3;
  root.add(flap);

  return {
    root,
    /** k: how far it is pulled open. t: seconds, for the floating; null = hold still */
    pose(k: number, t: number | null, size: number) {
      const open = cord ? part(k, 0.13, 0.48) : part(k, 0, 0.42), out = part(k, cord ? 0.36 : 0.3, 1); // the cords come off first
      cord?.loosen(part(k, 0, 0.2));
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
    dispose() { root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); for (const m of [paper, inside, flapMat, white, faceMat, seal.material, word.material, ...(cord ? [cord.mat] : [])]) m.dispose(); for (const t of [face, mark, word.material.map]) t?.dispose(); },
  };
}
