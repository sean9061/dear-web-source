// Presets the sender can pick. Shapes and animation are built in src/three/presets/<id>.ts; everything a sender
// can choose (colors, photo count, limits) is here so the app and the API check the same rules.
export type Scene = 'christmas' | 'birthday' | 'newyear';

export interface Theme { id: string; label: string; color: string }
export interface Preset {
  id: string;
  scene: Scene;
  name: string;
  title: string; // fixed greeting shown in 3D
  photos: number; // how many photos the sender can add
  themes: Theme[];
}

export const SCENES: { id: Scene; label: string; emoji: string; available: boolean }[] = [
  { id: 'newyear', label: '年賀', emoji: '🎍', available: true },
  { id: 'birthday', label: '誕生日', emoji: '🎂', available: true },
  { id: 'christmas', label: 'クリスマス', emoji: '🎄', available: true },
];

const T = {
  red: { id: 'red', label: 'あか', color: '#d8303f' },
  pink: { id: 'pink', label: 'ピンク', color: '#ff6fa8' },
  gold: { id: 'gold', label: 'きん', color: '#e0a526' },
  yellow: { id: 'yellow', label: 'きいろ', color: '#f5b82e' },
  green: { id: 'green', label: 'みどり', color: '#2fa866' },
  sky: { id: 'sky', label: 'みずいろ', color: '#3fa7f5' },
  blue: { id: 'blue', label: 'あお', color: '#3a7bd5' },
  purple: { id: 'purple', label: 'むらさき', color: '#8a5be0' },
} as const satisfies Record<string, Theme>;
type Color = keyof typeof T;
const of = (scene: Scene) => (id: string, name: string, title: string, ...colors: Color[]): Preset => ({ id, scene, name, title, photos: 3, themes: colors.map((c) => T[c]) });
const newyear = of('newyear'), christmas = of('christmas'), birthday = of('birthday');

/** Ready-made designs, in the order they are offered. The first color is the one it starts with; what stands where, the letters and
 *  the entrance are in designs.ts. An id stays in messages that were sent: do not reuse or remove one. */
export const PRESETS: Preset[] = [
  newyear('newyear-sheep', 'ひつじの年賀状', 'あけましておめでとう', 'red', 'pink', 'gold', 'blue', 'green'),
  newyear('newyear-fude', '筆のたて書き', '謹賀新年', 'red', 'gold', 'purple', 'blue', 'green'),
  newyear('newyear-tate', '親子ひつじ', '賀正', 'red', 'pink', 'gold', 'blue', 'green'),
  newyear('newyear-kin', '金のたて書き', '迎春', 'gold', 'red', 'purple', 'blue', 'green'),
  newyear('newyear-fuji', '富士と初日の出', '謹賀新年', 'red', 'gold', 'blue', 'purple', 'green'),
  newyear('newyear-lucky', '福よこい', '開運招福', 'red', 'gold', 'purple', 'blue', 'green'),
  newyear('newyear-kotatsu', 'こたつでぬくぬく', 'あけおめ！', 'red', 'pink', 'green', 'blue', 'yellow'),
  newyear('newyear-shrine', '初もうで', '迎春', 'red', 'gold', 'purple', 'blue', 'pink'),
  newyear('newyear-feast', 'おせちで乾杯', '新年おめでとう', 'red', 'gold', 'green', 'blue', 'pink'),
  newyear('newyear-play', 'お正月あそび', 'Happy New Year', 'sky', 'red', 'yellow', 'pink', 'green'),
  newyear('newyear-ume', '梅と鶴', '賀正', 'pink', 'red', 'gold', 'purple', 'blue'),

  christmas('xmas-tree', 'きらきらツリー', 'Merry Christmas', 'red', 'gold', 'blue', 'pink', 'green'),
  christmas('xmas-santa', 'サンタがきたよ', 'メリークリスマス', 'red', 'green', 'gold', 'blue', 'pink'),
  christmas('xmas-snow', '雪だるまの広場', 'Merry Christmas', 'sky', 'blue', 'red', 'purple', 'pink'),
  christmas('xmas-sweets', 'お菓子の国', 'Sweet Christmas', 'pink', 'red', 'green', 'gold', 'purple'),
  christmas('xmas-fire', '暖炉のまえで', 'メリークリスマス', 'red', 'green', 'gold', 'blue', 'pink'),
  christmas('xmas-night', '聖なる夜', 'Holy Night', 'gold', 'purple', 'blue', 'red', 'green'),

  birthday('birthday-cake', 'バースデーケーキ', 'Happy Birthday', 'pink', 'sky', 'yellow', 'purple', 'green'),
  birthday('birthday-party', 'みんなでパーティー', 'お誕生日おめでとう', 'sky', 'pink', 'yellow', 'green', 'purple'),
  birthday('birthday-flower', '花をおくる', 'Happy Birthday', 'pink', 'red', 'purple', 'yellow', 'sky'),
  birthday('birthday-sweets', 'おやつの時間', 'おたんじょうび', 'pink', 'sky', 'green', 'yellow', 'purple'),
  birthday('birthday-friends', 'なかよし', 'おめでとう！', 'yellow', 'pink', 'sky', 'green', 'purple'),
  birthday('birthday-royal', 'きょうの主役', 'HAPPY BIRTHDAY', 'purple', 'red', 'blue', 'gold', 'pink'),
];

export const presetById = (id: string) => PRESETS.find((p) => p.id === id);
/** What a greeting is called when it is handed over. */
export const CARD: Record<Scene, string> = { newyear: '年賀状', birthday: 'バースデーカード', christmas: 'クリスマスカード' };
export const presetsOf = (scene: Scene) => PRESETS.filter((p) => p.scene === scene);
