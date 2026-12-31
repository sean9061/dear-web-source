// Emoji in what a sender types. An emoji is often several characters in a row (a face, a skin tone, a joiner, another face ...),
// so everything that counts, cuts or draws letters goes through letters() here.
import { EMOJI, TONED } from './emoji-list';
import { GLYPH_CHARS } from './glyph-chars';

const glyphs = new Set(GLYPH_CHARS), toned = new Set(TONED.split(' ')), known = new Set([...EMOJI.split(' '), ...toned]);
const TONE = /[\u{1F3FB}-\u{1F3FF}]/gu, SHOWN_AS = /[\uFE0E\uFE0F]/g; // U+FE0F after ❤ asks for the colored one, U+FE0E for the plain one
const ONE = String.raw`\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F)?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?\u20E3?`;
const LETTER = new RegExp(String.raw`\p{Regional_Indicator}{2}|${ONE}(?:\u200D${ONE})*|.[\uFE0E\uFE0F]?`, 'gsu');

/** What a reader sees as one letter, an emoji included. */
export const letters = (s: string): string[] => s.match(LETTER) ?? [];
export const countLetters = (s: string) => letters(s).length;

/** Which emoji a letter is, in the names of public/emoji; null for a letter that is drawn from a typeface. */
export function emojiOf(letter: string): { file: string; tone: string } | null {
  if (glyphs.has(letter)) return null;
  const plain = letter.replace(SHOWN_AS, ''), base = plain.replace(TONE, '');
  if (!known.has(base) || (glyphs.has(plain) && !letter.includes('\uFE0F'))) return null;
  const tone = toned.has(base) ? (plain.match(TONE) ?? []).map((t) => t.codePointAt(0)!.toString(16).at(-1)).join('') : '';
  return { file: [...base].map((c) => c.codePointAt(0)!.toString(16)).join('-'), tone };
}

/** The letter as we can draw it; '' if we cannot. */
export function drawable(letter: string): string {
  if (letter === '\n' || glyphs.has(letter) || emojiOf(letter)) return letter;
  const plain = letter.replace(SHOWN_AS, '');
  return glyphs.has(plain) ? plain : '';
}
