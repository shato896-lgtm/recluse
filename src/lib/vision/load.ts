// ブラウザで写真（data URL）を読み取り用の画素にする。画像はメモリの中だけで扱い、保存しない。
import type { Px } from './image';

export async function pxFromDataUrl(url: string, maxSide = 640): Promise<Px> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * s));
  const h = Math.max(1, Math.round(img.naturalHeight * s));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  return { width: w, height: h, data: d.data };
}
