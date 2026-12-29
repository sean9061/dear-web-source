// Measurement events (requirements: create_start ... error). Anonymous device id, no personal data.
import type { EVENT_NAMES } from '@shared/message';

type Name = (typeof EVENT_NAMES)[number];
const KEY = 'webar.device';
function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
    return id;
  } catch { return 'nostorage-' + Math.random().toString(36).slice(2, 12); }
}

/** the message this visitor came from (?from=), kept until they send their own: the circulation rate */
export const PARENT_KEY = 'webar.parent';

let queue: { name: Name; token?: string; props?: Record<string, string | number | boolean | null>; ts: number }[] = [];
let timer: number | undefined;

export function flush() {
  timer = undefined;
  if (!queue.length) return;
  const body = JSON.stringify({ deviceId: deviceId(), events: queue.splice(0, 50) });
  if (!navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) {
    fetch('/api/events', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
  }
}

export function track(name: Name, token?: string, props?: Record<string, string | number | boolean | null>) {
  queue.push({ name, token, props, ts: Date.now() });
  if (!timer) timer = window.setTimeout(flush, 800);
}
addEventListener('pagehide', flush);
