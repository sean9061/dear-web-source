// The top of the first page: the real 3D things march across the floor toward the viewer, on a slant, with their shadows.
// Seen from above; the floor is the page itself (a transparent canvas, only shadows are drawn on it). The color
// behind (CSS) melts into the white; they walk over both, under the heading, and out on the right above the controls, so that
// nothing has to vanish on the way.
import * as THREE from 'three';
import { kindOf, kindsOfScene } from '@shared/items';
import { presetById, type Scene } from '@shared/presets';
import { buildObject, loadModels, modelReady } from '@/three/objects';

const PITCH = 0.66; // how far down the camera looks
const LANE = 1.42, GAP = 1.5, SPEED = 0.42; // units, units, units a second
type Way = 'turn' | 'march' | 'float';
interface Thing { model: THREE.Object3D; way: Way }

const FLOATS = ['star', 'snowflake', 'wreath', 'bells', 'angel', 'shimenawa', 'chochin', 'hinode', 'tako'];

/** Stand it on the floor in the middle, about as large as the others (large things stay a little larger). */
function sized(o: THREE.Object3D, way: Way): Thing {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !((m as THREE.Mesh).material as THREE.Material).transparent) m.castShadow = m.receiveShadow = true; });
  const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const model = new THREE.Group();
  o.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  model.add(o);
  model.scale.setScalar(3.5 * (0.3 / Math.max(s.x, s.y, s.z)) ** 0.72);
  return { model, way };
}

/** Every object the sender can choose for an occasion. */
async function thingsOf(scene: Scene): Promise<Thing[]> {
  const all = kindsOfScene(scene).filter((k) => k.id !== 'lights' && k.id !== 'garland');
  await loadModels(all.map((k) => k.id), true);
  const kinds = all.filter((k) => modelReady(k.id, true));
  const colors = scene === 'birthday' ? presetById('birthday-cake')!.themes.map((t) => t.color) : ['#d8303f'];
  // in long strides, so that things of one kind (four trees) do not stand together; 13 shares no factor with 34, 32 or 29
  return kinds.map((_, i) => kinds[(i * 13) % kinds.length]).map(({ id }, i) => {
    const { group, update } = buildObject({ k: id }, colors[i % colors.length], true);
    update(0.4);
    return sized(group, FLOATS.includes(id) ? 'float' : ['friend', 'animal', 'pal'].includes(kindOf(id)!.group) ? 'march' : 'turn');
  });
}

export function createParade(el: HTMLElement) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y';
  el.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 40);
  /** Px on the screen for one unit (about one thing), however tall the picture is. */
  const unitPx = () => THREE.MathUtils.clamp(el.clientWidth * 0.225, 70, 108);
  function aim() {
    const h = el.clientHeight || 1, far = h / unitPx() / 2 / Math.tan(THREE.MathUtils.degToRad(15));
    camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
    camera.lookAt(0, 0.3, 0);
    camera.aspect = (el.clientWidth || 1) / h;
    camera.updateProjectionMatrix();
  }
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfc4dc', 1.75));
  const sun = new THREE.DirectionalLight('#fffaf0', 1.9); // from behind on the left: shadows fall toward the viewer, as those of the buttons do
  sun.position.set(-3.2, 9, -4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const front = new THREE.DirectionalLight('#fffaf0', 1.25); // so that the sides we see are not dark
  front.position.set(-4, 5, 7);
  scene.add(front);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: '#2a1f5a', opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // the march: `along` is where it goes, `across` from lane to lane
  const along = new THREE.Vector3(1, 0, 0), across = new THREE.Vector3(0, 0, 1);
  let edge = 0; // the end of the march, across
  let things: Thing[] = [];
  let walkers: { o: THREE.Object3D; way: Way; lane: number; at: number; speed: number; seed: number; hop: number }[] = [];
  let start = 0, length = 1, from = 0;
  const now = () => performance.now() / 1000;

  /** The first control under the words (data-stop), in px of the canvas. */
  let stop: { l: number; r: number; t: number } | null = null;
  function measure() {
    const o = el.getBoundingClientRect(), c = document.querySelector('[data-stop]')?.getBoundingClientRect();
    stop = c ? { l: c.left - o.left, r: c.right - o.left, t: c.top - o.top } : null;
  }

  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ray = new THREE.Raycaster();
  /** The point of the floor seen at a point of the picture (-1 to 1). */
  const onFloor = (x: number, y: number) => { ray.setFromCamera(new THREE.Vector2(x, y), camera); return ray.ray.intersectPlane(ground, new THREE.Vector3())!; };
  /** Turn the march so that it passes just above the controls. True if that changed. */
  function lay(): boolean {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    if (!stop) return false;
    const { l, r, t } = stop;
    camera.updateMatrixWorld();
    const slant = Math.atan(Math.min(0.3, 190 / w) / Math.sin(PITCH)); // flatter on a wide screen
    along.set(Math.cos(slant), 0, Math.sin(slant));
    across.set(-Math.sin(slant), 0, Math.cos(slant));
    // no floor there: the page is not laid out yet, or is being left
    const seen = [l, r].map((x) => onFloor((x / w) * 2 - 1, 1 - (t / h) * 2) as THREE.Vector3 | null);
    if (!seen[0] || !seen[1]) return false;
    const to = Math.min(seen[0].dot(across), seen[1].dot(across)) - 0.62;
    const moved = Math.abs(to - edge) > 0.02;
    edge = to;
    return moved;
  }

  /** As many lanes and things as the picture needs, a little beyond its edges. */
  function fill() {
    for (const w of walkers) scene.remove(w.o);
    walkers = [];
    if (!things.length) return;
    measure();
    lay();
    const s: number[] = [], l: number[] = [], xz: number[] = [];
    camera.updateMatrixWorld();
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = onFloor(x, y);
      s.push(p.dot(along)); l.push(p.dot(across)); xz.push(Math.abs(p.x), Math.abs(p.z));
    }
    from = Math.min(...s) - 1.6;
    const each = Math.ceil((Math.max(...s) + 1.6 - from) / GAP);
    length = each * GAP;
    // the lanes count from the edge, upward
    const first = Math.floor((Math.min(...l) - 1 - edge) / LANE);
    for (let lane = first; lane <= 0; lane++) for (let i = 0; i < each; i++) {
      const n = things.length, t = things[(((lane * (n > 12 ? 7 : 3) + i) % n) + n) % n];
      const o = t.model.clone();
      o.userData.size = t.model.scale.x;
      walkers.push({ o, way: t.way, lane, at: (i + (lane & 1 ? 0.5 : 0)) * GAP, speed: 1 + 0.12 * Math.sin(lane * 2.4), seed: lane * 1.7 + i * 2.3, hop: 0 });
      scene.add(o);
    }
    const r = Math.max(...xz) + 1.5;
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 11 + r * 2 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  const spot = new THREE.Vector3();
  let frames = 0;
  function draw() {
    if (frames++ % 20 === 0) { measure(); if (lay()) fill(); } // the words can move: fonts arrive, the list of sent messages changes
    const t = still ? 20 : now() - start;
    const gone = SPEED * t + (still ? 0 : 7 * (1 - Math.exp(-2.4 * t))); // they rush in, then stroll
    for (const w of walkers) {
      const s = from + ((((w.at + gone * w.speed) % length) + length) % length);
      const o = w.o, beat = t * 5 + w.seed;
      o.position.copy(along).multiplyScalar(s).addScaledVector(across, edge + w.lane * LANE);
      // out of the picture, and too far for its shadow to reach in: not drawn at all
      spot.set(o.position.x, 0.4, o.position.z).project(camera);
      o.visible = Math.abs(spot.x) < 1 + 0.42 / camera.aspect && Math.abs(spot.y) < 1.42;
      if (!o.visible) continue;
      o.rotation.set(0, 0, 0);
      if (w.way === 'turn') o.rotation.y = 0.35 + t * 0.55 + w.seed;
      else if (w.way === 'march') { o.position.y = Math.abs(Math.sin(beat)) * 0.09; o.rotation.set(0, 0.3 + 0.35 * Math.sin(beat / 4), 0.09 * Math.sin(beat)); }
      else { o.position.y = 0.42 + 0.09 * Math.sin(t * 1.7 + w.seed); o.rotation.y = 0.2 + 0.75 * Math.sin(t * 0.8 + w.seed); }
      if (w.hop) {
        const h = (now() - w.hop) / 0.75;
        if (h < 1) { o.position.y += 4 * 0.9 * h * (1 - h); o.rotation.y += Math.PI * 2 * (1 - (1 - h) ** 2); } else w.hop = 0;
      }
      const grow = still ? 1 : THREE.MathUtils.clamp((t - 0.05 - (w.seed % 1) * 0.25) / 0.45, 0.001, 1);
      o.scale.setScalar(o.userData.size * (1 + 2.2 * (grow - 1) ** 3 + 1.2 * (grow - 1) ** 2));
    }
    renderer.render(scene, camera);
  }

  let frame = 0, seen = true, disposed = false;
  const tick = () => { frame = 0; if (disposed) return; draw(); if (seen && !still) frame = requestAnimationFrame(tick); };
  const wake = () => { if (!frame && !disposed) frame = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  io.observe(el);
  let size = '';
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h || size === `${w}x${h}`) return; // no size: the page is being left
    size = `${w}x${h}`;
    renderer.setSize(w, h, false);
    aim();
    fill();
    wake();
  });
  ro.observe(el);

  // touch one and it jumps
  const click = (e: MouseEvent) => {
    const b = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
    let o: THREE.Object3D | null = ray.intersectObjects(walkers.map((w) => w.o), true)[0]?.object ?? null;
    while (o && o.parent !== scene) o = o.parent;
    const w = walkers.find((x) => x.o === o);
    if (w && !w.hop) w.hop = now();
  };
  canvas.addEventListener('click', click);

  let asked = 0;
  const drop = (list: Thing[]) => { for (const t of list) t.model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); };
  return {
    /** Those that march now go on until the next are there. */
    async show(which: Scene) {
      const job = ++asked, next = await thingsOf(which);
      if (disposed || job !== asked) return drop(next);
      drop(things);
      things = next;
      aim();
      fill();
      start = now();
      wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      io.disconnect(); ro.disconnect();
      drop(things);
      floor.geometry.dispose(); floor.material.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
