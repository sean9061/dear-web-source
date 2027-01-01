// Measurement events (requirements: create_start ... error). Anonymous device id, no personal data. What they are added up to is in
// worker/stats.ts; what is recorded has to match the privacy policy (room/Legal.tsx).
import type { EVENT_NAMES } from '@shared/message';
import { listSent } from './api';
import { device } from './env';

type Name = (typeof EVENT_NAMES)[number];
type Props = Record<string, string | number | boolean | null>;
const KEY = 'webar.device', OFF = 'webar.nocount';
let device_ = '';
/** On iPhones what is stored right after a link was opened can be gone seconds later, and one person was counted as two: the page keeps
 *  the id itself and stores it again. */
function deviceId(): string {
  try {
    device_ ||= localStorage.getItem(KEY) || crypto.randomUUID();
    if (localStorage.getItem(KEY) !== device_) localStorage.setItem(KEY, device_);
  } catch { device_ ||= 'nostorage-' + Math.random().toString(36).slice(2, 12); }
  return device_;
}

/** the message this visitor came from (?from=), kept until they send their own: the circulation rate */
export const PARENT_KEY = 'webar.parent';

/** Our own phones and automatic browsers are not customers: ?count=off on any page stops counting in that browser, ?count=on starts it again. */
const counted = (() => {
  if (navigator.webdriver && !import.meta.env.DEV) return false;
  try {
    const ask = new URLSearchParams(location.search).get('count');
    if (ask === 'off') localStorage.setItem(OFF, '1'); else if (ask === 'on') localStorage.removeItem(OFF);
    return !localStorage.getItem(OFF);
  } catch { return true; }
})();

let queue: { name: Name; token?: string; props?: Props; ts: number }[] = [];
let timer: number | undefined;

/** One request is one row in the database, so what happens within a few seconds goes together. */
export function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const body = JSON.stringify({ deviceId: deviceId(), env: { os: device.os, browser: device.browser }, events: queue.splice(0, 50) });
  if (!navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) {
    fetch('/api/events', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
  }
}

/** What senders do with their own message. All else that carries a token is a recipient's, and senders opening their own link are none. */
const SENDER: Name[] = ['create_complete', 'share_click'];
export function track(name: Name, token?: string, props?: Props) {
  if (!counted || (token && !SENDER.includes(name) && listSent().some((s) => s.token === token))) return;
  queue.push({ name, token, props, ts: Date.now() });
  if (!timer) timer = window.setTimeout(flush, 3000);
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); // iPhones may close a page without pagehide

const SITES: Record<string, string> = { 't.co': 'X', 'x.com': 'X', 'l.instagram.com': 'Instagram', 'instagram.com': 'Instagram', 'l.facebook.com': 'Facebook', 'lm.facebook.com': 'Facebook', 'm.facebook.com': 'Facebook', 'facebook.com': 'Facebook', 'line.me': 'LINE', 'liff.line.me': 'LINE' };
/** Where they come from: the name of the site or app, never the address of the page. ?utm_source=name in a link we post says it for sure. */
function cameFrom(): string {
  const said = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
  if (said && /^[a-z0-9_-]{1,24}$/.test(said)) return said;
  let host = '';
  try { host = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch { /* none */ }
  if (host && host !== location.hostname) return SITES[host] ?? (/^google\./.test(host) ? 'Google' : host.slice(0, 60));
  return device.inApp ? device.browser : '';
}
/** Once per loading of the page. */
export function trackVisit() {
  const page = { '': 'top', create: 'create', m: 'message' }[location.pathname.split('/')[1]] ?? 'other';
  track('visit', undefined, { page, from: cameFrom() });
}
/** How long until something can be seen, in ms. */
export const trackWait = (what: 'top' | 'message' | '3d' | 'ar', ms: number, token?: string) => track('shown', token, { what, ms: Math.round(ms) });
/** The same from the moment the page was asked for: only for the first page, and not if it lay in the background. */
let landing: string | null = document.hidden ? null : location.pathname;
document.addEventListener('visibilitychange', () => { landing = null; });
export function trackLanding(what: 'top' | 'message', token?: string) {
  if (landing === location.pathname) trackWait(what, performance.now(), token);
  landing = null;
}
