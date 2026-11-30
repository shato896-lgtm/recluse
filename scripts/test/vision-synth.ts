// 写真の読み取りテスト用：服の形を描く・傷みを足す（メモリの中だけ。画像は保存しない）。
// ・render：服の形（Tシャツ・シャツ・ニット・ジャケット・コート・パンツ）を、色・柄・照明のむら・布の質感つきで描く
// ・inject：本物の写真や描いた服に、穴・破れ・シミ・色あせ・黄ばみ・毛玉を足す（正解の場所が分かる）
import { labToRgb, rgbToLab, rng, type Px } from '../../src/lib/vision/image';
import { segment } from '../../src/lib/vision/analyze';
import { COLOR_INFO } from '../../src/data/appraisal/visual/palette';
import type { ColorId, GarmentCategory, PatternId } from '../../src/types';

export type Rand = () => number;
type Pt = [number, number];

const hex = (h: string): [number, number, number] => {
  const m = h.match(/#([0-9a-f]{6})/i);
  const v = parseInt(m ? m[1] : '808080', 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
export const colorRgb = (c: ColorId): [number, number, number] => hex(COLOR_INFO[c].hex);

/** 多角形を塗る（偶奇規則）。fn は塗る画素ごとに呼ばれる */
function fillPoly(w: number, h: number, poly: Pt[], fn: (i: number, x: number, y: number) => void) {
  let y0 = h;
  let y1 = 0;
  for (const [, y] of poly) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
    const xs: number[] = [];
    const cy = y + 0.5;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % poly.length];
      if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(w - 1, Math.floor(xs[k + 1] - 0.5)); x++) fn(y * w + x, x, y);
  }
}

/** 服の形（0〜1 の箱の中の点。上が首・腰） */
const SHAPES: Record<string, Pt[]> = {
  tee: [[0.38, 0], [0.2, 0.04], [0, 0.2], [0.1, 0.37], [0.22, 0.29], [0.22, 1], [0.78, 1], [0.78, 0.29], [0.9, 0.37], [1, 0.2], [0.8, 0.04], [0.62, 0], [0.5, 0.07]],
  long: [[0.4, 0], [0.24, 0.03], [0.05, 0.25], [0.01, 0.86], [0.12, 0.89], [0.2, 0.36], [0.23, 1], [0.77, 1], [0.8, 0.36], [0.88, 0.89], [0.99, 0.86], [0.95, 0.25], [0.76, 0.03], [0.6, 0], [0.5, 0.06]],
  pants: [[0.08, 0], [0.92, 0], [0.97, 1], [0.58, 1], [0.5, 0.33], [0.42, 1], [0.03, 1]],
};
const SHAPE_OF: Record<GarmentCategory, { shape: string; aspect: number }> = {
  Tシャツ: { shape: 'tee', aspect: 1.05 },
  シャツ: { shape: 'long', aspect: 1.1 },
  ニット: { shape: 'long', aspect: 1.0 },
  ジャケット: { shape: 'long', aspect: 1.1 },
  コート: { shape: 'long', aspect: 1.65 },
  パンツ: { shape: 'pants', aspect: 1.45 },
  その他: { shape: 'tee', aspect: 1.0 },
};

export interface Scene {
  px: Px;
  /** 服のある画素（正解） */
  mask: Uint8Array;
  bbox: [number, number, number, number];
}

const BACKGROUNDS: [number, number, number][] = [
  [236, 234, 228], [214, 210, 202], [245, 245, 245], [196, 170, 132], [150, 118, 84], [70, 70, 74], [182, 190, 196], [222, 214, 196],
];

/** 服を描く。colors は面積の大きい順。pattern は柄 */
export function render(r: Rand, cat: GarmentCategory, colors: ColorId[], pattern: PatternId | null, size = 560): Scene {
  const w = size;
  const h = Math.round(size * (0.9 + r() * 0.35));
  const data = new Uint8ClampedArray(w * h * 4);
  // 背景（床・壁）：服と近すぎない色を選ぶ
  const main = colorRgb(colors[0] === 'マルチ' ? '赤' : colors[0]);
  const mainLab = rgbToLab(...main);
  let bg = BACKGROUNDS[Math.floor(r() * BACKGROUNDS.length)];
  for (let t = 0; t < 8; t++) {
    const bl = rgbToLab(...bg);
    if (Math.hypot(bl[0] - mainLab[0], bl[1] - mainLab[1], bl[2] - mainLab[2]) > 30) break;
    bg = BACKGROUNDS[Math.floor(r() * BACKGROUNDS.length)];
  }
  const wood = r() < 0.25;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const grain = wood ? Math.sin(y * 0.08 + Math.sin(x * 0.01) * 3) * 6 : 0;
      const n = (r() - 0.5) * 6 + grain;
      data[i] = bg[0] + n;
      data[i + 1] = bg[1] + n;
      data[i + 2] = bg[2] + n;
      data[i + 3] = 255;
    }
  const { shape, aspect } = SHAPE_OF[cat];
  const gh = h * (0.62 + r() * 0.18);
  const gw = Math.min(w * 0.86, gh / aspect);
  const ox = (w - gw) / 2 + (r() - 0.5) * w * 0.06;
  const oy = (h - gh) / 2 + (r() - 0.5) * h * 0.05;
  const poly = SHAPES[shape].map(([x, y]) => [ox + x * gw, oy + y * gh] as Pt);
  const mask = new Uint8Array(w * h);
  const sec = colorRgb(colors[1] ?? (colors[0] === '白' ? '紺' : '白'));
  const third = colorRgb(colors[2] ?? '黄');
  const light = [0.86 + r() * 0.1, (r() - 0.5) * 0.25, (r() - 0.5) * 0.2]; // 照明のむら
  const period = Math.round(10 + r() * 14);
  const knit = cat === 'ニット';
  // プリントの場所
  const pr = { x0: ox + gw * 0.33, x1: ox + gw * 0.67, y0: oy + gh * 0.2, y1: oy + gh * 0.5 };
  fillPoly(w, h, poly, (i, x, y) => {
    mask[i] = 1;
    let c = main;
    const u = (x - ox) / gw;
    const v = (y - oy) / gh;
    if (colors[0] === 'マルチ') c = [colorRgb('赤'), colorRgb('黄'), colorRgb('緑'), colorRgb('青')][Math.floor(u * 4) % 4];
    if (pattern === 'ボーダー' && Math.floor(y / period) % 2) c = sec;
    if (pattern === 'ストライプ' && Math.floor(x / period) % 2) c = sec;
    if (pattern === 'チェック') {
      const a = Math.floor(x / period) % 2;
      const b = Math.floor(y / period) % 2;
      c = a && b ? sec : a || b ? [(main[0] + sec[0]) / 2, (main[1] + sec[1]) / 2, (main[2] + sec[2]) / 2] : main;
    }
    if (pattern === 'ドット') {
      const row = Math.floor(y / period);
      const off = row % 2 ? period / 2 : 0;
      const cx = Math.floor((x + off) / period) * period + period / 2 - off;
      const cy = row * period + period / 2;
      if (Math.hypot(x - cx, y - cy) < period * 0.28) c = sec;
    }
    if (pattern === '切り替え' && v < 0.3) c = sec;
    if (pattern === '迷彩') {
      const t = Math.sin(x * 0.045 + Math.sin(y * 0.03) * 2) + Math.sin(y * 0.05 + Math.cos(x * 0.02) * 2);
      c = t > 0.9 ? colorRgb('黒') : t > 0 ? colorRgb('茶') : t > -0.8 ? colorRgb('カーキ') : colorRgb('緑');
    }
    if (pattern === '写真・イラスト' && x > pr.x0 && x < pr.x1 && y > pr.y0 && y < pr.y1) {
      const t = Math.floor((x - pr.x0) / 9) * 7 + Math.floor((y - pr.y0) / 9) * 3;
      c = [sec, third, colorRgb('黒'), main][t % 4];
    }
    // ジャケット：前のファスナー
    if (cat === 'ジャケット' && Math.abs(u - 0.5) < 0.008 && v > 0.08) c = [c[0] * 0.35, c[1] * 0.35, c[2] * 0.35];
    // シャツ：前のボタン
    if (cat === 'シャツ' && Math.abs(u - 0.5) < 0.012 && v > 0.08 && v < 0.95 && Math.floor(v * 100) % 11 === 0) c = [235, 235, 230];
    const lit = light[0] + light[1] * (u - 0.5) + light[2] * (v - 0.5);
    const tex = knit ? Math.sin(x * 1.3) * Math.sin(y * 1.1) * 7 : Math.sin(x * 2.1 + y * 1.7) * 1.5;
    const nz = (r() - 0.5) * 5 + tex;
    const o = i * 4;
    data[o] = c[0] * lit + nz;
    data[o + 1] = c[1] * lit + nz;
    data[o + 2] = c[2] * lit + nz;
  });
  // 服のふちに少し影
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!mask[i] && (mask[i + 1] || mask[i - 1] || mask[i - w] || mask[i + w])) for (let k = 0; k < 3; k++) data[i * 4 + k] *= 0.8;
    }
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) (bx0 = Math.min(bx0, x)), (bx1 = Math.max(bx1, x)), (by0 = Math.min(by0, y)), (by1 = Math.max(by1, y));
  return { px: { width: w, height: h, data }, mask, bbox: [bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1] };
}

/** 本物の写真：アプリの読み取りと同じ方法で服の場所を出す（傷みを足す場所に使う） */
export function sceneOf(px: Px): Scene | null {
  const s = Math.min(1, 320 / Math.max(px.width, px.height));
  const small = s < 1 ? resizeNearest(px, Math.round(px.width * s), Math.round(px.height * s)) : px;
  const seg = segment(small);
  if (!seg.found) return null;
  const mask = new Uint8Array(px.width * px.height);
  for (let y = 0; y < px.height; y++)
    for (let x = 0; x < px.width; x++) mask[y * px.width + x] = seg.garment[Math.min(seg.h - 1, Math.floor(y * s)) * seg.w + Math.min(seg.w - 1, Math.floor(x * s))];
  let bx0 = px.width, by0 = px.height, bx1 = 0, by1 = 0;
  for (let y = 0; y < px.height; y++) for (let x = 0; x < px.width; x++) if (mask[y * px.width + x]) (bx0 = Math.min(bx0, x)), (bx1 = Math.max(bx1, x)), (by0 = Math.min(by0, y)), (by1 = Math.max(by1, y));
  return { px, mask, bbox: [bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1] };
}

export function resizeNearest(px: Px, w: number, h: number): Px {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = Math.min(px.width - 1, Math.floor((x * px.width) / w));
      const sy = Math.min(px.height - 1, Math.floor((y * px.height) / h));
      out.set(px.data.subarray((sy * px.width + sx) * 4, (sy * px.width + sx) * 4 + 4), (y * w + x) * 4);
    }
  return { width: w, height: h, data: out };
}

export function bilinear(px: Px, w: number, h: number): Px {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const fx = ((x + 0.5) * px.width) / w - 0.5;
      const fy = ((y + 0.5) * px.height) / h - 0.5;
      const x0 = Math.max(0, Math.floor(fx));
      const y0 = Math.max(0, Math.floor(fy));
      const x1 = Math.min(px.width - 1, x0 + 1);
      const y1 = Math.min(px.height - 1, y0 + 1);
      const ax = Math.min(1, Math.max(0, fx - x0));
      const ay = Math.min(1, Math.max(0, fy - y0));
      for (let k = 0; k < 3; k++) {
        const v =
          px.data[(y0 * px.width + x0) * 4 + k] * (1 - ax) * (1 - ay) +
          px.data[(y0 * px.width + x1) * 4 + k] * ax * (1 - ay) +
          px.data[(y1 * px.width + x0) * 4 + k] * (1 - ax) * ay +
          px.data[(y1 * px.width + x1) * 4 + k] * ax * ay;
        out[(y * w + x) * 4 + k] = v;
      }
      out[(y * w + x) * 4 + 3] = 255;
    }
  return { width: w, height: h, data: out };
}

export type InjectId = 'hole' | 'tear' | 'stain' | 'fade' | 'yellow';
export interface Injected {
  id: InjectId;
  /** 足した場所（写真の大きさを1とした割合） */
  box: [number, number, number, number];
  how: string;
}

const copy = (px: Px): Px => ({ width: px.width, height: px.height, data: new Uint8ClampedArray(px.data) });

/** 服の内側（ふちから離れたところ）の点を選ぶ */
function pickInside(r: Rand, sc: Scene, margin: number, region?: (u: number, v: number) => boolean): Pt | null {
  const { px, mask, bbox } = sc;
  const w = px.width;
  for (let t = 0; t < 400; t++) {
    const x = Math.round(bbox[0] + r() * bbox[2]);
    const y = Math.round(bbox[1] + r() * bbox[3]);
    if (region && !region((x - bbox[0]) / bbox[2], (y - bbox[1]) / bbox[3])) continue;
    let ok = true;
    for (const [dx, dy] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin], [margin * 0.7, margin * 0.7], [-margin * 0.7, -margin * 0.7], [margin * 0.7, -margin * 0.7], [-margin * 0.7, margin * 0.7]]) {
      const xx = Math.round(x + dx);
      const yy = Math.round(y + dy);
      if (xx < 0 || yy < 0 || xx >= w || yy >= px.height || !mask[yy * w + xx]) {
        ok = false;
        break;
      }
    }
    if (ok) return [x, y];
  }
  return null;
}

/** 写真の縁の色（背景）の中央値 */
function borderColor(px: Px): [number, number, number] {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const { width: w, height: h, data } = px;
  for (let x = 0; x < w; x += 3) for (const y of [1, h - 2]) (rs.push(data[(y * w + x) * 4]), gs.push(data[(y * w + x) * 4 + 1]), bs.push(data[(y * w + x) * 4 + 2]));
  for (let y = 0; y < h; y += 3) for (const x of [1, w - 2]) (rs.push(data[(y * w + x) * 4]), gs.push(data[(y * w + x) * 4 + 1]), bs.push(data[(y * w + x) * 4 + 2]));
  const med = (a: number[]) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)];
  return [med(rs), med(gs), med(bs)];
}

/** 傷みを足す（足せなければ null） */
export function inject(r: Rand, sc: Scene, id: InjectId): { px: Px; inj: Injected } | null {
  const px = copy(sc.px);
  const { width: w, height: h, data } = px;
  const minDim = Math.min(sc.bbox[2], sc.bbox[3]);
  const box = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h];
  if (id === 'hole' || id === 'tear') {
    const tear = id === 'tear';
    const rad = minDim * (tear ? 0.07 + r() * 0.05 : 0.022 + r() * 0.03);
    const p = pickInside(r, sc, rad * 1.8 + 4);
    if (!p) return null;
    const ang = r() * Math.PI;
    const poly: Pt[] = [];
    const nv = tear ? 16 : 12;
    for (let k = 0; k < nv; k++) {
      const t = (k / nv) * Math.PI * 2;
      const rr = rad * (0.7 + r() * 0.45);
      const ex = tear ? Math.cos(t) * rr : Math.cos(t) * rr;
      const ey = tear ? Math.sin(t) * rr * (0.12 + r() * 0.08) : Math.sin(t) * rr;
      poly.push([p[0] + ex * Math.cos(ang) - ey * Math.sin(ang), p[1] + ex * Math.sin(ang) + ey * Math.cos(ang)]);
    }
    // 穴から見えるもの：床（背景）か、下の布の影
    const throughBg = r() < 0.6;
    const bgc = borderColor(sc.px);
    const shadow = (i: number) => [data[i * 4] * 0.22, data[i * 4 + 1] * 0.22, data[i * 4 + 2] * 0.22];
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    const inside = new Uint8Array(w * h);
    fillPoly(w, h, poly, (i, x, y) => {
      inside[i] = 1;
      const c = throughBg ? bgc : shadow(i);
      const nz = (r() - 0.5) * 6;
      data[i * 4] = c[0] + nz;
      data[i * 4 + 1] = c[1] + nz;
      data[i * 4 + 2] = c[2] + nz;
      (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
    });
    // ほつれた縁：まわりを少し暗く
    for (let y = Math.max(1, y0 - 2); y <= Math.min(h - 2, y1 + 2); y++)
      for (let x = Math.max(1, x0 - 2); x <= Math.min(w - 2, x1 + 2); x++) {
        const i = y * w + x;
        if (!inside[i] && (inside[i - 1] || inside[i + 1] || inside[i - w] || inside[i + w])) for (let k = 0; k < 3; k++) data[i * 4 + k] *= 0.82;
      }
    if (x1 < x0) return null;
    return { px, inj: { id, box: box(x0, y0, x1 + 1, y1 + 1), how: throughBg ? '床が見える' : '下の布の影' } };
  }
  if (id === 'stain') {
    const rx = minDim * (0.03 + r() * 0.045);
    const ry = rx * (0.6 + r() * 0.5);
    const p = pickInside(r, sc, rx * 1.4 + 3);
    if (!p) return null;
    const ang = r() * Math.PI;
    const kind = r();
    const target: [number, number, number] = kind < 0.5 ? [110, 78, 44] : kind < 0.8 ? [60, 50, 40] : [150, 120, 60];
    const strength = 0.35 + r() * 0.25;
    const ring = r() < 0.5;
    for (let y = Math.max(0, Math.floor(p[1] - rx * 1.3)); y < Math.min(h, p[1] + rx * 1.3); y++)
      for (let x = Math.max(0, Math.floor(p[0] - rx * 1.3)); x < Math.min(w, p[0] + rx * 1.3); x++) {
        const dx = x - p[0];
        const dy = y - p[1];
        const u = (dx * Math.cos(ang) + dy * Math.sin(ang)) / rx;
        const v = (-dx * Math.sin(ang) + dy * Math.cos(ang)) / ry;
        const d = Math.hypot(u, v) * (1 + 0.15 * Math.sin(Math.atan2(v, u) * 5));
        if (d > 1.05) continue;
        const i = y * w + x;
        if (!sc.mask[i]) continue;
        let a = strength * Math.min(1, (1.05 - d) / 0.25);
        if (ring && d > 0.75) a = Math.min(0.85, a * 1.5);
        for (let k = 0; k < 3; k++) data[i * 4 + k] = data[i * 4 + k] * (1 - a) + target[k] * a * (data[i * 4 + k] / 255 * 0.6 + 0.4);
      }
    return { px, inj: { id, box: box(p[0] - rx, p[1] - rx, p[0] + rx, p[1] + rx), how: ring ? '輪じみ' : 'しみ' } };
  }
  if (id === 'fade' || id === 'yellow') {
    const yellow = id === 'yellow';
    // 色あせ：肩・上のほう（日焼け）か、大きなむら。黄ばみ：襟・脇のあたり
    const top = !yellow && r() < 0.5;
    const rad = minDim * (yellow ? 0.07 + r() * 0.06 : 0.17 + r() * 0.1);
    const p = top ? null : pickInside(r, sc, yellow ? rad * 0.8 : rad * 0.5, yellow ? (_u, v) => v < 0.45 : undefined);
    if (!top && !p) return null;
    const dL = yellow ? -2 : 9 + r() * 9;
    const kc = yellow ? 1 : 0.5 + r() * 0.2;
    const db = yellow ? 10 + r() * 7 : 0;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    const yTop = sc.bbox[1] + sc.bbox[3] * (0.3 + r() * 0.1);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!sc.mask[i]) continue;
        let a: number;
        if (top) a = y < yTop ? 1 : Math.max(0, 1 - (y - yTop) / (sc.bbox[3] * 0.08));
        else {
          const d = Math.hypot(x - p![0], y - p![1]) / rad;
          a = d < 0.7 ? 1 : Math.max(0, 1 - (d - 0.7) / 0.4);
        }
        if (a <= 0) continue;
        const [L, A, B] = rgbToLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
        const [R, G, Bl] = labToRgb(L + dL * a, A * (1 - (1 - kc) * a) + (yellow ? 1 * a : 0), B * (1 - (1 - kc) * a) + db * a);
        data[i * 4] = R;
        data[i * 4 + 1] = G;
        data[i * 4 + 2] = Bl;
        if (a > 0.5) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
      }
    if (x1 < x0) return null;
    return { px, inj: { id, box: box(x0, y0, x1 + 1, y1 + 1), how: yellow ? '黄ばみ' : top ? '肩・上の日焼け' : '色のむら' } };
  }
  return null;
}

/** 布のアップ（傷んだところの写真）を作る。pills：毛玉を足すか */
export function closeUpOf(r: Rand, sc: Scene, pills: boolean): Px | null {
  const side = Math.min(sc.bbox[2], sc.bbox[3]) * 0.32;
  const p = pickInside(r, sc, side * 0.75);
  if (!p) return null;
  const x0 = Math.round(p[0] - side / 2);
  const y0 = Math.round(p[1] - side / 2);
  const c: Px = { width: Math.round(side), height: Math.round(side), data: new Uint8ClampedArray(Math.round(side) * Math.round(side) * 4) };
  for (let y = 0; y < c.height; y++) c.data.set(sc.px.data.subarray(((y0 + y) * sc.px.width + x0) * 4, ((y0 + y) * sc.px.width + x0 + c.width) * 4), y * c.width * 4);
  const up = bilinear(c, 420, 420);
  const { data } = up;
  // 布の織り目
  for (let i = 0; i < 420 * 420; i++) {
    const x = i % 420;
    const y = (i - x) / 420;
    const t = Math.sin(x * 0.9) * Math.sin(y * 0.9) * 4 + (r() - 0.5) * 4;
    for (let k = 0; k < 3; k++) data[i * 4 + k] += t;
  }
  if (pills) {
    const n = 70 + Math.floor(r() * 90);
    for (let k = 0; k < n; k++) {
      const cx = 8 + r() * 404;
      const cy = 8 + r() * 404;
      const rad = 1.6 + r() * 2.2;
      for (let y = Math.floor(cy - rad - 2); y <= cy + rad + 2; y++)
        for (let x = Math.floor(cx - rad - 2); x <= cx + rad + 2; x++) {
          const d = Math.hypot(x - cx, y - cy);
          const i = y * 420 + x;
          if (d <= rad) for (let q = 0; q < 3; q++) data[i * 4 + q] = Math.min(255, data[i * 4 + q] * 1.12 + 22 * (1 - d / rad));
          else if (d <= rad + 1.5 && y > cy) for (let q = 0; q < 3; q++) data[i * 4 + q] *= 0.85;
        }
    }
  }
  return up;
}

export { rng };
