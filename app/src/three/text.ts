// Outlines for the 3D letters. Only the characters a message uses are downloaded: public/glyphs has one file each
// (Noto Sans CJK JP, scripts/build-glyphs.mjs), public/fonts3d the other typefaces, 32 neighbours per file
// (scripts/build-lettering-fonts.mjs). What a typeface does not have is drawn in Noto. Emoji: emoji.ts.
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { jaModel, Parser } from 'budoux';
import { letters } from '@shared/emoji';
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

/** Break a message into lines of about `max` characters, keeping the sender's own line breaks. A line that is only a little too long
    stays whole (its letters are made smaller, lettering.ts); a longer one is cut between phrases, into parts of about the same length. */
export function splitLines(msg: string, max = 14, maxLines = 14): string[] {
  const cap = max + Math.round(max / 5);
  const out = msg.split('\n').flatMap((raw) => { const s = raw.trim(); return !s ? [] : lineWidth(s) <= cap ? [s] : evenly(phrases(s, max), cap); });
  return out.length > maxLines && max < 40 ? splitLines(msg, max + 2, maxLines) : out.slice(0, maxLines); // nothing that was written may be missing
}
/** in full-size characters; Latin letters are about half as wide */
export const lineWidth = (s: string) => letters(s).reduce((w, c) => w + (/^[ -~]$/.test(c) ? 0.56 : 1), 0);

let parser: Parser | null = null;
function phrases(s: string, max: number): string[] {
  const out: string[] = [];
  for (const p of (parser ??= new Parser(jaModel)).parse(s).flatMap((p) => p.split(/(?<= )/))) {
    if (out.length && !/[\p{L}\p{N}]/u.test(p)) { out[out.length - 1] += p; continue; } // a mark or an emoji stays with the word before it
    let rest = letters(p);
    while (lineWidth(rest.join('')) > max) { let n = 1; while (lineWidth(rest.slice(0, n + 1).join('')) <= max) n++; out.push(rest.slice(0, n).join('')); rest = rest.slice(n); }
    out.push(rest.join(''));
  }
  return out;
}
/** Lines of about the same length, cut after a comma or a full stop where that is possible, and not more of them than it takes. */
function evenly(parts: string[], cap: number): string[] {
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }];
  for (let i = 1; i <= parts.length; i++) {
    for (let j = i - 1; j >= 0; j--) {
      const line = parts.slice(j, i).join('').trim(), w = lineWidth(line);
      if (w > cap && j < i - 1) break;
      const cost = best[j].cost + 40 + (cap - w) ** 2 / 2 + (i === parts.length || /[。、！？!?.,…♪～〜]$/.test(line) ? 0 : 120);
      if (!best[i] || cost < best[i].cost) best[i] = { cost, from: j };
    }
  }
  const out: string[] = [];
  for (let i = parts.length; i > 0; i = best[i].from) out.unshift(parts.slice(best[i].from, i).join('').trim());
  return out.filter(Boolean);
}
