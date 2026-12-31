// What is being written, kept in this tab: the back button, a reload, or the phone closing a page in the background would lose it.
// Not the photos (too large for this place). Gone when the link is made or the tab is closed.
import { z } from 'zod';
import { CALLS, letteringSchema } from '@shared/lettering';
import { itemsSchema } from '@shared/items';
import { motionSchema } from '@shared/motion';
import { presetById } from '@shared/presets';

const KEY = 'webar.draft', DAY = 86_400_000;
const words = z.string().max(400);
const schema = z.object({
  at: z.number(), presetId: z.string().refine((id) => !!presetById(id)), step: z.number().int().min(0).max(6), designed: z.boolean(),
  title: words, recipientName: words, body: words, senderName: words, colorTheme: z.string(), call: z.enum(CALLS),
  style: letteringSchema.omit({ title: true, call: true }), motion: motionSchema, items: itemsSchema, /** how many there were */ photos: z.number(),
});
export type Draft = z.infer<typeof schema>;

export function saveDraft(d: Omit<Draft, 'at'>) { try { sessionStorage.setItem(KEY, JSON.stringify({ ...d, at: Date.now() })); } catch { /* full or closed */ } }
export function dropDraft() { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
/** For the same occasion only: a birthday card does not start with the words of a New Year card. */
export function findDraft(presetId: string): Draft | null {
  try {
    const d = schema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'));
    return d.success && Date.now() - d.data.at < DAY && presetById(d.data.presetId)!.scene === presetById(presetId)?.scene ? d.data : null;
  } catch { return null; }
}
