// How the parts of the objects move: kind → part → what it does at time t (seconds). The parts are named in models/kinds/.
import type * as THREE from 'three';

type Move = (t: number, g: THREE.Object3D) => void;
type Moves = Record<string, Move>;
const { sin, cos, max, abs, PI } = Math;

/** The same move for name0, name1, … (or for the names given), each a little apart. */
const each = (name: string, n: number, move: (i: number) => Move): Moves => Object.fromEntries(Array.from({ length: n }, (_, i) => [name + i, move(i)]));
const sides = (name: string, move: (s: number) => Move): Moves => ({ [`${name}-`]: move(-1), [`${name}+`]: move(1) });

const nod: Move = (t, g) => { g.rotation.x = 0.07 * sin(t * 1.7); g.rotation.z = 0.06 * sin(t * 1.1); };
const flicker = (seed: number): Move => (t, g) => { g.scale.y = 1 + 0.13 * sin(t * 13 + seed) + 0.07 * sin(t * 21 + seed); g.rotation.z = 0.08 * sin(t * 7 + seed); };
const lamps = each('lamp', 3, (i) => (t, g) => { g.visible = sin(t * 2.6 + i * 2.1) > -0.75; });
/** Rises from y by `up`, growing and going away. */
const steam = (y: number, up: number) => each('steam', 3, (i) => (t, g) => { const f = (t * 0.45 + i / 3) % 1; g.position.y = y + f * up; g.scale.setScalar(max(0.001, sin(f * PI))); });
const spin = (y: number, turn: Move, up: number, speed: number): Move => (t, g) => { turn(t, g); g.position.y = y + up * sin(t * speed); };

export const MOVES: Record<string, Moves> = {
  // New Year
  sheep: { head: nod },
  lamb: { head: nod },
  daruma: { sway: (t, g) => { const w = 0.13 * sin(t * 2.3) * (0.55 + 0.45 * sin(t * 0.5)); g.rotation.z = w; g.position.x = -w * 0.08; } },
  shishi: { head: (t, g) => { g.rotation.x = -0.34 * max(0, sin(t * 2.2)) * abs(sin(t * 8.8)); } },
  maneki: { arm: (t, g) => { g.rotation.x = 0.18 + 0.32 * sin(t * 3.2); } },
  crane: sides('wing', (s) => (t, g) => { g.rotation.z = s * (0.18 + 0.3 * max(0, sin(t * 2.1))); }),
  kozuchi: { swing: (t, g) => { const e = (t * 0.55) % 1; g.rotation.z = e < 0.4 ? 0.2 * sin((e / 0.4) * PI * 4) * (1 - e / 0.4) : 0; } },
  chochin: { hang: (t, g) => { g.rotation.z = 0.12 * sin(t * 1.6); } },
  hinode: { rays: (t, g) => { g.rotation.z = t * 0.22; g.scale.setScalar(1 + 0.03 * sin(t * 2.4)); } },
  zoni: steam(0.098, 0.03),
  shichirin: { puff: (t, g) => { const f = (t * 0.22) % 1, s = f < 0.55 ? (f / 0.55) ** 0.7 : f < 0.86 ? 1 + 0.03 * sin(t * 18) : max(0, 1 - (f - 0.86) / 0.05); g.scale.set(0.6 + 0.5 * s, 0.12 + 1.1 * s, 0.6 + 0.5 * s); } },
  tako: {
    kite: (t, g) => { g.rotation.z = 0.12 * sin(t * 1.5); g.rotation.x = -0.12 + 0.08 * sin(t * 2.1); g.position.y = 0.16 + 0.014 * sin(t * 1.9); },
    ...Object.assign({}, ...[-1, 1].map((s) => each(s < 0 ? 'tail-' : 'tail+', 6, (i) => (t, g) => { g.position.x = s * 0.062 + sin(t * 3 - i * 0.7 + s) * 0.004 * (i + 1); g.position.z = cos(t * 2.6 - i * 0.6) * 0.003 * i; g.rotation.z = 0.22 * cos(t * 3 - i * 0.7 + s); }))),
  },
  koma: { lean: (t, g) => { g.rotation.x = 0.1 * sin(t * 2.6); g.rotation.z = 0.1 * cos(t * 2.6); }, spin: (t, g) => { g.rotation.y = t * 9; } },
  hagoita: { hane: (t, g) => { const f = (t * 0.8) % 1; g.position.y = 0.075 + 0.6 * f * (1 - f); g.rotation.y = t * 5; } },

  // Christmas
  tree: { ...lamps, top: (t, g) => { g.rotation.y = t * 1.1; } },
  woodtree: lamps,
  angel: { all: (t, g) => { g.position.y = 0.012 * sin(t * 1.7); g.rotation.z = 0.04 * sin(t * 1.1); } },
  star: { spin: spin(0.075, (t, g) => { g.rotation.y = 0.55 * sin(t * 0.9); }, 0.008, 1.5) },
  snowflake: { spin: spin(0.08, (t, g) => { g.rotation.y = t * 0.6; }, 0.01, 1.2) },
  lights: each('lamp', 3, (i) => (t, g) => { g.visible = sin(t * 2.2 + i * 2.1) > -0.85; }),
  bells: sides('bell', (s) => (t, g) => { g.rotation.z = s * 0.42 + 0.1 * sin(t * 3.2 + s); }),
  candle: each('flame', 3, (i) => flicker(i * 2)),
  lantern: { flame0: flicker(0) },
  globe: { snow: spin(0.052, (t, g) => { g.rotation.y = t * 0.5; }, 0.007, 0.9) },
  cocoa: steam(0.112, 0.05),
  train: each('puff', 3, (i) => (t, g) => { const f = (t * 0.5 + i / 3) % 1; g.position.set(0.122 - f * 0.055, 0.13 + f * 0.07, 0); g.scale.setScalar(sin(f * PI) * (0.6 + f) + 0.001); }),
  fireplace: each('flame', 5, (i) => flicker(i * 2)),

  // birthdays
  bdcake: each('flame', 5, (i) => flicker(i * 2)),
  balloons: each('b', 3, (i) => (t, g) => { g.position.y = [0.55, 0.66, 0.58][i] + 0.01 * sin(t * 1.5 + i * 1.7); g.rotation.z = 0.04 * sin(t * 1.1 + i * 1.7); }),
  heartballoon: { heart: spin(0.5, (t, g) => { g.rotation.y = 0.25 * sin(t * 0.8); }, 0.01, 1.4) },
  garland: each('flag', 8, (i) => (t, g) => { g.rotation.x = 0.16 * sin(t * 1.7 + i * 0.7); }),
  popper: { lean: (t, g) => { g.rotation.z = -0.32 + 0.04 * sin(t * 2.2); } },
  tulip: each('stem', 3, (i) => (t, g) => { g.rotation.z = 0.035 * sin(t * 1.2 + i * 1.3); }),
  sunflower: { stem: (t, g) => { g.rotation.z = 0.05 * sin(t * 1.1); } },
  rabbit: sides('ear', (s) => (t, g) => { g.rotation.z = -s * (0.14 + 0.05 * sin(t * 1.9)); }),
};
