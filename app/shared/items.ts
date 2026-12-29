// What can stand in a message, and where. The sender arranges these on the create page; the same list builds the
// 3D view and AR. Shapes are in src/three/objects. Units: meters and degrees; origin on the floor, front faces +Z.
import { z } from 'zod';
import { presetById, type Scene } from './presets';

export type ItemGroup = 'tree' | 'friend' | 'gift' | 'sweet' | 'deco' | 'animal' | 'lucky' | 'food' | 'play' | 'view' | 'party' | 'treat' | 'flower' | 'present' | 'pal';
/** The objects are offered by occasion: a group belongs to one, and can also offer objects of others (`also`). */
export const ITEM_GROUPS: { id: ItemGroup; label: string; scene: Scene; also?: string[] }[] = [
  { id: 'tree', label: 'ツリー', scene: 'christmas' },
  { id: 'friend', label: 'なかま', scene: 'christmas' },
  { id: 'gift', label: 'プレゼント', scene: 'christmas' },
  { id: 'sweet', label: 'お菓子', scene: 'christmas' },
  { id: 'deco', label: 'かざり', scene: 'christmas' },
  { id: 'lucky', label: '縁起もの', scene: 'newyear' },
  { id: 'animal', label: 'どうぶつ', scene: 'newyear' },
  { id: 'view', label: 'けしき', scene: 'newyear' },
  { id: 'food', label: 'ごちそう', scene: 'newyear' },
  { id: 'play', label: 'あそび', scene: 'newyear' },
  { id: 'party', label: 'パーティー', scene: 'birthday', also: ['star', 'candle'] },
  { id: 'treat', label: 'おやつ', scene: 'birthday', also: ['cake', 'cookie', 'cane'] },
  { id: 'flower', label: '花', scene: 'birthday' },
  { id: 'present', label: 'プレゼント', scene: 'birthday', also: ['gift', 'gifttall', 'giftpile', 'train'] },
  { id: 'pal', label: 'なかま', scene: 'birthday', also: ['bear', 'penguin', 'sheep'] },
];

interface Kind {
  id: string;
  label: string;
  group: ItemGroup;
  /** the sender can change its main color */
  tint?: boolean;
  /** height it starts at (things that hang in the air) */
  y?: number;
  /** rough radius on the floor, when it is a big one (0.08 otherwise) */
  size?: number;
}
export const KINDS = [
  { id: 'tree', label: 'ツリー', group: 'tree', tint: true, size: 0.18 },
  { id: 'snowtree', label: '雪のツリー', group: 'tree', size: 0.17 },
  { id: 'minitree', label: '鉢植えのツリー', group: 'tree', tint: true },
  { id: 'woodtree', label: '木のツリー', group: 'tree', size: 0.12 },

  { id: 'santa', label: 'サンタ', group: 'friend', size: 0.11 },
  { id: 'reindeer', label: 'トナカイ', group: 'friend', size: 0.1 },
  { id: 'snowman', label: '雪だるま', group: 'friend', tint: true, size: 0.12 },
  { id: 'bear', label: 'くま', group: 'friend', tint: true },
  { id: 'penguin', label: 'ペンギン', group: 'friend', tint: true },
  { id: 'gingerman', label: 'クッキーの人', group: 'friend' },
  { id: 'angel', label: '天使', group: 'friend', y: 0.4 },

  { id: 'gift', label: 'プレゼント', group: 'gift', tint: true },
  { id: 'gifttall', label: 'のっぽの箱', group: 'gift', tint: true },
  { id: 'giftpile', label: 'プレゼントの山', group: 'gift', tint: true, size: 0.1 },
  { id: 'stocking', label: 'くつした', group: 'gift', tint: true },
  { id: 'sack', label: 'サンタの袋', group: 'gift' },
  { id: 'sled', label: 'そり', group: 'gift', tint: true, size: 0.13 },

  { id: 'log', label: 'ブッシュドノエル', group: 'sweet', size: 0.13 },
  { id: 'cake', label: 'ケーキ', group: 'sweet', size: 0.11 },
  { id: 'house', label: 'お菓子の家', group: 'sweet', size: 0.15 },
  { id: 'cane', label: 'キャンディ', group: 'sweet', tint: true },
  { id: 'cookie', label: '星のクッキー', group: 'sweet', size: 0.11 },
  { id: 'cocoa', label: 'ココア', group: 'sweet', tint: true },

  { id: 'star', label: '星', group: 'deco', tint: true, y: 0.5 },
  { id: 'snowflake', label: '雪の結晶', group: 'deco', tint: true, y: 0.5 },
  { id: 'lights', label: '電飾', group: 'deco', y: 0.3, size: 0.33 },
  { id: 'wreath', label: 'リース', group: 'deco', tint: true, y: 0.35 },
  { id: 'bells', label: 'ベル', group: 'deco', tint: true, y: 0.4 },
  { id: 'ball', label: 'オーナメント', group: 'deco', tint: true },
  { id: 'candle', label: 'キャンドル', group: 'deco', tint: true },
  { id: 'lantern', label: 'ランタン', group: 'deco', tint: true },
  { id: 'globe', label: 'スノードーム', group: 'deco', tint: true },
  { id: 'poinsettia', label: 'ポインセチア', group: 'deco', tint: true },
  { id: 'train', label: '汽車', group: 'deco', tint: true, size: 0.15 },
  { id: 'fireplace', label: '暖炉', group: 'deco', size: 0.15 },

  { id: 'kadomatsu', label: '門松', group: 'lucky', tint: true, size: 0.1 },
  { id: 'kagami', label: '鏡もち', group: 'lucky', size: 0.1 },
  { id: 'daruma', label: 'だるま', group: 'lucky', tint: true },
  { id: 'shimenawa', label: 'しめ飾り', group: 'lucky', tint: true, y: 0.35 },
  { id: 'kozuchi', label: '打ち出の小づち', group: 'lucky', tint: true },
  { id: 'ema', label: '絵馬', group: 'lucky', tint: true, size: 0.1 },
  { id: 'koban', label: '小判', group: 'lucky', size: 0.1 },
  { id: 'tawara', label: '米俵', group: 'lucky', tint: true, size: 0.1 },
  { id: 'chochin', label: 'ちょうちん', group: 'lucky', tint: true, y: 0.45 },

  { id: 'sheep', label: 'ひつじ', group: 'animal', tint: true, size: 0.11 },
  { id: 'lamb', label: 'こひつじ', group: 'animal', tint: true },
  { id: 'shishi', label: '獅子舞', group: 'animal', size: 0.12 },
  { id: 'maneki', label: '招き猫', group: 'animal', tint: true },
  { id: 'crane', label: '鶴', group: 'animal', size: 0.1 },

  { id: 'fuji', label: '富士山', group: 'view', size: 0.3 },
  { id: 'hinode', label: '初日の出', group: 'view', y: 0.4, size: 0.16 },
  { id: 'torii', label: '鳥居', group: 'view', tint: true, size: 0.15 },
  { id: 'matsu', label: '松', group: 'view', size: 0.12 },
  { id: 'ume', label: '梅', group: 'view', tint: true, size: 0.11 },
  { id: 'sensu', label: '扇', group: 'view', tint: true, size: 0.17 },
  { id: 'kotatsu', label: 'こたつ', group: 'view', tint: true, size: 0.17 },

  { id: 'osechi', label: 'おせち', group: 'food', size: 0.11 },
  { id: 'zoni', label: 'お雑煮', group: 'food', tint: true },
  { id: 'tai', label: '鯛', group: 'food', size: 0.14 },
  { id: 'mikan', label: 'みかん', group: 'food', size: 0.1 },
  { id: 'shichirin', label: '七輪のもち', group: 'food' },

  { id: 'tako', label: '凧', group: 'play', tint: true, y: 0.45, size: 0.1 },
  { id: 'koma', label: 'こま', group: 'play', tint: true },
  { id: 'hagoita', label: '羽子板', group: 'play', tint: true },
  { id: 'kendama', label: 'けん玉', group: 'play', tint: true },
  { id: 'temari', label: '手まり', group: 'play', tint: true },
  { id: 'pochi', label: 'お年玉', group: 'play', tint: true },

  { id: 'bdcake', label: 'バースデーケーキ', group: 'party', tint: true, size: 0.17 },
  { id: 'balloons', label: '風船', group: 'party', tint: true, size: 0.12 },
  { id: 'heartballoon', label: 'ハートの風船', group: 'party', tint: true, size: 0.1 },
  { id: 'garland', label: '旗のかざり', group: 'party', y: 0.62, size: 0.4 },
  { id: 'partyhat', label: 'パーティーハット', group: 'party', tint: true },
  { id: 'popper', label: 'クラッカー', group: 'party', tint: true },
  { id: 'crown', label: '王冠', group: 'party', tint: true },
  { id: 'cupcake', label: 'カップケーキ', group: 'treat', tint: true },
  { id: 'macaron', label: 'マカロン', group: 'treat', size: 0.09 },
  { id: 'donut', label: 'ドーナツ', group: 'treat', tint: true, size: 0.09 },
  { id: 'pudding', label: 'プリン', group: 'treat', size: 0.09 },
  { id: 'juice', label: 'ジュース', group: 'treat', tint: true },
  { id: 'bouquet', label: '花束', group: 'flower', tint: true, size: 0.1 },
  { id: 'tulip', label: 'チューリップ', group: 'flower', tint: true },
  { id: 'sunflower', label: 'ひまわり', group: 'flower', tint: true },
  { id: 'rabbit', label: 'うさぎ', group: 'pal', tint: true },
  { id: 'chick', label: 'ひよこ', group: 'pal', tint: true },
] as const satisfies readonly Kind[];

/** `text` is all the words together; or they are taken apart into `title`, `name` and `body` (WORDS). `photo` floats, and `p` says
    which of the sender's photos it is. At most one of each, movable like the rest. */
export const WORDS = ['title', 'name', 'body'] as const;
export type KindId = (typeof KINDS)[number]['id'] | 'text' | (typeof WORDS)[number] | 'photo';
export const isWords = (k: string) => k === 'text' || (WORDS as readonly string[]).includes(k);
export const kindOf = (id: string): Kind | undefined => KINDS.find((k) => k.id === id);

export const TINTS = [
  { id: 'red', label: '赤', color: '#d8303f' },
  { id: 'green', label: '緑', color: '#2b9a56' },
  { id: 'gold', label: '金', color: '#f0b429' },
  { id: 'white', label: '白', color: '#f7f4ee' },
  { id: 'blue', label: '青', color: '#3f86d8' },
  { id: 'pink', label: 'ピンク', color: '#ff8fb4' },
] as const;
/** The objects the sender of this preset can choose from. */
export const groupsOf = (presetId: string) => { const scene = presetById(presetId)?.scene; return ITEM_GROUPS.filter((g) => g.scene === scene); };
export const kindsIn = (group: ItemGroup) => { const also = ITEM_GROUPS.find((g) => g.id === group)?.also ?? []; return [...KINDS.filter((k) => k.group === group), ...KINDS.filter((k) => also.includes(k.id))]; };
export const kindsOfScene = (scene: Scene) => ITEM_GROUPS.filter((g) => g.scene === scene).flatMap((g) => kindsIn(g.id));
export const tintColor = (id?: string) => TINTS.find((t) => t.id === id)?.color;

export const MAX_PHOTOS = 3;
export const ITEM_LIMITS = { count: 30, x: 0.7, z: 0.5, y: 1.2, minScale: 0.4, maxScale: 2.5 } as const;

const num = (min: number, max: number) => z.number().min(min).max(max);
export const itemSchema = z.object({
  k: z.enum(['text', ...WORDS, 'photo', ...KINDS.map((k) => k.id)] as [KindId, ...KindId[]]),
  x: num(-ITEM_LIMITS.x, ITEM_LIMITS.x),
  y: num(0, ITEM_LIMITS.y),
  z: num(-ITEM_LIMITS.z, ITEM_LIMITS.z),
  r: num(-180, 180),
  s: num(ITEM_LIMITS.minScale, ITEM_LIMITS.maxScale),
  c: z.enum(TINTS.map((t) => t.id) as [string, ...string[]]).optional(),
  p: num(0, MAX_PHOTOS - 1).int().optional(),
});
export type Item = z.infer<typeof itemSchema>;
export const itemsSchema = z.array(itemSchema).max(ITEM_LIMITS.count + MAX_PHOTOS, `飾りは${ITEM_LIMITS.count}個までです`)
  .refine((a) => {
    const n = (k: string) => a.filter((i) => i.k === k).length;
    return new Set(a.filter((i) => i.k === 'photo').map((i) => i.p ?? 0)).size === n('photo') && (n('text') === 1 ? WORDS.every((w) => !n(w)) : !n('text') && WORDS.every((w) => n(w) === 1));
  }, '配置を読み取れませんでした');
