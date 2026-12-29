// Build public/glyphs-stage/font.json: LINE Seed JP ExtraBold (OFL) with only the characters the "room" look
// writes itself (「あれ？」 when something is not found). What senders type still uses public/glyphs (Noto Sans CJK JP).
//   node scripts/build-stage-font.mjs path/to/LINESeedJP-ExtraBold.ttf
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';

const WORDS = 'あれ？';
const buf = readFileSync(process.argv[2]);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const k = 1000 / font.unitsPerEm;
const r = (n) => Math.round(n * k);
const glyphs = {};
for (const ch of new Set(WORDS)) {
  const g = font.charToGlyph(ch);
  if (!g.index) throw new Error('not in the font: ' + ch);
  let o = '';
  for (const c of g.path.commands) {
    o += (c.type.toLowerCase() === 'c' ? 'b' : c.type.toLowerCase()) + ' ';
    for (const [x, y] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']]) if (c[x] !== undefined) o += `${r(c[x])} ${r(c[y])} `;
  }
  glyphs[ch] = { ha: r(g.advanceWidth), o: o.trim() };
}
writeFileSync(new URL('../public/glyphs-stage/font.json', import.meta.url), JSON.stringify({
  glyphs, familyName: 'LINE Seed JP ExtraBold', resolution: 1000, ascender: r(font.ascender), descender: r(font.descender),
  underlinePosition: -100, underlineThickness: 50, boundingBox: { xMin: 0, xMax: 1000, yMin: -200, yMax: 900 },
}));
console.log(Object.keys(glyphs).length, 'glyphs');
