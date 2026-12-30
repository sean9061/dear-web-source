import { z } from 'zod';
import { shown } from './drawable';
import { itemsSchema, MAX_PHOTOS, type Item } from './items';
import { letteringSchema, type Lettering } from './lettering';
import { motionSchema, type Motion } from './motion';
import { PRESETS, presetById } from './presets';

export const LIMITS = { recipientName: 20, body: 100, senderName: 20, photoBytes: 2_000_000, photoLongSide: 1200 } as const;

export { stripUnsupported, unsupportedChars } from './drawable';

/** What the sender fills in (S-03〜S-07). Photos travel separately as files. */
export const messageInput = z
  .object({
    presetId: z.enum(PRESETS.map((p) => p.id) as [string, ...string[]]),
    recipientName: shown(LIMITS.recipientName), // empty: for anyone
    body: shown(LIMITS.body).refine((s) => s.split('\n').length <= 6, '改行は5回までです'),
    senderName: shown(LIMITS.senderName),
    colorTheme: z.string(),
    photoCount: z.number().int().min(0).max(MAX_PHOTOS),
    parentToken: z.string().max(64).optional(),
    items: itemsSchema.optional(),
    motion: motionSchema.optional(),
    lettering: letteringSchema.optional(),
  })
  .superRefine((m, ctx) => {
    const p = presetById(m.presetId)!;
    if (!p.themes.some((t) => t.id === m.colorTheme)) ctx.addIssue({ code: 'custom', path: ['colorTheme'], message: '色を選んでください' });
    if (!m.recipientName && !m.body && m.lettering?.title === '') ctx.addIssue({ code: 'custom', path: ['body'], message: '名前・見出し・メッセージのどれか1つは入れてください' });
    if (m.photoCount > p.photos) ctx.addIssue({ code: 'custom', path: ['photoCount'], message: `写真は${p.photos}枚までです` });
  });
export type MessageInput = z.infer<typeof messageInput>;

/** What the recipient's page gets (GET /api/messages/:token). */
export interface MessageView {
  token: string;
  presetId: string;
  recipientName: string;
  body: string;
  senderName: string;
  colorTheme: string;
  photos: { slot: number; url: string; width: number; height: number }[];
  /** the sender's arrangement; null = the preset's own */
  items: Item[] | null;
  motion: Motion | null;
  lettering: Lettering | null;
  expiresAt: number;
}

export const reportInput = z.object({
  token: z.string().max(64),
  reason: z.enum(['sexual', 'violent', 'harassment', 'privacy', 'spam', 'other']),
  detail: z.string().max(500).default(''),
});

export const EVENT_NAMES = [
  'create_start', 'create_complete', 'share_click', 'open', 'ar_level', 'camera_allow', 'camera_deny',
  'ar_placed', 'capture', 'create_own_click', 'external_browser_click', 'error',
  'visit', 'create_step', 'open_failed', 'envelope_open', 'shown',
] as const;
export const eventsInput = z.object({
  deviceId: z.string().min(8).max(64),
  env: z.object({ os: z.string().max(20), browser: z.string().max(20) }).optional(), // missing from pages loaded before it was added
  events: z.array(z.object({
    name: z.enum(EVENT_NAMES),
    token: z.string().max(64).optional(),
    props: z.record(z.string().max(30), z.union([z.string().max(300), z.number(), z.boolean(), z.null()])).optional(),
    ts: z.number().optional(),
  })).max(50),
});
