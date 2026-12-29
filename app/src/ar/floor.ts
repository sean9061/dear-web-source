// Where is the floor? Fits a level plane to the SLAM's 3D points and remembers where floor has been seen.
// AlvaAR's own findPlane is not used: its "horizontal" means "facing the first camera picture", not gravity.
//
// With the motion sensor, "up" is known and only the height is searched: the height where the most points lie.
// Without it, a plane is searched among the points (RANSAC) that lies like a floor in the picture.
// Everything is in the SLAM's units (no real scale), so sizes are relative to the camera's height above the floor.
import * as THREE from 'three';

/** Tiles per side of the remembered area, and the size of one tile relative to the camera's height. */
export const TILES = 64;
const TILE = 0.13;

export interface Fit { up: THREE.Vector3; /** up·p on the plane */ level: number; inliers: number[]; share: number }

/** `pts`: x,y,z of n points, three.js axes. `up`: from the sensor, or null. Returns null when nothing looks like a floor. */
export function fitFloor(pts: Float32Array, camera: THREE.Camera, up: THREE.Vector3 | null, random = Math.random): Fit | null {
  const n = pts.length / 3;
  if (n < 24) return null;
  const cam = camera.position;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  // points near the middle of the picture count more: with a table and a floor in view, the one aimed at wins
  const dist = new Float32Array(n), weight = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).sub(cam);
    dist[i] = v.length();
    const cos = dist[i] ? v.dot(fwd) / dist[i] : 0;
    weight[i] = 0.35 + 0.65 * THREE.MathUtils.smoothstep(cos, 0.75, 0.97);
  }
  const mid = Float32Array.from(dist).sort()[n >> 1];
  const total = weight.reduce((a, b) => a + b, 0);
  const tol = mid * 0.035;

  if (!up) up = tiltedUp(pts, n, camera, weight, tol, random);
  if (!up) return null;

  // the densest band of heights, below the camera
  const h = Float32Array.from({ length: n }, (_, i) => up.x * pts[i * 3] + up.y * pts[i * 3 + 1] + up.z * pts[i * 3 + 2]);
  const camH = up.dot(cam);
  const order = [...h.keys()].filter((i) => camH - h[i] > mid * 0.15).sort((a, b) => h[a] - h[b]);
  let best = 0, from = 0, to = 0, sum = 0;
  for (let a = 0, b = 0; b < order.length; b++) {
    sum += weight[order[b]];
    while (h[order[b]] - h[order[a]] > tol * 2) sum -= weight[order[a++]];
    if (sum > best) { best = sum; from = a; to = b; }
  }
  const inliers = order.slice(from, to + 1);
  const share = best / total;
  // a wall or a pile of things spreads over all heights; only a level surface gathers this many at one
  if (inliers.length < 18 || share < 0.28) return null;
  const level = h[inliers[inliers.length >> 1]];
  return { up: up.clone(), level, inliers, share };
}

/** No sensor: the plane through three random points that the most points agree with, if it lies like a floor in the picture. */
function tiltedUp(pts: Float32Array, n: number, camera: THREE.Camera, weight: Float32Array, tol: number, random: () => number) {
  const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const pick = (o: THREE.Vector3) => o.fromArray(pts, Math.floor(random() * n) * 3);
  let best = 0, bestAny = 0;
  let found: THREE.Vector3 | null = null;
  for (let k = 0; k < 160; k++) {
    pick(a); pick(b); pick(c);
    const nrm = b.sub(a).cross(c.sub(a));
    if (nrm.length() < 1e-9) continue;
    nrm.normalize();
    if (nrm.dot(camera.position) < nrm.dot(a)) nrm.negate(); // the camera is above the floor
    const d = nrm.dot(a);
    let sum = 0;
    for (let i = 0; i < n; i++) if (Math.abs(nrm.x * pts[i * 3] + nrm.y * pts[i * 3 + 1] + nrm.z * pts[i * 3 + 2] - d) < tol) sum += weight[i];
    bestAny = Math.max(bestAny, sum);
    // a wall in front faces the camera (0); a floor under a phone held at an angle leans with the picture's "up"
    if (sum > best && nrm.dot(camUp) > 0.3) { best = sum; found = nrm.clone(); }
  }
  // a slanted cut through a wall also gathers points, but far fewer than the wall itself
  return best > bestAny * 0.6 ? found : null;
}

/** The floor over time: steadies the estimates and keeps the tiles where floor points were seen. */
export class Floor {
  /** the plane: position = origin of the tiles, local +Y = up. Its axes stay put, so the tiles do not swim */
  readonly frame = new THREE.Object3D();
  /** size of a tile, SLAM units */
  tile = 0;
  /** 0–1 per tile: how sure we are that this piece is floor */
  readonly seen = new Float32Array(TILES * TILES);
  found = false;
  private agree = 0;
  private candidate: { up: THREE.Vector3; level: number } | null = null;
  private plane: { up: THREE.Vector3; level: number } | null = null;

  reset() {
    this.found = false; this.agree = 0; this.candidate = null; this.plane = null; this.seen.fill(0);
  }

  /** One new estimate. `level` estimates that disagree with the current floor must repeat before they replace it. */
  add(fit: Fit | null, pts: Float32Array, cam: THREE.Vector3) {
    if (!fit) { if (!this.found) this.agree = Math.max(0, this.agree - 1); return; }
    const height = fit.up.dot(cam) - fit.level;
    const same = (p: { up: THREE.Vector3; level: number } | null) => !!p && p.up.angleTo(fit.up) < 0.14 && Math.abs((p.up.dot(cam) - p.level) - height) < height * 0.12;
    if (this.found && same(this.plane)) {
      const p = this.plane!;
      p.up.lerp(fit.up, 0.2).normalize();
      p.level += (fit.level - p.level) * 0.2;
      this.agree = 0;
      this.follow();
      this.light(fit, pts);
      return;
    }
    this.agree = same(this.candidate) ? this.agree + 1 : 1;
    this.candidate = { up: fit.up.clone(), level: fit.level };
    if (this.agree < (this.found ? 6 : 3)) return;
    // a new floor (the first, or e.g. the table that is aimed at now): start the tiles under the middle of what was seen
    this.plane = this.candidate;
    this.found = true; this.agree = 0;
    this.seen.fill(0);
    this.tile = height * TILE;
    const mid = new THREE.Vector3(), q = new THREE.Vector3();
    for (const i of fit.inliers) mid.add(q.fromArray(pts, i * 3));
    mid.divideScalar(fit.inliers.length);
    // tiles run away from the viewer, straight in the picture at first
    const { up } = this.plane;
    const z = cam.clone().sub(mid).projectOnPlane(up);
    if (z.lengthSq() < 1e-10) z.set(1, 0, 0).projectOnPlane(up);
    z.normalize();
    this.frame.position.copy(mid);
    this.frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(z), up, z));
    this.follow();
    this.light(fit, pts);
  }

  /** Move the frame onto the current plane without turning or sliding it. */
  private follow() {
    const { up, level } = this.plane!;
    const f = this.frame;
    const now = new THREE.Vector3(0, 1, 0).applyQuaternion(f.quaternion);
    f.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(now, up)).normalize();
    f.position.addScaledVector(up, level - up.dot(f.position));
    f.updateMatrixWorld();
  }

  private cell(p: THREE.Vector3) {
    const q = this.frame.worldToLocal(p.clone());
    return { x: Math.floor(q.x / this.tile + TILES / 2), y: Math.floor(q.z / this.tile + TILES / 2) };
  }

  /** Points are sparse on a plain floor, so each one also vouches for the tiles around it. */
  private light(fit: Fit, pts: Float32Array) {
    const p = new THREE.Vector3();
    for (const i of fit.inliers) {
      const c = this.cell(p.fromArray(pts, i * 3));
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = c.x + dx, y = c.y + dy, d = Math.hypot(dx, dy);
        if (d > 2.3 || x < 0 || y < 0 || x >= TILES || y >= TILES) continue;
        const k = y * TILES + x;
        this.seen[k] = Math.min(1, this.seen[k] + 0.2 * (1 - d / 3));
      }
    }
  }

  get up() { return new THREE.Vector3(0, 1, 0).applyQuaternion(this.frame.quaternion); }

  /** Where a ray meets the floor, if floor has been seen there or close by (not behind a wall, not at the horizon). */
  hit(ray: THREE.Ray): THREE.Vector3 | null {
    if (!this.found) return null;
    const p = ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(this.up, this.frame.position), new THREE.Vector3());
    if (!p) return null;
    const c = this.cell(p), R = 1;
    for (let y = Math.max(0, c.y - R); y <= Math.min(TILES - 1, c.y + R); y++)
      for (let x = Math.max(0, c.x - R); x <= Math.min(TILES - 1, c.x + R); x++)
        if (this.seen[y * TILES + x] > 0.3) return p;
    return null;
  }
}
