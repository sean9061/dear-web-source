// Photos are cut to a square and shrunk on the phone before upload (S-05): long side 1200 px, JPEG.
import { LIMITS } from '@shared/message';

export interface PreparedPhoto { blob: Blob; url: string; width: number; height: number; canvas: HTMLCanvasElement }

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error('この画像は読み込めませんでした');
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(side, LIMITS.photoLongSide);
  const c = document.createElement('canvas');
  c.width = c.height = out;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; // a JPEG has no transparency: it would turn black
  g.fillRect(0, 0, out, out);
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close();
  let q = 0.85;
  let blob = await toJpeg(c, q);
  while (blob.size > LIMITS.photoBytes * 0.9 && q > 0.4) blob = await toJpeg(c, (q -= 0.15));
  return { blob, url: URL.createObjectURL(blob), width: out, height: out, canvas: c };
}

function toJpeg(c: HTMLCanvasElement, q: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('画像を作れませんでした'))), 'image/jpeg', q));
}
