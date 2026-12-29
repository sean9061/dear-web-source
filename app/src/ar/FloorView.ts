// Shows the floor the app has found: soft tiles molded into it (light from the top left, as in the rest of the look),
// only where floor has been seen, and a ring at the spot where the message would stand.
import * as THREE from 'three';
import { TILES, type Floor } from './floor';

/** The ring's radius for a message at scale 1. */
const RING = 0.36;

export class FloorView {
  readonly root = new THREE.Group();
  private tiles: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private ring = new THREE.Group();
  private pulse: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private ringMats: THREE.MeshBasicMaterial[] = [];
  private data = new Uint8Array(TILES * TILES);
  private map: THREE.DataTexture;
  private shown = new Float32Array(TILES * TILES);
  private alpha = 0;
  private ringAlpha = 0;
  private last = 0;
  private since = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    this.map = new THREE.DataTexture(this.data, TILES, TILES, THREE.RedFormat);
    this.map.unpackAlignment = 1;
    const geo = new THREE.PlaneGeometry(TILES, TILES).rotateX(-Math.PI / 2);
    this.tiles = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { seen: { value: this.map }, alpha: { value: 0 } },
      vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // one rounded tile per cell: a pale face, a light edge toward the top left and a dark one toward the bottom right.
      // Far away, where a tile is a few pixels, only the pale face is left (no flicker)
      fragmentShader: `
        varying vec2 p; uniform sampler2D seen; uniform float alpha;
        const float N = ${TILES}.0;
        void main() {
          vec2 g = p + N * 0.5, c = floor(g), f = g - c - 0.5;
          float on = texture2D(seen, (c + 0.5) / N).r;
          if (on * alpha < 0.01) discard;
          float px = max(fwidth(p.x), fwidth(p.y));
          float size = mix(0.25, 0.45, on);
          vec2 q = abs(f) - (size - 0.11);
          float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.11;
          float body = 1.0 - smoothstep(-px, px, d);
          float edge = smoothstep(-0.13 - px, -0.02, d) * body;
          float side = clamp(dot(normalize(f + 1e-4), vec2(-0.7071)), -1.0, 1.0);
          vec3 col = mix(vec3(0.92, 0.915, 0.95), side > 0.0 ? vec3(1.0) : vec3(0.36, 0.33, 0.52), edge * abs(side));
          float a = body * mix(0.42, 0.95, edge * abs(side));
          a = mix(a, 0.36, smoothstep(0.18, 0.5, px));
          gl_FragColor = vec4(col, a * on * alpha);
        }`,
    }));
    this.tiles.renderOrder = -3;

    const flat = (inner: number, outer: number, color: string, opacity: number, order: number) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
      mat.userData.opacity = opacity;
      const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64).rotateX(-Math.PI / 2), mat);
      m.renderOrder = order;
      this.ringMats.push(mat);
      this.ring.add(m);
      return m;
    };
    flat(0, RING, '#ffffff', 0.45, -2);
    flat(RING * 0.86, RING * 1.1, '#ffffff', 0.95, -2);
    flat(RING * 0.92, RING * 1.04, '#d62f2a', 1, -1);
    this.pulse = flat(RING * 0.97, RING * 1.04, '#d62f2a', 1, -1);
    this.root.add(this.tiles, this.ring);
    this.root.visible = false;
  }

  /** `aim`: where the ring lies and the size the message would get there; null: not aimed at the floor. */
  update(now: number, floor: Floor, show: boolean, aim: { at: THREE.Vector3; scale: number } | null) {
    const dt = Math.min(0.1, now - this.last);
    this.last = now;
    if (!aim || !show) this.since = now;
    const ease = (v: number, to: number, speed: number) => (this.still ? to : v + (to - v) * Math.min(1, dt * speed));
    this.alpha = ease(this.alpha, show && floor.found ? 1 : 0, 7);
    this.ringAlpha = ease(this.ringAlpha, show && aim ? 1 : 0, 10);
    this.root.visible = this.alpha > 0.01;
    if (!this.root.visible) { if (!floor.found) this.shown.fill(0); return; }

    if (floor.found) {
      this.tiles.position.copy(floor.frame.position);
      this.tiles.quaternion.copy(floor.frame.quaternion);
      this.tiles.scale.setScalar(floor.tile);
      // tiles come up piece by piece as the floor is seen
      for (let i = 0; i < this.shown.length; i++) {
        const to = THREE.MathUtils.smoothstep(floor.seen[i], 0.15, 0.6);
        if (this.shown[i] !== to) this.shown[i] = Math.abs(to - this.shown[i]) < 0.004 ? to : ease(this.shown[i], to, 6);
        this.data[i] = this.shown[i] * 255;
      }
      this.map.needsUpdate = true;
    }
    this.tiles.material.uniforms.alpha.value = this.alpha;

    this.ring.visible = this.ringAlpha > 0.01;
    if (aim) {
      this.ring.position.copy(aim.at);
      this.ring.quaternion.copy(floor.frame.quaternion);
      this.ring.scale.setScalar(aim.scale * (0.8 + 0.2 * this.ringAlpha));
    }
    for (const m of this.ringMats) m.opacity = m.userData.opacity * this.ringAlpha;
    const t = this.still ? 0 : ((now - this.since + 0.8) % 1.6) / 1.6; // in step with the tapping finger (.ar-tap in index.css)
    this.pulse.scale.setScalar(1 + t * 0.7);
    this.pulse.material.opacity = (1 - t) * (this.still ? 0 : 0.8) * this.ringAlpha;
  }

  dispose() {
    this.map.dispose();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}
