// Outlines for the 3D letters. Only the characters a message uses are downloaded: public/glyphs has one file each
// (Noto Sans CJK JP, scripts/build-glyphs.mjs), public/fonts3d the other typefaces, 32 neighbours per file
// (scripts/build-lettering-fonts.mjs). What a typeface does not have is drawn in Noto. Emoji: emoji.ts.
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { countLetters, letters } from '@shared/emoji';
import type { LetterFont } from '@shared/lettering';
import { getFile } from '@/lib/load';
import { isEmoji, loadEmoji } from './emoji';

type Meta = Omit<FontData, 'glyphs'> & { chars: string };
let metaPromise: Promise<{ meta: Meta; have: Set<string> }> | null = null;
const glyphCache = new Map<string, unknown>();

type Glyphs = Record<string, { ha: number; o: string }>;
const files = new Map<string, Promise<unknown>>();
const getJson = <T>(url: string) => {
  if (!files.has(url)) files.set(url, getFile<T>(url).catch((e) => { files.delete(url); throw e; }));
  return files.get(url) as Promise<T>;
};

/** "dx dy dx dy;..." on a grid of half units, to three's outline commands */
function outline(packed: string): string {
  return packed.split(';').filter(Boolean).map((ring) => {
    const d = ring.split(' ').map(Number);
    let x = 0, y = 0, out = '';
    for (let i = 0; i < d.length; i += 2) { x += d[i] * 2; y += d[i + 1] * 2; out += `${i ? 'l' : 'm'} ${x} ${y} `; }
    return out;
  }).join('').trim();
}
async function chosenGlyphs(font: LetterFont, text: string): Promise<Glyphs> {
  const have = new Set(await getJson<string[]>(`/fonts3d/${font}/blocks.json`));
  const chars = new Set(text), blocks = [...new Set([...chars].map((c) => (c.codePointAt(0)! >> 5).toString(16)))].filter((b) => have.has(b));
  const out: Glyphs = {};
  for (const part of await Promise.all(blocks.map((b) => getJson<Record<string, [number, string]>>(`/fonts3d/${font}/${b}.json`)))) {
    for (const c of chars) if (part[c]) out[c] = { ha: part[c][0], o: outline(part[c][1]) };
  }
  return out;
}

export async function loadFont(all: string, chosen: LetterFont = 'gothic'): Promise<Font> {
  const text = letters(all).filter((l) => !isEmoji(l)).join(''), emoji = loadEmoji(all);
  // a typeface that does not load is no reason to show nothing
  const own = chosen === 'gothic' ? {} : await chosenGlyphs(chosen, text.replace(/\n/g, '')).catch((): Glyphs => ({}));
  // a failure is not kept: the next call tries again
  metaPromise ??= getFile<Meta>('/glyphs/meta.json').then((meta) => ({ meta, have: new Set(meta.chars) })).catch((e) => { metaPromise = null; throw e; });
  const { meta, have } = await metaPromise;
  const chars = [...new Set([...text.replace(/\n/g, ''), ' '])].filter((c) => have.has(c) && !own[c]);
  await Promise.all(chars.filter((c) => !glyphCache.has(c)).map(async (c) => {
    glyphCache.set(c, await getFile(`/glyphs/${c.codePointAt(0)!.toString(16)}.json`)); // a greeting with a letter missing is worse than one shown as plain text
  }));
  await emoji;
  const { chars: _all, ...metrics } = meta;
  const glyphs: Record<string, unknown> = { ...own };
  for (const c of chars) if (glyphCache.has(c)) glyphs[c] = glyphCache.get(c);
  return new Font({ ...metrics, glyphs } as unknown as FontData);
}

/** Break a message into lines of at most `max` characters, keeping the sender's own line breaks. */
export function splitLines(msg: string, max = 14, maxLines = 14): string[] {
  const out: string[] = [];
  for (const raw of msg.split('\n')) {
    let s = raw.trim();
    while (countLetters(s) > max) { const a = letters(s); out.push(a.slice(0, max).join('')); s = a.slice(max).join(''); }
    if (s) out.push(s);
  }
  return out.slice(0, maxLines);
}
