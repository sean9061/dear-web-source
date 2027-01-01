// AR on the phone without WebXR: our modified AlvaAR (../slam, GPL-3.0) computes the camera pose from the video,
// three.js draws the preset over the camera image. Ported from the PoC page /e.html.
//
// Coordinates: AlvaAR gives a pose in its own map frame. The device orientation sensor (when allowed) tells which way
// is up in that frame (align = sensorQ * slamQ^-1), so the preset stands upright and taps land on a level floor.
// Without the sensor, the floor's tilt is taken from the points too (floor.ts).
import * as THREE from 'three';
import { signPicture } from '@/lib/brand';
import type { BuiltPreset } from '@/three/presets';
import { addLights, SUN } from '@/three/presets/common';
import { fitFloor, Floor } from './floor';
import { FloorView } from './FloorView';

interface AlvaInstance {
  intrinsics: { fx: number; fy: number };
  lastStatus: number; // 1 tracking, 2 map thrown away, 3 initializing, 4 lost (searching the map)
  findCameraPose(frame: ImageData): Float32Array | null;
  /** x,y,z of the map points in view, OpenCV axes; valid until the next call */
  getMapPoints(): Float32Array;
  getFramePoints(): { x: number; y: number }[];
  setRotationPrior(x: number, y: number, z: number, w: number): void;
  reset(): void;
}
let alvaModule: Promise<{ AlvaAR: { Initialize(w: number, h: number, fov?: number): Promise<AlvaInstance> } }> | null = null;
let failures = 0;
/** Start downloading the 4.7 MB SLAM library early (e.g. during the envelope animation). */
export function preloadAlva() {
  // a full URL, so Vite's dev server leaves it alone (it is a static file in public/, not part of the bundle)
  const url = new URL('/alva/alva_ar.js', location.href).href;
  // a failure is not kept; asked again under another name, because a browser may remember that the first one failed
  alvaModule ??= import(/* @vite-ignore */ failures ? `${url}?again=${failures}` : url).catch((e) => { alvaModule = null; failures++; throw e; });
  return alvaModule;
}

/** searching: no floor yet. aim: the floor is known, but the middle of the picture is not on it. ready: a tap will place it */
/** `back`: still lost, but the camera points at the place again (the motion sensor says so) */
export type ArPhase = 'starting' | 'searching' | 'aim' | 'ready' | 'lost' | 'back' | 'placed';
/** Lost: say so after this long (a moment is not worth a word), and start a new map after the camera has looked at the place this long. */
const LOST_SAID = 500, LOST_NEW_MAP = 2500;
/** Where the ring lies on the screen, from the top (the drawn finger points there too). */
export const AIM_Y = 0.54;
export interface ArCallbacks {
  onPhase?(phase: ArPhase, info: { placed: boolean }): void;
  onPlaced?(info: { how: string; count: number }): void;
  /** a tap could not place (not on the floor that was found) */
  onPlaceFailed?(floorFound: boolean): void;
  /** a finger moved it for the first time */
  onDragged?(): void;
  /** the map was thrown away: what was placed has no place any more */
  onForgotten?(): void;
  /** the camera stopped, or every frame fails: this session is over */
  onError?(e: unknown): void;
}

// ---------- device orientation -> three.js camera quaternion (world Y up)
const _euler = new THREE.Euler(), _q0 = new THREE.Quaternion(), _zee = new THREE.Vector3(0, 0, 1);
const _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function orientationQuat(alpha: number, beta: number, gamma: number, screenAngle: number) {
  const d = Math.PI / 180;
  _euler.set(beta * d, alpha * d, -gamma * d, 'YXZ');
  return new THREE.Quaternion().setFromEuler(_euler).multiply(_q1).multiply(_q0.setFromAxisAngle(_zee, -screenAngle * d));
}

/** Ask for the motion sensor. On iPhone this must run inside a tap. Resolves false if not available or refused. */
export async function requestMotionSensor(): Promise<boolean> {
  const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (!DOE) return false;
  if (typeof DOE.requestPermission === 'function') {
    try { return (await DOE.requestPermission()) === 'granted'; } catch { return false; }
  }
  return true;
}

export class ArSession {
  private container: HTMLElement;
  private built: BuiltPreset;
  private cb: ArCallbacks;
  private video!: HTMLVideoElement;
  private alva!: AlvaInstance;
  private frameCanvas = document.createElement('canvas');
  private ctx!: CanvasRenderingContext2D;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private holder = new THREE.Group();
  private lights = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  readonly floor = new Floor();
  private floorView = new FloorView();
  private aim: { at: THREE.Vector3; scale: number } | null = null;
  private dragging = false;
  private W = 0;
  private H = 0;
  private cover = { x: 0, y: 0, w: 0, h: 0 };
  private raf = 0;
  private disposed = false;
  private sensor: { q: THREE.Quaternion | null } = { q: null };
  private prevSensorQ: THREE.Quaternion | null = null;
  private align: { q: THREE.Quaternion | null; n: number } = { q: null, n: 0 };
  private tracking = false;
  private lastSlamQ: THREE.Quaternion | null = null;
  private lostAt = 0;
  private backAt = 0;
  /** The map was thrown away while the message stood there: it is still drawn where it was, in the old axes, by the motion sensor alone,
   *  until the new map has a floor to put it on. */
  private kept: { align: THREE.Quaternion; eye: THREE.Vector3 } | null = null;
  private phase: ArPhase = 'starting';
  private places = 0;
  private timer = new THREE.Timer();
  private onOrientation = (e: DeviceOrientationEvent) => {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    this.sensor.q = orientationQuat(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0);
  };
  readonly stats = { frames: 0, tracked: 0, slamMs: 0, mapResets: 0, losts: 0, resettled: 0 };

  constructor(container: HTMLElement, built: BuiltPreset, cb: ArCallbacks = {}) {
    this.container = container;
    if (import.meta.env.DEV) Object.assign(window, { __ar: this }); // the tests compare the floor with the true one
    this.built = built;
    this.cb = cb;
  }

  async start(stream: MediaStream, { useSensor }: { useSensor: boolean }) {
    const { AlvaAR } = await preloadAlva();
    if (this.disposed) return;
    if (useSensor) addEventListener('deviceorientation', this.onOrientation);

    const video = (this.video = document.createElement('video'));
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.srcObject = stream;
    // keep it in the DOM (tiny, invisible) so browsers keep decoding frames for drawImage
    video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(video);
    await video.play();
    if (!video.videoWidth) await new Promise((r) => video.addEventListener('loadedmetadata', r, { once: true }));
    if (this.disposed) return;
    // a call or another app may take the camera away
    stream.getVideoTracks()[0]?.addEventListener('ended', () => this.fail(new Error('camera ended')));
    document.addEventListener('visibilitychange', this.onVisible);

    // processing size = CSS pixels of the view (as in AlvaAR's examples)
    const W = (this.W = Math.round(this.container.clientWidth));
    const H = (this.H = Math.round(this.container.clientHeight));
    this.cover = coverRect(video.videoWidth, video.videoHeight, W, H);
    const fc = this.frameCanvas;
    fc.width = W; fc.height = H;
    fc.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    this.ctx = fc.getContext('2d', { alpha: false, willReadFrequently: true })!;
    this.container.appendChild(fc);

    this.alva = await AlvaAR.Initialize(W, H, 45);
    if (this.disposed) return;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H);
    renderer.setClearColor(0, 0);
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;';
    this.container.appendChild(renderer.domElement);
    const vfov = (2 * Math.atan(H / 2 / this.alva.intrinsics.fy) * 180) / Math.PI;
    this.camera = new THREE.PerspectiveCamera(vfov, W / H, 0.01, 1000);
    addLights(this.scene);
    for (const o of [...this.scene.children]) {
      this.lights.add(o);
      if (o instanceof THREE.DirectionalLight) { o.position.set(...SUN.at); o.intensity = SUN.power; this.lights.add(o.target); }
    }
    this.scene.add(this.lights);
    this.scene.add(this.camera);
    this.holder.visible = false;
    this.holder.add(this.built.root);
    this.scene.add(this.holder, this.floorView.root);
    this.attachGestures(renderer.domElement);
    await this.warmUp();
    if (this.disposed) return;
    this.setPhase('searching');
    this.loop(0);
  }

  private onVisible = () => { if (!document.hidden) this.video.play().catch(() => {}); };
  private fail(e: unknown) { if (!this.disposed) { cancelAnimationFrame(this.raf); this.cb.onError?.(e); } }

  /** Draw everything once before tracking starts. Otherwise the pictures and shaders go to the GPU in the first frame after the tap; that
   *  frame can take a second, and tracking is lost over it. */
  private async warmUp() {
    const { renderer, scene, camera, holder } = this, hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = [];
    await renderer.compileAsync(scene, camera).catch(() => {});
    if (this.disposed) return;
    holder.traverse((o) => {
      if (!o.visible) { hidden.push(o); o.visible = true; }
      if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    });
    renderer.render(scene, camera);
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the GPU is done
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    renderer.clear(); // none of this is to be seen
  }

  /** The light comes from above the floor and from where the viewer stands, as in the 3D view. The axes of the scene are no help: they are those
   *  of the phone at the moment tracking started, so its light would come from behind when the phone was held toward the floor. */
  private turnLights() {
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.holder.quaternion), to = this.camera.position.clone().sub(this.holder.position).projectOnPlane(up);
    if (to.length() < 1e-3) return; // straight from above: as it was
    to.normalize();
    this.lights.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(to), up, to));
  }

  get placed() { return this.holder.visible; }

  /** Take the preset away so the next tap places it again. */
  unplace() {
    this.holder.visible = false;
    this.kept = null;
    this.setPhase(this.tracking ? this.trackedPhase() : 'searching');
  }

  /** Throw the map away and start tracking again. */
  restartTracking() {
    this.alva.reset();
    this.align = { q: null, n: 0 };
    this.floor.reset();
    this.holder.visible = false;
    this.kept = null;
    this.tracking = false;
    this.setPhase('searching');
  }

  replay() { this.built.replay(); }

  /** Camera image + 3D, at the screen's pixel density, signed with the logo (R-08). */
  async capture(): Promise<Blob | null> {
    if (this.phase === 'starting') return null;
    const dpr = Math.min(devicePixelRatio, 2);
    const c = document.createElement('canvas');
    c.width = Math.round(this.W * dpr); c.height = Math.round(this.H * dpr);
    const g = c.getContext('2d')!;
    const v = this.video;
    const cr = coverRect(v.videoWidth, v.videoHeight, c.width, c.height);
    g.drawImage(v, 0, 0, v.videoWidth, v.videoHeight, cr.x, cr.y, cr.w, cr.h);
    const tiles = this.floorView.root.visible;
    this.floorView.root.visible = false; // guides do not belong in the picture
    this.renderer.render(this.scene, this.camera); // draw now so the WebGL buffer is valid
    g.drawImage(this.renderer.domElement, 0, 0, c.width, c.height);
    this.floorView.root.visible = tiles;
    signPicture(g, c.width, c.height, dpr, 'camera');
    return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    removeEventListener('deviceorientation', this.onOrientation);
    document.removeEventListener('visibilitychange', this.onVisible);
    (this.video?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    this.video?.remove();
    this.floorView.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss(); // its pictures are given back at once, not some time later
    this.renderer?.domElement.remove();
    this.frameCanvas.remove();
  }

  // ---------- frame loop
  private lastFrame = 0;
  private failed = 0; // frames in a row
  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (now - this.lastFrame < 1000 / 30 || document.hidden) return;
    this.lastFrame = now;
    try { this.frame(); this.failed = 0; } catch (e) { if (++this.failed > 30) this.fail(e); }
  };
  private frame() {
    const { ctx, video, cover, alva, camera } = this;
    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight, cover.x, cover.y, cover.w, cover.h);
    const frame = ctx.getImageData(0, 0, this.W, this.H);

    // rotation since the previous frame from the sensor, in OpenCV camera axes (three.js camera axes flipped on y and z)
    if (this.sensor.q) {
      if (this.prevSensorQ) {
        const d = this.prevSensorQ.clone().invert().multiply(this.sensor.q);
        alva.setRotationPrior(d.x, -d.y, -d.z, d.w);
      }
      this.prevSensorQ = this.sensor.q.clone();
    }
    const s = performance.now();
    const pose = alva.findCameraPose(frame);
    this.stats.slamMs += performance.now() - s;
    this.stats.frames++;
    if (alva.lastStatus === 2) { // a new map has its own coordinates
      if (!this.holder.visible || this.keep()) this.newMap();
      else { this.newMap(); this.tracking = false; this.unplace(); this.cb.onForgotten?.(); }
    }

    if (pose && applyPose(pose, camera.quaternion, camera.position)) {
      this.stats.tracked++;
      this.lastSlamQ = camera.quaternion.clone();
      this.updateAlign();
      this.scene.visible = true;
      if ((!this.holder.visible || this.kept) && this.stats.frames % 5 === 0) this.findFloor();
      if (this.kept && !this.resettle()) this.lost();
      else {
        this.tracking = true;
        this.lostAt = 0;
        const at = this.holder.visible ? null : this.floor.hit(this.rayAt(this.W / 2, this.H * AIM_Y));
        this.aim = at && { at, scale: this.scaleAt(at) };
        this.setPhase(this.trackedPhase());
      }
    } else {
      if (this.tracking) this.stats.losts++;
      this.lost();
      if (!this.holder.visible) {
        ctx.fillStyle = '#fff';
        for (const p of alva.getFramePoints()) ctx.fillRect(p.x, p.y, 2, 2);
      }
    }
    this.timer.update();
    this.built.update(this.timer.getElapsed());
    this.floorView.update(this.timer.getElapsed(), this.floor, this.tracking && (!this.holder.visible || this.dragging), this.aim);
    if (this.holder.visible) this.turnLights();
    this.renderer.render(this.scene, camera);
  }

  private newMap() { this.stats.mapResets++; this.floor.reset(); this.align = { q: null, n: 0 }; }

  /** A frame without a position in the map the message stands in. */
  private lost() {
    this.tracking = false;
    const { camera, holder } = this, align = this.kept?.align ?? this.align.q;
    if (!(align && this.sensor.q && this.lastSlamQ && holder.visible)) {
      this.scene.visible = false;
      this.setPhase(this.alva.lastStatus === 4 ? 'lost' : 'searching');
      return;
    }
    // keep the last position and turn with the sensor, so the preset stays roughly in place
    camera.quaternion.copy(align).invert().multiply(this.sensor.q);
    if (this.kept) camera.position.copy(this.kept.eye);
    this.scene.visible = true;
    camera.updateMatrixWorld();
    const now = performance.now(), at = holder.position.clone().project(camera);
    const back = Math.abs(at.x) < 0.9 && Math.abs(at.y) < 0.9 && at.z < 1;
    this.lostAt ||= now;
    this.backAt = back ? this.backAt || now : 0;
    if (now - this.lostAt > LOST_SAID) this.setPhase(back ? 'back' : 'lost');
    // it looks at the place and does not know it again: the picture is too different from the one in the map. Begin anew instead of waiting
    if (back && !this.kept && now - this.backAt > LOST_NEW_MAP && this.keep()) { this.alva.reset(); this.newMap(); }
  }

  /** Remember how the message is seen, before the map goes. Needs the motion sensor. */
  private keep() {
    if (!this.kept && this.align.q && this.sensor.q && this.lastSlamQ) this.kept = { align: this.align.q.clone(), eye: this.camera.position.clone() };
    this.backAt = 0;
    return !!this.kept;
  }

  /** Stand the message on the floor of the new map, where it is seen now: same direction, same size to the eye, same side to the viewer. */
  private resettle(): boolean {
    const { kept, align, holder, camera, floor } = this;
    if (!kept || !align.q || align.n < 10 || !floor.found) return false;
    const turn = this.alignInv().multiply(kept.align), way = holder.position.clone().sub(kept.eye), far = way.length();
    const at = floor.hit(new THREE.Ray(camera.position.clone(), way.normalize().applyQuaternion(turn)));
    if (!at) return false;
    holder.scale.multiplyScalar(at.distanceTo(camera.position) / far);
    holder.position.copy(at);
    holder.quaternion.premultiply(turn);
    holder.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(holder.quaternion), floor.up)).normalize();
    this.kept = null;
    this.stats.resettled++;
    return true;
  }

  private trackedPhase(): ArPhase { return this.holder.visible ? 'placed' : this.aim ? 'ready' : this.floor.found ? 'aim' : 'searching'; }

  private setPhase(p: ArPhase) {
    if (p === this.phase) return;
    this.phase = p;
    this.cb.onPhase?.(p, { placed: this.holder.visible });
  }

  // ---------- gravity alignment: align = sensorQ * slamQ^-1, smoothed over tracked frames
  private alignInv() { return this.align.q!.clone().invert(); }
  private upInSlam() { return new THREE.Vector3(0, 1, 0).applyQuaternion(this.alignInv()); }
  private updateAlign() {
    if (!this.sensor.q) return;
    const sample = this.sensor.q.clone().multiply(this.camera.quaternion.clone().invert());
    if (!this.align.q) { this.align = { q: sample, n: 1 }; return; }
    // a big jump means the SLAM map was rebuilt in a new frame: start the estimate again
    if (this.align.q.angleTo(sample) > 0.35) { this.align = { q: sample, n: 1 }; return; }
    this.align.q.slerp(sample, this.align.n < 30 ? 1 / (this.align.n + 1) : 0.03);
    this.align.n++;
  }

  // ---------- the floor: looked for a few times a second until the message stands on it
  private findFloor() {
    const { align } = this;
    // the sensor speaks but its "up" is not settled yet: wait for it rather than guess
    if (this.sensor.q && !(align.q && align.n >= 10)) return;
    const pts = this.alva.getMapPoints().slice();
    for (let i = 0; i < pts.length; i += 3) { pts[i + 1] = -pts[i + 1]; pts[i + 2] = -pts[i + 2]; } // OpenCV -> three.js axes
    this.floor.add(fitFloor(pts, this.camera, this.sensor.q ? this.upInSlam() : null), pts, this.camera.position);
  }

  private rayAt(x: number, y: number) {
    this.raycaster.setFromCamera(new THREE.Vector2((x / this.W) * 2 - 1, 1 - (y / this.H) * 2), this.camera);
    return this.raycaster.ray;
  }

  /** No real scale from a single camera: sized so it looks about 0.8 m wide at ~1.5 m. */
  private scaleAt(p: THREE.Vector3) { return this.camera.position.distanceTo(p) / 1.5; }

  // ---------- placing (R-05)
  /** The button: put it on the ring. */
  placeOnRing() {
    if (this.holder.visible || !this.renderer) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!(this.aim && this.placeAt(r.left + r.width / 2, r.top + r.height * AIM_Y, 'button'))) this.cb.onPlaceFailed?.(this.floor.found);
  }

  private placeAt(clientX: number, clientY: number, by?: 'button') {
    if (!this.tracking) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * this.W, y = ((clientY - rect.top) / rect.height) * this.H;
    // a tap on the ring means the ring, not the exact point under the finger
    const onRing = this.aim && Math.hypot(x - this.W / 2, y - this.H * AIM_Y) < this.W * 0.2;
    const at = onRing ? this.aim!.at.clone() : this.floor.hit(this.rayAt(x, y));
    if (!at) return false;
    const { holder, camera } = this;
    // upright on the floor, front (+Z) toward the camera
    const up = this.floor.up;
    const z = camera.position.clone().sub(at).projectOnPlane(up);
    if (z.lengthSq() < 1e-10) z.set(0, -1, 0).applyQuaternion(camera.quaternion).projectOnPlane(up);
    z.normalize();
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(z), up, z));
    holder.position.copy(at);
    holder.scale.setScalar(this.scaleAt(at));
    holder.visible = true;
    this.places++;
    this.built.replay();
    this.setPhase('placed');
    this.cb.onPlaced?.({ how: by ?? (onRing ? 'ring' : 'tap'), count: this.places });
    return true;
  }

  // ---------- gestures (R-07): tap to place; then 1 finger moves on the floor, 2 fingers scale and turn
  private attachGestures(el: HTMLElement) {
    const pts = new Map<number, { x: number; y: number }>();
    let downAt = 0, downPos = { x: 0, y: 0 }, moved = false;
    let pinch: { dist: number; angle: number; scale: number; quat: THREE.Quaternion } | null = null;
    let drag: { offset: THREE.Vector3 } | null = null, dragged = false, pinched = false;

    const floorHit = (x: number, y: number) => {
      const rect = el.getBoundingClientRect();
      this.raycaster.setFromCamera(new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), this.camera);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.holder.quaternion);
      return this.raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(up, this.holder.position), new THREE.Vector3());
    };
    const two = () => { const [a, b] = [...pts.values()]; return { dist: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) }; };

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        downAt = performance.now(); downPos = { x: e.clientX, y: e.clientY }; moved = false;
        const hit = this.holder.visible ? floorHit(e.clientX, e.clientY) : null;
        drag = hit ? { offset: this.holder.position.clone().sub(hit) } : null;
      } else if (pts.size === 2 && this.holder.visible) {
        drag = null;
        const t = two();
        pinch = { ...t, scale: this.holder.scale.x, quat: this.holder.quaternion.clone() };
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 10) moved = true;
      if (pinch && pts.size === 2) {
        pinched = true;
        const t = two();
        this.holder.scale.setScalar(Math.min(pinch.scale * 6, Math.max(pinch.scale / 6, pinch.scale * (t.dist / pinch.dist))));
        // twist: turn around the preset's own up axis
        this.holder.quaternion.copy(pinch.quat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(t.angle - pinch.angle)));
      } else if (drag && moved && pts.size === 1) {
        const hit = floorHit(e.clientX, e.clientY);
        this.dragging = true; // show the floor it moves on
        if (hit && hit.distanceTo(this.camera.position) < 50 * this.holder.scale.x) this.holder.position.copy(hit.add(drag.offset));
      }
    });
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        if (!moved && performance.now() - downAt < 400 && !this.holder.visible && !this.placeAt(e.clientX, e.clientY)) this.cb.onPlaceFailed?.(this.floor.found);
        if (this.dragging && !dragged && !pinched) { dragged = true; this.cb.onDragged?.(); }
        drag = null;
        this.dragging = false;
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
}

function applyPose(pose: ArrayLike<number>, q: THREE.Quaternion, t: THREE.Vector3) {
  if (Array.prototype.some.call(pose, (v: number) => !Number.isFinite(v))) return false;
  const m = new THREE.Matrix4().fromArray(pose as number[]);
  const r = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)).normalize();
  if (![r.x, r.y, r.z, r.w].every(Number.isFinite)) return false;
  q.set(-r.x, r.y, r.z, r.w);
  t.set(pose[12], -pose[13], -pose[14]);
  return true;
}

function coverRect(sw: number, sh: number, dw: number, dh: number) {
  const s = Math.max(dw / sw, dh / sh);
  const w = sw * s, h = sh * s;
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h };
}
