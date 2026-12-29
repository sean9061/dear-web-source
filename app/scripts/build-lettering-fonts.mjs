// Build public/fonts3d/<font>/<block>.json: the extra typefaces a sender can choose for the 3D letters (shared/lettering.ts).
// 32 neighbouring characters per file, so a message downloads a few small files and the number of files stays low.
// Only characters that Noto Sans CJK JP has here too (shared/glyph-chars.ts); what a typeface lacks is drawn in Noto.
//   node scripts/build-lettering-fonts.mjs <folder with maru.ttf, dela.ttf ...>
// All from Google Fonts (github.com/google/fonts, OFL 1.1); copyright lines go to public/fonts3d/LICENSE.txt.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';

const FONTS = {
  maru: 'mplusrounded1c/MPLUSRounded1c-Black',
  dela: 'delagothicone/DelaGothicOne-Regular',
  pop: 'mochiypopone/MochiyPopOne-Regular',
  pen: 'yuseimagic/YuseiMagic-Regular',
  fude: 'yujiboku/YujiBoku-Regular',
  mincho: 'shipporiminchob1/ShipporiMinchoB1-ExtraBold',
  dot: 'dotgothic16/DotGothic16-Regular',
};
const dir = process.argv[2];
const OUT = new URL('../public/fonts3d/', import.meta.url).pathname;
const { chars } = JSON.parse(readFileSync(new URL('../public/glyphs/meta.json', import.meta.url), 'utf8'));
const licences = [];

/** Curves become just enough straight lines (0.2% of the letter size): brush and Mincho letters have hundreds of points
    otherwise, too many triangles for a phone. Written as "dx dy dx dy ...", one contour after another with ";". */
const GRID = 100000 / 72 / 2; // units per em; src/three/text.ts multiplies by 2 to get the scale of public/glyphs
function outline(commands, upem) {
  const contours = [];
  let pts = [], x = 0, y = 0;
  const end = () => { if (pts.length > 2) contours.push(pts); pts = []; };
  for (const c of commands) {
    if (c.type === 'M') { end(); pts = [[c.x, c.y]]; }
    else if (c.type === 'L') pts.push([c.x, c.y]);
    else if (c.type === 'Q') for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push([u * u * x + 2 * u * t * c.x1 + t * t * c.x, u * u * y + 2 * u * t * c.y1 + t * t * c.y]); }
    else if (c.type === 'C') for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; pts.push([u ** 3 * x + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * y + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t ** 3 * c.y]); }
    if (c.x !== undefined) { x = c.x; y = c.y; }
  }
  end();
  return contours.map((p) => {
    let [px, py] = [0, 0], out = [], last = '';
    const [fx, fy] = p[0], [lx, ly] = p.at(-1);
    if (fx === lx && fy === ly) p.pop();
    // cut the ring at the point farthest from the start, so both halves have a real base line
    let far = 0, d = -1;
    p.forEach(([a, b], i) => { const e = (a - fx) ** 2 + (b - fy) ** 2; if (e > d) { d = e; far = i; } });
    const tol = 0.002 * upem, ring = [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify([...p.slice(far), p[0]], tol).slice(0, -1)];
    for (const [a, b] of ring) {
      const gx = Math.round((a / upem) * GRID), gy = Math.round((b / upem) * GRID);
      if (`${gx} ${gy}` === last) continue;
      last = `${gx} ${gy}`; out.push(gx - px, gy - py); px = gx; py = gy;
    }
    return out.length > 4 ? out.join(' ') : '';
  }).filter(Boolean).join(';');
}
function simplify(p, tol) { // Douglas-Peucker
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p.at(-1), len = Math.hypot(bx - ax, by - ay) || 1e-9;
  let far = 0, d = 0;
  for (let i = 1; i < p.length - 1; i++) { const e = Math.abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / len; if (e > d) { d = e; far = i; } }
  return d <= tol ? [p[0], p.at(-1)] : [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify(p.slice(far), tol)];
}

rmSync(OUT, { recursive: true, force: true });
for (const [id, source] of Object.entries(FONTS)) {
  const buf = readFileSync(`${dir}/${id}.ttf`);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const k = 100000 / 72 / font.unitsPerEm; // the scale of public/glyphs (three's typeface.json)
  const r = (n) => Math.round(n * k);
  const blocks = new Map();
  let have = 0;
  for (const ch of chars) {
    const g = font.charToGlyph(ch);
    if (!g.index) continue;
    const o = outline(g.path.commands, font.unitsPerEm);
    if (!o && ch.trim()) continue; // listed but empty
    const block = ch.codePointAt(0) >> 5;
    if (!blocks.has(block)) blocks.set(block, {});
    blocks.get(block)[ch] = [r(g.advanceWidth), o];
    have++;
  }
  mkdirSync(OUT + id, { recursive: true });
  let bytes = 0;
  for (const [b, glyphs] of blocks) { const s = JSON.stringify(glyphs); bytes += s.length; writeFileSync(`${OUT}${id}/${b.toString(16)}.json`, s); }
  writeFileSync(`${OUT}${id}/blocks.json`, JSON.stringify([...blocks.keys()].map((b) => b.toString(16))));
  const n = font.names.windows ?? font.names;
  const text = (v) => (v ? v.en ?? Object.values(v)[0] : '');
  licences.push(`${source}\n  ${text(n.copyright)}\n  ${text(n.license)}`);
  console.log(id.padEnd(7), `${have} of ${[...chars].length} characters,`, blocks.size, 'files,', (bytes / 1e6).toFixed(1), 'MB,', (bytes / blocks.size / 1024).toFixed(0), 'KB each');
}
writeFileSync(OUT + 'LICENSE.txt', 'Outlines converted from these fonts, all under the SIL Open Font License 1.1 (https://openfontlicense.org).\n\n' + licences.join('\n\n') + '\n');
