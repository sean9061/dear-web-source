// Which characters can be drawn as 3D letters. Used by the create page (removes the others) and the API (rejects them).
import { z } from 'zod';
import { GLYPH_CHARS } from './glyph-chars';

const glyphSet = new Set(GLYPH_CHARS);
/** Characters we cannot show in 3D (emoji etc.). Newlines are allowed in the body. */
export function unsupportedChars(s: string): string[] {
  return [...new Set([...s].filter((c) => c !== '\n' && !glyphSet.has(c)))];
}
export function stripUnsupported(s: string): string {
  return [...s].filter((c) => c === '\n' || glyphSet.has(c)).join('');
}
export const shown = (max: number) =>
  z.string().trim().max(max, `${max}文字までです`).refine((s) => unsupportedChars(s).length === 0, '表示できない文字が入っています');
