// The ready-made designs: for each preset (presets.ts) what stands where, how the letters look and how it comes in. One tap sets all of
// it; every part can then be changed on the create page. Meters and degrees (items.ts). The words stand at the back, the title about
// 0.76 high and the last line about 0.35, so whatever is taller than that belongs at the sides.
import { isWords, kindOf, type Item, type KindId } from './items';
import { PLAIN, SETS, type Lettering, type LetterStyle } from './lettering';
import type { Motion } from './motion';
import { presetById } from './presets';

export interface Design { items: Item[]; letters: LetterStyle; motion: Motion }

const at = (k: KindId, x: number, z: number, r = 0, s = 1, more: Partial<Item> = {}): Item => ({ k, x, y: 0, z, r, s, ...more });
const move = (enter: Motion['enter'], burst: Motion['burst'], air: Motion['air']): Motion => ({ enter, burst, air });
const seal = SETS[0].style;
const sizes = (title: number, name: number, body: number) => ({ title, name, body });

export const DESIGNS: Record<string, Design> = {
  // ---------- 年賀
  'newyear-sheep': {
    letters: seal, motion: move('pop', 'cracker', 'petal'),
    items: [
      at('text', 0, -0.24, 0, 1.18),
      at('kadomatsu', -0.37, -0.12, 12, 1.1),
      at('kadomatsu', 0.37, -0.12, -12, 1.1),
      at('sheep', -0.1, 0.04, 16, 1.45),
      at('lamb', 0.1, 0.16, -10, 1.3),
      at('kagami', -0.32, 0.15, 14),
      at('mikan', 0.31, 0.13, -14, 1.05),
      at('pochi', 0.21, 0.25, -14, 0.6),
    ],
  },
  // written from top to bottom, the heading at the right: the words are narrow and tall, so things stand at both sides and in front
  'newyear-fude': {
    letters: { ...PLAIN, font: 'fude', look: 'outline', shape: 'tate', thick: 0.8, size: sizes(2, 0.85, 1.2), color: { title: 'red', name: 'ink', body: 'ink' } }, motion: move('fall', 'none', 'petal'),
    items: [
      at('text', 0, -0.2, 0, 1.1),
      at('sensu', 0.36, -0.12, -14, 1.35, { c: 'gold' }),
      at('matsu', -0.38, -0.1, 14, 1.2),
      at('kagami', 0.27, 0.12, -14, 1.15),
      at('sheep', -0.2, 0.14, 22, 1.2),
      at('koma', 0.05, 0.2, 0, 0.85),
    ],
  },
  'newyear-tate': {
    letters: { ...PLAIN, font: 'maru', look: 'outline', shape: 'tate', idle: 'float', thick: 1.3, size: sizes(2, 1, 1.25), color: { title: 'red', name: 'ink', body: 'ink' } }, motion: move('pop', 'cracker', 'confetti'),
    items: [
      at('text', 0, -0.2, 0, 1.1),
      at('sheep', -0.33, 0.02, 24, 1.5),
      at('lamb', -0.13, 0.18, 10, 1.15),
      at('lamb', 0.09, 0.19, -14, 1.05),
      at('kadomatsu', 0.37, -0.06, -14, 1.25),
      at('mikan', 0.29, 0.17, -12, 0.95),
    ],
  },
  'newyear-kin': {
    letters: { ...PLAIN, font: 'mincho', look: 'metal', shape: 'tate', thick: 1.4, size: sizes(2, 0.95, 1.25), color: { title: 'gold', name: 'gold', body: 'white' } }, motion: move('grow', 'magic', 'star'),
    items: [
      at('text', 0, -0.2, 0, 1.1),
      at('hinode', 0.35, -0.32, -10, 1.35, { y: 0.3 }),
      at('ume', -0.4, -0.1, 14, 1.5, { c: 'white' }),
      at('crane', -0.18, 0.12, 24, 1.15),
      at('crane', 0.03, 0.2, -24, 0.85),
      at('kozuchi', 0.28, 0.08, -16, 1.1),
    ],
  },
  'newyear-fuji': {
    letters: { ...PLAIN, font: 'fude', thick: 0.9, size: sizes(1.55, 1.2, 1.1), color: { title: 'red', name: 'ink', body: 'ink' } }, motion: move('grow', 'firework', 'petal'),
    items: [
      at('text', 0, -0.14, 0, 1.15, { y: 0.07 }),
      at('fuji', -0.02, -0.3, 0, 1.25),
      at('hinode', 0.36, -0.36, -10, 1.2, { y: 0.24 }),
      at('matsu', -0.35, 0.02, 14, 1.1),
      at('crane', -0.17, 0.16, 24, 1.05),
      at('daruma', 0.06, 0.18, -6),
      at('kagami', 0.31, 0.12, -16, 1.05),
    ],
  },
  'newyear-lucky': {
    letters: { ...PLAIN, font: 'dela', look: 'outline', thick: 1.5, size: sizes(1.5, 1.2, 1.05), color: { title: 'gold' } }, motion: move('fall', 'firework', 'confetti'),
    items: [
      at('text', 0, -0.24, 0, 1.12),
      at('maneki', -0.33, -0.04, 16, 1.35),
      at('daruma', -0.09, 0.05, 6, 1.35),
      at('tawara', 0.36, -0.12, -14, 1.3),
      at('kozuchi', 0.13, 0.08, -14, 1.05),
      at('koban', -0.22, 0.22, 20, 0.95),
      at('koban', 0.04, 0.27, -30, 0.7),
      at('tai', 0.33, 0.16, -18, 0.95),
    ],
  },
  'newyear-kotatsu': {
    letters: { ...PLAIN, font: 'maru', look: 'puffy', idle: 'float', thick: 1.7, size: sizes(1.6, 1.3, 1.05), color: { title: 'white', body: 'white' } }, motion: move('pop', 'heart', 'none'),
    items: [
      at('text', 0, -0.26, 0, 1.12),
      at('kotatsu', -0.05, 0.02, 8, 1.4),
      at('mikan', -0.06, 0.03, 0, 0.62, { y: 0.222 }),
      at('lamb', -0.35, 0.1, 40, 1.35),
      at('sheep', 0.32, -0.12, -34, 1.1),
      at('kagami', -0.4, -0.2, 14, 1.25),
      at('shichirin', 0.11, 0.27, -12, 0.9),
      at('zoni', 0.33, 0.16, -14, 1.1),
    ],
  },
  'newyear-shrine': {
    letters: { ...PLAIN, font: 'fude', thick: 1, size: sizes(1.9, 1.2, 1.05), color: { title: 'red', name: 'ink', body: 'ink' } }, motion: move('grow', 'magic', 'petal'),
    items: [
      at('text', 0.06, -0.24, 0, 1.12),
      at('torii', -0.35, -0.16, 14, 1.65),
      at('shishi', -0.13, 0.08, 18, 1.25),
      at('ema', 0.1, 0.16, -10, 0.95),
      at('chochin', 0.52, -0.26, -12, 1.25, { y: 0.42 }),
      at('matsu', 0.44, -0.2, -12, 1.05),
      at('ume', -0.36, 0.17, 14, 0.9),
      at('daruma', 0.34, 0.1, -16, 1.1),
    ],
  },
  'newyear-feast': {
    letters: { ...PLAIN, font: 'pop', look: 'outline', thick: 1.2, shape: 'arc', size: sizes(1.05, 1.3, 1.05), color: { title: 'red' } }, motion: move('fall', 'cracker', 'confetti'),
    items: [
      at('text', 0, -0.26, 0, 1.12),
      at('sensu', -0.36, -0.16, 14, 1.25, { c: 'gold' }),
      at('osechi', -0.05, 0.03, 10, 1.45),
      at('tai', -0.33, 0.14, 16, 1.15),
      at('zoni', 0.17, 0.2, -8, 0.95),
      at('shichirin', 0.33, -0.12, -16, 1.15),
      at('mikan', -0.09, 0.28, 0, 0.75),
      at('kagami', 0.38, 0.12, -18, 1.05),
    ],
  },
  'newyear-play': {
    letters: { ...PLAIN, font: 'pop', look: 'outline', shape: 'wave', idle: 'hop', thick: 1.4, size: sizes(1.05, 1.35, 1.05), color: { title: 'red' } }, motion: move('fly', 'cracker', 'star'),
    items: [
      at('text', 0, -0.22, 0, 1.12),
      at('tako', -0.45, -0.24, 14, 1.35, { y: 0.46 }),
      at('hagoita', -0.33, 0, 16, 1.15, { c: 'red' }),
      at('koma', -0.12, 0.14, 0, 1.05),
      at('kendama', 0.07, 0.04, -8, 1.1, { c: 'red' }),
      at('temari', 0.14, 0.24, 0, 0.95, { c: 'pink' }),
      at('lamb', -0.31, 0.26, 34, 1.05),
      at('pochi', 0.34, 0.08, -18, 1.1),
    ],
  },
  'newyear-ume': {
    letters: { ...PLAIN, font: 'mincho', thick: 0.8, size: sizes(1.75, 1.15, 1.05), color: { title: 'red', name: 'ink', body: 'ink' } }, motion: move('grow', 'none', 'petal'),
    items: [
      at('text', 0.03, -0.2, 0, 1.1),
      at('ume', -0.4, -0.08, 14, 1.65),
      at('ume', 0.45, -0.24, -16, 1.35, { c: 'white' }),
      at('crane', -0.15, 0.12, 24, 1.1),
      at('crane', 0.05, 0.2, -28, 0.8),
      at('temari', 0.3, 0.11, 0, 1.1, { c: 'pink' }),
    ],
  },

  // ---------- クリスマス
  'xmas-tree': {
    letters: seal, motion: move('pop', 'none', 'snow'),
    items: [
      at('text', 0.05, -0.22),
      at('tree', -0.3, -0.02),
      at('bear', 0.32, 0.04, -16, 1.2),
      at('gift', -0.04, 0.12, 17),
      at('gifttall', 0.08, 0.1, -11, 1, { c: 'white' }),
      at('gift', 0.02, 0.22, 46, 0.65, { c: 'green' }),
    ],
  },
  'xmas-santa': {
    letters: { ...PLAIN, font: 'pop', look: 'outline', thick: 1.3, shape: 'arc', size: sizes(1.1, 1.3, 1.05), color: { title: 'red' } }, motion: move('fly', 'magic', 'snow'),
    items: [
      at('text', 0, -0.26, 0, 1.15),
      at('santa', -0.1, 0.02, 10, 1.25),
      at('reindeer', -0.36, 0.05, 30, 1.2),
      at('sack', 0.13, -0.02, -14, 1.1),
      at('giftpile', 0.41, -0.18, -16, 1.4, { c: 'green' }),
      at('gift', 0.08, 0.2, 24, 0.85, { c: 'gold' }),
      at('gifttall', -0.24, 0.25, -12, 0.85, { c: 'white' }),
      at('snowman', 0.34, 0.1, -18, 0.95, { c: 'red' }),
    ],
  },
  'xmas-snow': {
    letters: { ...PLAIN, font: 'maru', look: 'puffy', idle: 'float', thick: 1.6, size: sizes(1.1, 1.3, 1.05), color: { title: 'white', name: 'sky', body: 'white' } }, motion: move('fall', 'none', 'snow'),
    items: [
      at('text', 0, -0.22, 0, 1.1),
      at('snowtree', -0.43, -0.2, 0, 1.2),
      at('snowtree', 0.46, -0.24, 0, 0.95),
      at('snowman', -0.17, 0.07, 14, 1.15, { c: 'blue' }),
      at('penguin', 0.07, 0.12, -8, 0.95, { c: 'red' }),
      at('penguin', 0.17, 0.24, -20, 0.62, { c: 'gold' }),
      at('sled', -0.36, 0.2, 40, 1.05, { c: 'red' }),
      at('lantern', 0.35, 0.08, -14, 1.05, { c: 'red' }),
    ],
  },
  'xmas-sweets': {
    letters: { ...PLAIN, font: 'pop', look: 'outline', shape: 'wave', idle: 'hop', thick: 1.5, size: sizes(1.1, 1.35, 1.05), color: { title: 'green' } }, motion: move('box', 'heart', 'confetti'),
    items: [
      at('text', 0, -0.26, 0, 1.15),
      at('house', -0.3, 0, 16, 1.4),
      at('gingerman', -0.04, 0.1, -6, 0.95),
      at('cane', 0.43, -0.16, -10, 1.5),
      at('cane', -0.5, -0.14, 180, 1.3, { c: 'green' }),
      at('log', 0.06, 0.25, 10, 0.85),
      at('cocoa', -0.24, 0.25, 20, 0.8, { c: 'red' }),
      at('cake', 0.33, 0.1, -10, 1),
    ],
  },
  'xmas-fire': {
    letters: { ...PLAIN, font: 'gothic', look: 'outline', thick: 1.1, size: sizes(1.1, 1.25, 1.05), color: { title: 'gold' } }, motion: move('pop', 'none', 'snow'),
    items: [
      at('text', 0.06, -0.24, 0, 1.1),
      at('fireplace', -0.38, -0.1, 18, 1.45),
      at('bear', -0.12, 0.09, 8, 1.1),
      at('train', 0.06, 0.25, 10, 0.9),
      at('minitree', 0.44, -0.18, 0, 1.45, { c: 'white' }),
      at('cocoa', -0.31, 0.22, 24, 0.85),
      at('gift', 0.11, 0.09, -14, 0.9, { c: 'green' }),
      at('poinsettia', 0.33, 0.1, 0, 1.15),
    ],
  },
  'xmas-night': {
    letters: { ...PLAIN, font: 'mincho', look: 'metal', thick: 1.4, size: sizes(1.4, 1.25, 1.05), color: { title: 'gold', name: 'gold', body: 'white' } }, motion: move('grow', 'magic', 'star'),
    items: [
      at('text', 0, -0.2, 0, 1.12),
      at('tree', -0.42, -0.18, 0, 1.1, { c: 'gold' }),
      at('angel', 0.45, -0.18, -16, 1.15, { y: 0.48 }),
      at('lantern', -0.19, 0.08, 14, 1.1),
      at('candle', -0.02, 0.17, 0, 1),
      at('candle', 0.12, 0.09, 0, 0.75),
      at('globe', -0.3, 0.24, 12, 0.9),
      at('gift', 0.32, 0.1, -16, 1, { c: 'gold' }),
    ],
  },

  // ---------- 誕生日
  'birthday-cake': {
    letters: seal, motion: move('pop', 'none', 'confetti'),
    items: [
      at('text', 0.04, -0.22, 0, 1.08),
      at('bdcake', -0.02, 0.05, 0, 0.98),
      at('balloons', -0.42, -0.04, 0, 1.02),
      at('bear', 0.36, 0.02, -16, 1.15, { c: 'pink' }),
      at('gift', -0.27, 0.19, 18, 0.9, { c: 'white' }),
      at('popper', 0.2, 0.23, -20, 0.75),
    ],
  },
  'birthday-party': {
    letters: { ...PLAIN, font: 'pop', look: 'outline', idle: 'hop', thick: 1.5, size: sizes(1.1, 1.35, 1.1), color: { title: 'red' } }, motion: move('pop', 'cracker', 'confetti'),
    items: [
      at('garland', 0, -0.32, 0, 1.15, { y: 0.95 }),
      at('text', 0, -0.22, 0, 1.08),
      at('balloons', -0.46, -0.1, 0, 1),
      at('bear', -0.17, 0.05, 12, 1.25, { c: 'red' }),
      at('bdcake', 0.07, 0.12, 0, 0.72),
      at('partyhat', -0.33, 0.21, 0, 0.95),
      at('popper', -0.09, 0.27, 10, 0.75, { c: 'pink' }),
      at('giftpile', 0.45, -0.18, -14, 1.25, { c: 'pink' }),
      at('juice', 0.32, 0.12, -10, 1.15),
    ],
  },
  'birthday-flower': {
    letters: { ...PLAIN, font: 'pen', look: 'outline', thick: 1, size: sizes(1.35, 1.35, 1.15) }, motion: move('grow', 'none', 'petal'),
    items: [
      at('text', 0.05, -0.22, 0, 1.12),
      at('bouquet', -0.13, 0.07, 10, 1.45),
      at('tulip', -0.4, -0.08, 10, 1.45),
      at('tulip', 0.47, -0.22, -10, 1.25, { c: 'white' }),
      at('sunflower', -0.31, 0.16, 14, 0.85, { c: 'white' }),
      at('gifttall', 0.09, 0.2, -14, 0.9, { c: 'white' }),
      at('rabbit', 0.31, 0.06, -16, 1.15, { c: 'white' }),
    ],
  },
  'birthday-sweets': {
    letters: { ...PLAIN, font: 'maru', look: 'puffy', shape: 'arc', idle: 'float', thick: 1.8, size: sizes(1.15, 1.35, 1.1), color: { title: 'white', body: 'white' } }, motion: move('fall', 'heart', 'heart'),
    items: [
      at('text', 0, -0.26, 0, 1.12),
      at('donut', -0.35, -0.06, 10, 1.45),
      at('cupcake', -0.12, 0.03, 0, 1.5),
      at('macaron', 0.42, -0.16, 0, 1.4),
      at('juice', 0.1, 0.06, -10, 1.15),
      at('pudding', -0.22, 0.23, 14, 1.05),
      at('cupcake', 0.04, 0.24, 0, 0.8, { c: 'blue' }),
      at('cake', 0.33, 0.13, -10, 0.95),
    ],
  },
  'birthday-friends': {
    letters: { ...PLAIN, font: 'maru', look: 'outline', idle: 'swing', thick: 1.3, size: sizes(1.35, 1.3, 1.05), color: { title: 'orange' } }, motion: move('spin', 'heart', 'heart'),
    items: [
      at('text', 0, -0.24, 0, 1.12),
      at('bear', -0.33, -0.02, 18, 1.35, { c: 'red' }),
      at('rabbit', -0.09, 0.06, 6, 1.2, { c: 'pink' }),
      at('chick', 0.1, 0.16, -8, 1.05, { c: 'blue' }),
      at('chick', -0.22, 0.24, 20, 0.7, { c: 'green' }),
      at('heartballoon', 0.47, -0.16, -8, 1.05, { c: 'red' }),
      at('cupcake', 0.02, 0.29, 0, 0.7, { c: 'pink' }),
      at('penguin', 0.32, 0.08, -18, 1.1, { c: 'blue' }),
    ],
  },
  'birthday-royal': {
    letters: { ...PLAIN, font: 'dela', look: 'outline', idle: 'turn', thick: 1.6, size: sizes(1.1, 1.35, 1.05), color: { title: 'gold' } }, motion: move('box', 'firework', 'star'),
    items: [
      at('text', 0, -0.24, 0, 1.12),
      at('crown', -0.06, 0.08, 0, 1.75),
      at('bouquet', -0.36, 0.02, 20, 1.35),
      at('star', -0.52, -0.24, 10, 1, { y: 0.5 }),
      at('star', 0.51, -0.24, -10, 0.8, { y: 0.62 }),
      at('giftpile', 0.42, -0.16, -14, 1.35, { c: 'gold' }),
      at('gifttall', 0.15, 0.22, -12, 0.85, { c: 'white' }),
      at('cupcake', 0.33, 0.1, 0, 1.2, { c: 'pink' }),
    ],
  },
};

// ---------- photos float beside the words, wherever the design leaves room
const TALL: Record<string, number> = { tree: 0.62, woodtree: 0.43, snowtree: 0.55, balloons: 0.74, heartballoon: 0.6, garland: 0.12, lights: 0.12, photo: 0.27 };
/** Rough half width and height of a thing at size 1. */
export const extent = (k: string) => ({ half: k === 'photo' ? 0.14 : kindOf(k)?.size ?? 0.09, height: TALL[k] ?? 0.26 });
const SPOTS = [[0.47, 0.37, -14], [-0.47, 0.4, 14], [0.54, 0.68, -14], [-0.54, 0.71, 14], [0.3, 1, -8], [-0.3, 1, 8]];
/** The place for photo number `p`: the one least in the way of what is there. */
export function photoSpot(items: Item[], p: number): Item {
  const over = (a: number, b: number, c: number, d: number) => Math.max(0, Math.min(b, d) - Math.max(a, c));
  const cost = SPOTS.map(([x, y], i) => items.reduce((sum, o) => {
    const { half, height } = isWords(o.k) ? { half: 0.31, height: 0.8 } : extent(o.k);
    return sum + over(x - 0.13, x + 0.13, o.x - half * o.s, o.x + half * o.s) * over(y, y + 0.26, o.y, o.y + height * o.s);
  }, i * 0.0005));
  const [x, y, r] = SPOTS[cost.indexOf(Math.min(...cost))];
  return { k: 'photo', x, y, z: 0, r, s: 1, p };
}
/** An arrangement with `count` photos added. */
export function withPhotos(items: Item[], count: number): Item[] {
  const all = [...items];
  for (let p = 0; p < count; p++) all.push(photoSpot(all, p));
  return all;
}

/** The arrangement of messages that carry none of their own. */
export const startItems = (presetId: string): Item[] => DESIGNS[presetId]?.items ?? [];
export const startMotion = (presetId: string): Motion => DESIGNS[presetId]?.motion ?? move('pop', 'none', 'none');
export const startLettering = (presetId: string): Lettering => ({ title: presetById(presetId)?.title ?? '', call: 'さん', ...(DESIGNS[presetId]?.letters ?? seal) });
