// How the 3D letters look: heading, form of address, typeface, material, layout, movement, sizes and colors.
// Drawn in src/three/lettering.ts. Stored as JSON in messages.lettering; null = the letters from before this existed.
import { z } from 'zod';
import { shown } from './drawable';

export const CALLS = ['さん', 'ちゃん', 'くん', '様', ''] as const;
/** The first is public/glyphs, the others public/fonts3d (scripts/build-lettering-fonts.mjs). */
export const FONTS = [
  { id: 'gothic', label: 'ゴシック' },
  { id: 'maru', label: 'まる' },
  { id: 'dela', label: 'ごくぶと' },
  { id: 'pop', label: 'ポップ' },
  { id: 'pen', label: 'てがき' },
  { id: 'fude', label: '筆' },
  { id: 'mincho', label: '明朝' },
  { id: 'dot', label: 'ドット' },
] as const;
export const LOOKS = [
  { id: 'plain', label: 'ふつう' },
  { id: 'outline', label: 'ふちどり' },
  { id: 'puffy', label: 'ぷっくり' },
  { id: 'metal', label: 'メタル' },
  { id: 'stripe', label: 'しましま' },
  { id: 'neon', label: 'ネオン' },
  { id: 'jelly', label: 'ゼリー' },
  { id: 'rainbow', label: 'にじ' },
] as const;
export const SHAPES = [
  { id: 'straight', label: 'まっすぐ' },
  { id: 'arc', label: 'アーチ' },
  { id: 'wave', label: 'なみ' },
  { id: 'slope', label: 'ななめ' },
  { id: 'round', label: 'ぐるり' },
  { id: 'tate', label: 'たてがき' },
] as const;
export const IDLES = [
  { id: 'still', label: 'うごかない' },
  { id: 'float', label: 'ゆらゆら' },
  { id: 'hop', label: 'ぴょこぴょこ' },
  { id: 'swing', label: 'ぶらぶら' },
  { id: 'turn', label: 'くるん' },
] as const;
export const LETTER_COLORS = [
  { id: 'white', label: '白', color: '#ffffff' },
  { id: 'ink', label: '黒', color: '#2b2740' },
  { id: 'red', label: '赤', color: '#d8303f' },
  { id: 'pink', label: 'ピンク', color: '#ff7fae' },
  { id: 'orange', label: 'オレンジ', color: '#f47b3a' },
  { id: 'gold', label: '金', color: '#f0b429' },
  { id: 'green', label: '緑', color: '#2b9a56' },
  { id: 'sky', label: '水色', color: '#5cc3f2' },
  { id: 'blue', label: '青', color: '#2f6fd0' },
  { id: 'purple', label: '紫', color: '#8a5be0' },
  { id: 'brown', label: '茶', color: '#7a4a2c' },
] as const;
/** The sender's name follows the message. */
export const PARTS = [
  { id: 'title', label: '見出し' },
  { id: 'name', label: '名前' },
  { id: 'body', label: 'メッセージ' },
] as const;
export type Part = (typeof PARTS)[number]['id'];
export const LETTER_LIMITS = { title: 20, minSize: 0.6, maxSize: 2, minThick: 0.3, maxThick: 3 } as const;

const ids = <T extends string>(list: readonly { id: T }[]) => list.map((i) => i.id) as [T, ...T[]];
const L = LETTER_LIMITS;
const size = z.number().min(L.minSize).max(L.maxSize);
const color = z.enum(ids(LETTER_COLORS)).optional();
export const letteringSchema = z.object({
  title: shown(L.title),
  call: z.enum(CALLS),
  font: z.enum(ids(FONTS)),
  look: z.enum(ids(LOOKS)),
  shape: z.enum(ids(SHAPES)),
  idle: z.enum(ids(IDLES)),
  thick: z.number().min(L.minThick).max(L.maxThick),
  size: z.object({ title: size, name: size, body: size }),
  /** left out = follows the message's color */
  color: z.object({ title: color, name: color, body: color }),
});
export type Lettering = z.infer<typeof letteringSchema>;
export type LetterFont = Lettering['font'];
export type LetterColor = (typeof LETTER_COLORS)[number]['id'];
export type LetterStyle = Omit<Lettering, 'title' | 'call'>;

export const PLAIN: LetterStyle = { font: 'gothic', look: 'plain', shape: 'straight', idle: 'still', thick: 1, size: { title: 1, name: 1, body: 1 }, color: {} };
/** Ready-made styles: one tap sets everything except the words. */
export const SETS: { id: string; label: string; style: LetterStyle }[] = [
  { id: 'seal', label: 'シール', style: { ...PLAIN, font: 'maru', look: 'outline', size: { title: 1, name: 1.25, body: 1 } } },
  { id: 'basic', label: 'シンプル', style: PLAIN },
  { id: 'gold', label: '金文字', style: { ...PLAIN, font: 'mincho', look: 'metal', thick: 1.4, size: { title: 1.1, name: 1.3, body: 1.05 }, color: { title: 'gold', name: 'gold', body: 'white' } } },
  { id: 'candy', label: 'キャンディ', style: { ...PLAIN, font: 'pop', look: 'stripe', shape: 'arc', idle: 'hop', thick: 1.6, size: { title: 1, name: 1.35, body: 1 }, color: { title: 'green', name: 'red', body: 'white' } } },
  { id: 'neon', label: 'ネオン', style: { ...PLAIN, font: 'maru', look: 'neon', thick: 0.6, size: { title: 1.1, name: 1.3, body: 1.05 }, color: { title: 'sky', name: 'pink', body: 'gold' } } },
  { id: 'fude', label: 'お習字', style: { ...PLAIN, font: 'fude', shape: 'tate', thick: 0.7, size: { title: 1, name: 1.35, body: 1.25 }, color: { title: 'red', name: 'ink', body: 'ink' } } },
  { id: 'game', label: 'ゲーム', style: { ...PLAIN, font: 'dot', idle: 'float', thick: 2.4, size: { title: 1.1, name: 1.4, body: 1.1 }, color: { title: 'sky', name: 'gold', body: 'white' } } },
  { id: 'festival', label: 'おまつり', style: { ...PLAIN, font: 'dela', look: 'rainbow', shape: 'wave', idle: 'swing', thick: 1.6, size: { title: 1, name: 1.35, body: 1 } } },
];

/** Messages from before the letters could be chosen. */
export const oldLettering = (title: string): Lettering => ({ title, call: 'さん', ...PLAIN });
/** 「さくらさん」; empty when the message has no name */
export const called = (name: string, l?: { call?: string } | null) => (name ? name + (l?.call ?? 'さん') : '');

/** 「ゆうとさん」: the sender, as they are spoken of. What already ends like that stays as it is. */
export const sender = (name: string) => { const n = name.trim().replace(/より$/, ''); return !n || /(さん|ちゃん|くん|君|様|さま|先生)$/.test(n) ? n : `${n}さん`; };
