// Where the page is running. In-app browsers (LINE, Discord, Instagram...) matter for camera and for "open in browser".
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
/** The first that fits: apps and other browsers also call themselves Chrome and Safari. */
const BROWSERS: [RegExp, string][] = [[/\bLine\//i, 'LINE'], [/Discord/i, 'Discord'], [/Instagram/i, 'Instagram'], [/FBAN|FBAV/, 'Facebook'], [/Twitter/i, 'X'], [/MicroMessenger/i, 'WeChat'], [/Edg(e|A|iOS)?\//, 'Edge'], [/SamsungBrowser/, 'Samsung'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']];
export const device = {
  ios,
  android,
  /** Only the kind, for the measurements: no model, no version. */
  os: ios ? 'iOS' : android ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : 'other',
  browser: BROWSERS.find(([is]) => is.test(ua))?.[1] ?? 'other',
  line: /\bLine\//i.test(ua),
  inApp: /\bLine\/|Discord|FBAN|FBAV|Instagram|Twitter|MicroMessenger/i.test(ua),
};

/** LINE opens the URL in the phone's default browser when it carries openExternalBrowser=1. */
export function externalBrowserUrl(href = location.href): string | null {
  if (!device.line) return null;
  const u = new URL(href);
  u.searchParams.set('openExternalBrowser', '1');
  return u.toString();
}
