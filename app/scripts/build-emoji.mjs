// Build public/emoji/<base>.json and shared/emoji-list.ts: emoji as flat colored shapes, for the 3D letters (src/three/emoji.ts).
// One file per emoji with all its skin tones, so a message downloads only the ones it uses.
//   node scripts/build-emoji.mjs <folder with 1f600.svg ...> [sheet.png]
// The drawings are Twemoji (npm @discordapp/twemoji, dist/svg; CC BY 4.0, named in public/emoji/LICENSE.txt and on /terms).
// With a sheet, what came out is drawn beside the original and the worst matches are listed.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import polygonClipping from 'polygon-clipping';

const [dir, sheet] = process.argv.slice(2);
const OUT = new URL('../public/emoji/', import.meta.url).pathname, LIST = new URL('../shared/emoji-list.ts', import.meta.url).pathname;
const BOX = 36, GRID = 20, TOL = 0.8; // the drawings are 36 units wide; 20 steps each. Curves become straight lines within a step
const TONE = /^1f3f[b-f]$/;

const exe = process.env.CHROME || `${process.env.HOME}/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', (e) => console.error(String(e)));
const three = new URL('../node_modules/three/', import.meta.url);
await page.route('http://build/**', (r) => {
  const p = new URL(r.request().url()).pathname;
  if (p === '/') return r.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>' });
  try { return r.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('.' + p, three)) }); } catch { return r.fulfill({ status: 404 }); }
});
await page.goto('http://build/');

/** The browser reads the drawings (SVGLoader needs a DOM): colored areas from back to front, each an outline and its holes. */
const read = (svgs) => page.evaluate(async (svgs) => {
  const { SVGLoader } = await import('/examples/jsm/loaders/SVGLoader.js');
  const { Color } = await import('three');
  const loader = new SVGLoader();
  return svgs.map((svg) => {
    const areas = [], { paths } = loader.parse(svg);
    for (const p of paths) {
      const s = p.userData.style;
      if (s.fill === 'none' || s.fill === 'transparent') continue;
      const c = new Color().setStyle(s.fill ?? '#000'), o = (s.opacity ?? 1) * (s.fillOpacity ?? 1);
      if (o <= 0.01) continue;
      const xy = (ring) => ring.map((v) => [v.x, v.y]);
      areas.push({ color: c.getHexString(), opacity: o, rule: s.fillRule === 'evenodd' ? 'evenodd' : 'nonzero', rings: p.subPaths.map((q) => xy(q.getPoints(12))),
        polys: SVGLoader.createShapes(p).map((q) => { const e = q.extractPoints(12); return [e.shape, ...e.holes].map(xy); }) });
    }
    return areas;
  });
}, svgs);

function simplify(p, tol) { // Douglas-Peucker
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p.at(-1), len = Math.hypot(bx - ax, by - ay) || 1e-9;
  let far = 0, d = 0;
  for (let i = 1; i < p.length - 1; i++) { const e = Math.abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / len; if (e > d) { d = e; far = i; } }
  return d <= tol ? [p[0], p.at(-1)] : [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify(p.slice(far), tol)];
}
const area = (r) => { let a = 0; r.forEach(([x, y], i) => { const [u, v] = r[(i + 1) % r.length]; a += x * v - u * y; }); return a / 2; };
/** One closed ring on the grid, y upwards, middle of the drawing = 0; null when nothing is left of it. */
function ring(points, dy, tol = TOL) {
  const p = points.map(([x, y]) => [(x - BOX / 2) * GRID, (BOX / 2 - y - dy) * GRID]);
  if (p.length > 1 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.01) p.pop();
  if (p.length < 3) return null;
  let far = 0, d = -1;
  p.forEach(([a, b], i) => { const e = (a - p[0][0]) ** 2 + (b - p[0][1]) ** 2; if (e > d) { d = e; far = i; } });
  const cut = [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify([...p.slice(far), p[0]], tol).slice(0, -1)].map((q) => q.map(Math.round));
  const out = cut.filter((q, i) => { const n = cut[(i + 1) % cut.length]; return q[0] !== n[0] || q[1] !== n[1]; });
  return out.length > 2 && Math.abs(area(out)) > 12 ? out : null;
}
const pack = (polys) => polys.map((rings) => rings.map((r) => { let x = 0, y = 0; return r.flatMap(([a, b]) => { const d = [a - x, b - y]; x = a; y = b; return d; }).join(' '); }).join(';')).join('|');
const box = (polys) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [r] of polys) for (const [x, y] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };

/** What the browser fills for these outlines, against two ways to cut them into polygons: SVGLoader's goes wrong where an outline
    crosses itself, "inside an odd number of times" where two outlines overlap. */
const total = (polys) => polys.reduce((s, [o, ...h]) => s + Math.abs(area(o)) - h.reduce((t, r) => t + Math.abs(area(r)), 0), 0);
async function polygons(a) {
  const rings = a.rings.filter((r) => r.length > 2);
  if (!rings.length) return [];
  let odd = null;
  try { odd = polygonClipping.xor(...rings.map((r) => [r])); } catch { return a.polys; }
  odd = odd.map((p) => p.map((r) => r.slice(0, -1)));
  if (Math.abs(total(odd) - total(a.polys)) < 0.02 * total(odd) + 0.02) return a.polys;
  const miss = await page.evaluate(([rings, rule, ways]) => {
    const g = document.createElement('canvas').getContext('2d');
    const path = (rs) => { const p = new Path2D(); for (const r of rs) { r.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); p.closePath(); } return p; };
    const real = path(rings), all = ways.map((w) => w.map(path)), n = ways.map(() => 0);
    for (let x = 0.2; x < 36; x += 0.4) for (let y = 0.2; y < 36; y += 0.4) { const want = g.isPointInPath(real, x, y, rule); all.forEach((w, i) => { if (w.some((p) => g.isPointInPath(p, x, y, 'evenodd')) !== want) n[i]++; }); }
    return n;
  }, [rings, a.rule, [a.polys, odd]]);
  return miss[1] < miss[0] ? odd : a.polys;
}
const under = (hex, below, o) => hex.match(/../g).map((h, i) => Math.round(parseInt(h, 16) * o + parseInt(below.slice(i * 2, i * 2 + 2), 16) * (1 - o)).toString(16).padStart(2, '0')).join('');
/** A see-through area becomes one solid piece for each color below it. */
function solid(areas) {
  const out = [];
  for (const a of areas) {
    if (a.opacity > 0.99) { out.push(a); continue; }
    let rest = a.polys;
    const pieces = [];
    for (const b of [...out].reverse()) {
      if (!rest.length) break;
      const p = polygonClipping.intersection(rest, b.polys);
      if (p.length) { pieces.push({ color: under(a.color, b.color, a.opacity), polys: p }); rest = polygonClipping.difference(rest, b.polys); }
    }
    if (rest.length) pieces.push({ color: under(a.color, 'ffffff', a.opacity), polys: rest });
    out.push(...pieces);
  }
  return out;
}

const files = readdirSync(dir).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)).filter((id) => !TONE.test(id));
const groups = new Map(), toned = new Set(), odd = [];
let points = 0;
for (let i = 0; i < files.length; i += 250) {
  const ids = files.slice(i, i + 250), svgs = ids.map((id) => readFileSync(`${dir}/${id}.svg`, 'utf8'));
  const drawings = await read(svgs);
  for (const [n, found] of drawings.entries()) {
    for (const a of found) a.polys = await polygons(a);
    const id = ids[n], parts = id.split('-').filter((c) => c !== 'fe0f'), tone = parts.filter((c) => TONE.test(c)).map((c) => c.at(-1)).join(''), base = parts.filter((c) => !TONE.test(c)).join('-');
    const dy = +(svgs[n].match(/viewBox="0 0 36 ([\d.]+)"/)?.[1] ?? 36) - 36; // one drawing is less tall
    const seen = [], out = [];
    for (const a of solid(found)) {
      const polys = a.polys.map((rings) => { const [o, ...h] = rings.map((r) => ring(r, -dy / 2)); return o ? [o, ...h.filter(Boolean)] : null; }).filter(Boolean);
      if (!polys.length) continue;
      // an area stands a step higher than the areas it covers
      const b = box(polys), level = Math.max(0, ...seen.filter((s) => s.b[0] < b[2] && s.b[2] > b[0] && s.b[1] < b[3] && s.b[3] > b[1]).map((s) => s.level + 1));
      seen.push({ b, level });
      out.push([a.color, level, polys]);
    }
    // the outline of everything together, for the wider plate behind the letters
    let whole = [];
    // the library stumbles over some meeting points; in another order they do not meet
    const all = out.map(([, , p]) => p), ways = [() => polygonClipping.union(...all), () => [...all].reverse().reduce((w, p) => polygonClipping.union(w, p)), () => all.map((p, i) => p.map((r) => r.map((q) => q.map(([x, y]) => [x + i * 0.013, y + i * 0.017])))).reduce((w, p) => polygonClipping.union(w, p))];
    for (const way of ways) { try { whole = way(); break; } catch { /* next */ } }
    if (!whole.length && out.length) odd.push(id + ' no outline');
    whole = whole.map((rings) => { const [o, ...h] = rings.map((r) => ring(r.map(([x, y]) => [x / GRID + BOX / 2, BOX / 2 - y / GRID]), 0, 3)); return o ? [o, ...h.filter((r) => r && Math.abs(area(r)) > 6000)] : null; }).filter(Boolean);
    if (!out.length || !whole.length) { odd.push(id + ' empty'); continue; }
    points += out.reduce((s, [, , p]) => s + p.flat(2).length / 2, 0);
    if (!groups.has(base)) groups.set(base, {});
    groups.get(base)[tone] = [pack(whole), ...out.map(([c, l, p]) => [c, l, pack(p)])];
    if (tone) toned.add(base);
  }
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let bytes = 0;
const list = { plain: [], toned: [] };
for (const [base, g] of groups) {
  const body = JSON.stringify(g);
  bytes += body.length;
  writeFileSync(`${OUT}${base}.json`, body);
  (toned.has(base) ? list.toned : list.plain).push(String.fromCodePoint(...base.split('-').map((h) => parseInt(h, 16))));
}
writeFileSync(OUT + 'LICENSE.txt', `The shapes in this folder were converted from Twemoji 17.0.3 (https://github.com/jdecked/twemoji):
curves became straight lines, and each colored area got a height.
Graphics copyright (c) 2014-2021 Twitter, (c) 2022-present Jason Sofonia & Justine De Caires, licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
`);
writeFileSync(LIST, `// Generated by scripts/build-emoji.mjs: emoji that have 3D shapes in public/emoji/, without U+FE0F, with spaces between them.
export const EMOJI = ${JSON.stringify(list.plain.join(' '))};
/** these also come in skin tones */
export const TONED = ${JSON.stringify(list.toned.join(' '))};
`);
console.log(groups.size, 'files,', (bytes / groups.size / 1024).toFixed(1), 'KB average,', (bytes / 1e6).toFixed(1), 'MB;', Math.round(points / files.length), 'points per emoji');
if (odd.length) console.log('to look at:', odd.join(', '));

if (sheet) {
  // draw each result flat over a copy of the original and count how many pixels differ
  const all = files.flatMap((id) => { const parts = id.split('-').filter((c) => c !== 'fe0f'), g = groups.get(parts.filter((c) => !TONE.test(c)).join('-'))?.[parts.filter((c) => TONE.test(c)).map((c) => c.at(-1)).join('')]; return g ? [[id, g]] : []; });
  const worst = [];
  for (let i = 0; i < all.length; i += 400) worst.push(...await page.evaluate(async ([list, G]) => {
    const N = 72, make = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true }); };
    const out = [];
    await Promise.all(list.map(async ([id, [, ...areas], svg]) => {
      const a = make(), b = make(), img = new Image();
      img.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg width="72" height="72" '));
      await img.decode();
      for (const g of [a, b]) { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); }
      a.drawImage(img, 0, 0, N, N);
      for (const [color, , polys] of areas) {
        b.fillStyle = '#' + color; b.beginPath();
        for (const r of polys.split(/[|;]/)) { const d = r.split(' ').map(Number); let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; b[i ? 'lineTo' : 'moveTo']((x / G + 18) * N / 36, (18 - y / G) * N / 36); } b.closePath(); }
        b.fill('evenodd');
      }
      const p = a.getImageData(0, 0, N, N).data, q = b.getImageData(0, 0, N, N).data;
      let bad = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 150) bad++;
      out.push([id, bad / N / N, a.canvas.toDataURL(), b.canvas.toDataURL()]);
    }));
    return out;
  }, [all.slice(i, i + 400).map(([id, g]) => [id, g, readFileSync(`${dir}/${id}.svg`, 'utf8')]), GRID]));
  worst.sort((a, b) => b[1] - a[1]);
  console.log('differ in more than 1% of the pixels:', worst.filter((w) => w[1] > 0.01).length, '| worst:', worst.slice(0, 12).map((w) => `${w[0]} ${(w[1] * 100).toFixed(1)}%`).join(', '));
  await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(8,1fr);font:10px sans-serif">${worst.slice(0, 56).map(([id, d, a, b]) => `<div><img src="${a}"><img src="${b}"><br>${id.slice(0, 24)} ${(d * 100).toFixed(1)}%</div>`).join('')}`);
  await page.screenshot({ path: sheet, fullPage: true });
}
await browser.close();
