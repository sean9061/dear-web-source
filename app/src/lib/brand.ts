// The service is called DeAR (decided 2026-12-27): the "Dear" a letter begins with, ending in AR.
import { MARK_TILE, WORD } from './logo';

export const SERVICE_NAME = 'DeAR';

/** The word on a canvas, `h` high with its lower left corner at (x, y). Returns how wide it is. */
export function drawWord(g: CanvasRenderingContext2D, x: number, y: number, h: number, color = '#272347'): number {
  const [bx, by, bw, bh] = WORD.box, k = h / bh;
  g.save();
  g.translate(x, y - h); g.scale(k, k); g.translate(-bx, -by);
  g.strokeStyle = color; g.lineWidth = WORD.pen; g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(WORD.d));
  g.restore();
  return bw * k;
}
const wordWidth = (h: number) => (WORD.box[2] / WORD.box[3]) * h;

const mark = new Image();
mark.src = '/mark.webp';
/** The picture of the button, now or as soon as it is there. */
export const whenMark = (use: (image: HTMLImageElement) => void) => { mark.decode().then(() => use(mark), () => {}); };

/** The logo in the lower right corner of a picture that was taken. On the pale floor the button rises from the floor itself;
 *  a camera image is no surface for it, so there it gets one of its own, like the icon on a phone. */
export function signPicture(g: CanvasRenderingContext2D, w: number, h: number, dpr: number, over: 'camera' | 'floor') {
  const word = 15 * dpr, camera = over === 'camera', box = 30 * dpr, edge = 12 * dpr;
  const right = w - edge - wordWidth(word), mid = h - edge - box / 2, x = right - 9 * dpr - box;
  g.save();
  if (camera) { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5 * dpr; }
  drawWord(g, right, mid + word / 2, word, camera ? '#fff' : undefined);
  if (mark.complete && mark.naturalWidth) {
    if (camera) { g.fillStyle = '#ebeaf2'; g.beginPath(); g.roundRect(x, mid - box / 2, box, box, box * 0.225); g.fill(); }
    g.shadowColor = 'transparent';
    const tile = box * (camera ? 0.68 : 0.9), side = tile / MARK_TILE;
    g.beginPath(); if (camera) { g.roundRect(x, mid - box / 2, box, box, box * 0.225); g.clip(); }
    g.drawImage(mark, x + box / 2 - side / 2, mid - side / 2, side, side);
  }
  g.restore();
}
