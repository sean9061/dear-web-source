import { within } from './load';
import type { MessageInput, MessageView } from '@shared/message';

export interface PhotoUpload { blob: Blob; width: number; height: number; moderation: string }

export async function createMessage(input: MessageInput, photos: PhotoUpload[]) {
  const form = new FormData();
  form.set('data', JSON.stringify(input));
  photos.forEach((p, i) => {
    form.set(`photo${i}`, p.blob, `photo${i}.jpg`);
    form.set(`photo${i}_meta`, JSON.stringify({ width: p.width, height: p.height, moderation: p.moderation }));
  });
  const r = await fetch('/api/messages', { method: 'POST', body: form, signal: within(90_000) }).catch(() => null);
  if (!r) throw new Error('通信できませんでした。電波のよい所で、もう一度押してください');
  const j = await r.json().catch(() => ({}));
  if (r.status === 429 && j.error === 'too_many') throw new Error('混み合っています。1分ほど待って、もう一度押してください');
  if (r.status === 413) throw new Error('写真が大きすぎて送れませんでした。別の写真でお試しください');
  if (r.status === 400) throw new Error('内容を受け付けられませんでした。文章や写真を見直してください');
  if (!r.ok || !j.token) throw new Error('いまリンクを作れません。しばらくしてから、もう一度押してください');
  return j as { token: string; editToken: string; expiresAt: number };
}

export type FetchResult = { ok: true; message: MessageView } | { ok: false; reason: 'not_found' | 'expired' | 'stopped' | 'deleted' | 'network' };
export async function fetchMessage(token: string): Promise<FetchResult> {
  try {
    const r = await fetch(`/api/messages/${encodeURIComponent(token)}`, { signal: within(20_000) });
    const j = await r.json();
    if (r.ok) return { ok: true, message: j };
    if (r.status === 404) return { ok: false, reason: 'not_found' };
    // 429, 500 and so on: the greeting is there, only not now
    return { ok: false, reason: j.error === 'expired' || j.error === 'stopped' || j.error === 'deleted' ? j.error : 'network' };
  } catch { return { ok: false, reason: 'network' }; }
}

export async function deleteMessage(token: string, editToken: string) {
  const r = await fetch(`/api/messages/${encodeURIComponent(token)}`, { method: 'DELETE', headers: { 'x-edit-token': editToken } });
  if (!r.ok && r.status !== 404) throw new Error('削除できませんでした'); // 404: it is gone already
}

export async function sendReport(token: string, reason: string, detail: string) {
  const r = await fetch('/api/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, reason, detail }) });
  if (!r.ok) throw new Error('送れませんでした');
}

// Messages this device sent, with their edit tokens (to delete them from the top page).
const SENT = 'webar.sent';
export interface SentItem { token: string; editToken: string; recipientName: string; /** missing in what was sent before 2027 */ senderName?: string; /** さん, ちゃん ... (さん if missing) */ call?: string; /** heading, to tell messages without a name apart */ title?: string; presetId: string; createdAt: number }
/** false: this browser keeps nothing, so the message cannot be deleted from here later. */
export function rememberSent(item: SentItem): boolean {
  try { localStorage.setItem(SENT, JSON.stringify([item, ...listSent()].slice(0, 500))); return true; } catch { return false; }
}
/** Newest first, without those that have expired (30 days). */
export function listSent(): SentItem[] {
  try { const all = JSON.parse(localStorage.getItem(SENT) || '[]'); return Array.isArray(all) ? all.filter((s) => s?.token && s.createdAt > Date.now() - 30 * 86_400_000) : []; } catch { return []; }
}
export function forgetSent(token: string) {
  try { localStorage.setItem(SENT, JSON.stringify(listSent().filter((s) => s.token !== token))); } catch { /* ignore */ }
}
