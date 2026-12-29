// Where the page is running. In-app browsers (LINE, Discord, Instagram...) matter for camera and for "open in browser".
const ua = navigator.userAgent;
export const device = {
  ios: /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  android: /Android/.test(ua),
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
