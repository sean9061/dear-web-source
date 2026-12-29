// Moving items with fingers in the 3D view. One finger on an item drags it along the floor; two fingers resize and turn
// the chosen item (the same gestures as in AR); one finger on an empty spot turns the room (OrbitControls).
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ITEM_LIMITS as L } from '@shared/items';
import type { Arrangement } from './arrangement';

export interface ItemChange { x?: number; z?: number; r?: number; s?: number }
export interface EditHandlers {
  onSelect(id: string | null): void;
  /** a finger was lifted: the new place, size or direction */
  onChange(id: string, change: ItemChange): void;
}
const clamp = THREE.MathUtils.clamp;
const round = (v: number, k = 1000) => Math.round(v * k) / k;
export const wrapDeg = (d: number) => { const r = ((((d + 180) % 360) + 360) % 360) - 180; return Math.round(r); };

export function attachEditor(el: HTMLElement, camera: THREE.PerspectiveCamera, controls: OrbitControls, getArrange: () => Arrangement | undefined, h: EditHandlers, enabled: () => boolean) {
  const marker = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), new THREE.MeshBasicMaterial({ color: '#d62f2a', side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 1, 6), new THREE.MeshBasicMaterial({ color: '#d62f2a' }));
  marker.add(ring, pole);
  marker.visible = false;

  let selected: string | null = null;
  let radius = 0.1;
  const fingers = new Map<number, { x: number; y: number }>();
  let drag: { id: string; g: THREE.Object3D; x: number; y: number; from: THREE.Vector3; right: THREE.Vector3; ahead: THREE.Vector3; perPx: number; perPxAhead: number; moved: boolean } | null = null;
  let pinch: { g: THREE.Object3D; id: string; dist: number; angle: number; s: number; r: number } | null = null;
  let press: { x: number; y: number } | null = null; // on an empty spot
  const ray = new THREE.Raycaster();
  const box = new THREE.Box3(), size = new THREE.Vector3(), hitAt = new THREE.Vector3();


  function pick(x: number, y: number): THREE.Object3D | null {
    const arrange = getArrange();
    if (!arrange) return null;
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
    const groups = arrange.groups();
    const exact = ray.intersectObjects(groups, true)[0];
    if (exact) { let o: THREE.Object3D | null = exact.object; while (o && !o.userData.item) o = o.parent; return o; }
    // small or thin things: near enough is a hit
    let best: THREE.Object3D | null = null, near = Infinity;
    for (const g of groups) {
      box.setFromObject(g).expandByScalar(0.018);
      if (ray.ray.intersectBox(box, hitAt)) { const d = hitAt.distanceTo(ray.ray.origin); if (d < near) { near = d; best = g; } }
    }
    return best;
  }

  function startDrag(g: THREE.Object3D, x: number, y: number) {
    const depth = Math.max(0.2, g.position.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())));
    const perPx = (2 * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / el.clientHeight;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    const ahead = new THREE.Vector3(right.z, 0, -right.x);
    const down = Math.abs(camera.getWorldDirection(new THREE.Vector3()).y);
    drag = { id: g.userData.item, g, x, y, from: g.position.clone(), right, ahead, perPx, perPxAhead: perPx / Math.max(0.3, down), moved: false };
  }
  const two = () => { const [a, b] = [...fingers.values()]; return { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, angle: Math.atan2(a.y - b.y, a.x - b.x) }; };

  const commitDrag = () => { if (drag?.moved) h.onChange(drag.id, { x: round(drag.g.position.x), z: round(drag.g.position.z) }); drag = null; };
  const commitPinch = () => { if (pinch) h.onChange(pinch.id, { s: round(pinch.g.scale.x), r: wrapDeg(THREE.MathUtils.radToDeg(pinch.g.rotation.y)) }); pinch = null; };

  // capture phase on the parent: decide before OrbitControls sees the finger
  const down = (e: PointerEvent) => {
    if (e.button > 0 || !enabled()) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) {
      const g = pick(e.clientX, e.clientY);
      controls.enabled = !g;
      if (g) { selected = g.userData.item; h.onSelect(g.userData.item); startDrag(g, e.clientX, e.clientY); el.setPointerCapture?.(e.pointerId); } else press = { x: e.clientX, y: e.clientY };
    } else if (fingers.size === 2) {
      commitDrag();
      press = null;
      const g = selected ? getArrange()?.group(selected) : null;
      if (g) { controls.enabled = false; pinch = { ...two(), g, id: selected!, s: g.scale.x, r: g.rotation.y }; }
    }
  };
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX; f.y = e.clientY;
    if (pinch && fingers.size === 2) {
      const t = two();
      pinch.g.scale.setScalar(clamp(pinch.s * (t.dist / pinch.dist), L.minScale, L.maxScale));
      pinch.g.rotation.y = pinch.r - (t.angle - pinch.angle);
    } else if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const p = drag.from.clone().addScaledVector(drag.right, dx * drag.perPx).addScaledVector(drag.ahead, -dy * drag.perPxAhead);
      drag.g.position.x = clamp(p.x, -L.x, L.x);
      drag.g.position.z = clamp(p.z, -L.z, L.z);
    } else if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
  };
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (pinch) commitPinch(); else commitDrag();
    if (press && !fingers.size && e.type === 'pointerup') { selected = null; h.onSelect(null); }
    press = null;
    if (!fingers.size) controls.enabled = true;
  };
  el.addEventListener('pointerdown', down, true);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  return {
    marker,
    select(id: string | null) { selected = id; },
    /** every frame: keep the ring under the chosen item */
    update() {
      const g = selected ? getArrange()?.group(selected) : null;
      marker.visible = !!g && enabled();
      if (!g) return;
      box.setFromObject(g).getSize(size);
      radius += (Math.max(0.05, Math.min(0.36, Math.max(size.x, size.z) / 2 + 0.02)) - radius) * 0.25; // follows as it pops in or is resized
      marker.position.set(g.position.x, 0.004, g.position.z);
      ring.scale.setScalar(radius);
      pole.visible = g.position.y > 0.02;
      pole.scale.y = Math.max(0.001, g.position.y);
      pole.position.y = g.position.y / 2;
    },
    dispose() {
      el.removeEventListener('pointerdown', down, true);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      marker.removeFromParent();
      for (const m of [ring, pole]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    },
  };
}
