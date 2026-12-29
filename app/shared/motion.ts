// How a message makes its entrance: the movement, what happens at that moment, and what keeps falling around it.
// Drawn in src/three/motion.ts. Played when AR is placed, when the 3D view opens, and on もう一度.
import { z } from 'zod';

export const ENTERS = [
  { id: 'pop', label: 'ぽんっ' },
  { id: 'fall', label: '空から落ちる' },
  { id: 'grow', label: '床から生える' },
  { id: 'spin', label: 'くるくる' },
  { id: 'fly', label: '飛んでくる' },
  { id: 'box', label: '箱から飛び出す' },
] as const;
export const BURSTS = [
  { id: 'none', label: 'なし' },
  { id: 'cracker', label: 'クラッカー' },
  { id: 'firework', label: '花火' },
  { id: 'heart', label: 'ハート' },
  { id: 'magic', label: '光の輪' },
] as const;
export const AIRS = [
  { id: 'none', label: 'なし' },
  { id: 'snow', label: '雪' },
  { id: 'confetti', label: '紙吹雪' },
  { id: 'heart', label: 'ハート' },
  { id: 'star', label: '星' },
  { id: 'petal', label: '梅の花びら' },
] as const;

export type Enter = (typeof ENTERS)[number]['id'];
export type Burst = (typeof BURSTS)[number]['id'];
export type Air = (typeof AIRS)[number]['id'];

const ids = <T extends string>(list: readonly { id: T }[]) => list.map((i) => i.id) as [T, ...T[]];
export const motionSchema = z.object({ enter: z.enum(ids(ENTERS)), burst: z.enum(ids(BURSTS)), air: z.enum(ids(AIRS)) });
export type Motion = z.infer<typeof motionSchema>;
