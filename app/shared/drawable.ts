// Which characters can be drawn in 3D. Used by the create page (removes the others) and the API (rejects them).
import { z } from 'zod';
import { countLetters, drawable, letters } from './emoji';

/** Letters we cannot show in 3D. Newlines are allowed in the body. */
export const unsupportedChars = (s: string): string[] => [...new Set(letters(s).filter((l) => drawable(l) !== l))];
export const stripUnsupported = (s: string): string => letters(s).map(drawable).join('');
/** An emoji counts as one letter, and is at most about 30 characters long. */
export const shown = (max: number) =>
  z.string().trim().max(max * 32, `${max}文字までです`).refine((s) => countLetters(s) <= max, `${max}文字までです`).refine((s) => unsupportedChars(s).length === 0, '表示できない文字が入っています');
