// The New Year objects in real materials (models/real/, packed into public/models/real/ by scripts/build-real.mjs; src/look.ts tells when). Their colors are baked into pictures, and
// where the sender's color goes, the picture is white and its alpha says so: 0.5 the color itself, 1 what stands out from it.
import * as THREE from 'three';

/** What shiny things reflect: a bright room with a window at the front left. Nothing to download. */
let room: THREE.DataTexture | null = null;
function surroundings() {
  if (room) return room;
  const w = 128, h = 64, a = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat, soft = (x: number, r: number, e: number) => Math.min(1, Math.max(0, (r - Math.abs(x)) / e + 0.5));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const up = (j + 0.5) / h * 2 - 1, turn = (i + 0.5) / w * 2 - 1, k = (j * w + i) * 4;
    const wall = 0.32 + 0.3 * Math.max(0, up) + 0.1 * Math.min(0, up), lamp = 4 * soft(up - 0.78, 0.14, 0.1), pane = 15 * soft(up - 0.34, 0.2, 0.05) * (soft(turn - 0.36, 0.055, 0.02) + soft(turn - 0.2, 0.045, 0.02)), fill = 1.1 * soft(up - 0.2, 0.35, 0.3) * soft(turn + 0.42, 0.14, 0.15);
    a[k] = half(wall * (up < 0 ? 1.12 : 1) + lamp + pane * 0.98 + fill); a[k + 1] = half(wall + lamp * 0.95 + pane + fill * 0.96); a[k + 2] = half(wall * (up < 0 ? 0.88 : 1.03) + lamp * 0.86 + pane * 1.04 + fill * 0.9); a[k + 3] = half(1);
  }
  // 16 bits: iPhones cannot blend between the pixels of a 32-bit picture, and would show a black room instead
  room = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  room.mapping = THREE.EquirectangularReflectionMapping; room.magFilter = room.minFilter = THREE.LinearFilter; room.needsUpdate = true;
  return room;
}

/** The material of a realistic model, set up for the lights of the app (addLights). */
export function realMaterial(from: THREE.Material, tint: THREE.Color, accent: THREE.Color): THREE.Material {
  const m = (from as THREE.MeshStandardMaterial).clone();
  m.envMap = surroundings(); m.envMapIntensity = 0.6; m.aoMapIntensity = 0.8; m.color.setScalar(0.74);
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4;
  m.onBeforeCompile = (s) => {
    s.uniforms.tint = { value: tint }; s.uniforms.accent = { value: accent };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint;\nuniform vec3 accent;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float whose = texture2D( map, vMapUv ).a;
        diffuseColor = vec4( diffuseColor.rgb * mix( vec3( 1.0 ), tint, smoothstep( 0.7, 0.55, whose ) ) * mix( vec3( 1.0 ), accent, smoothstep( 0.8, 0.95, whose ) ), opacity );`);
  };
  m.customProgramCacheKey = () => 'real';
  return m;
}
