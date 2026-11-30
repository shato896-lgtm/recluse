// 写真の画素を扱う小さな道具（AIは使わない。ブラウザでもテストでも同じ計算をする）。
// 画像は ImageData と同じ形（RGBA の並び）で受け取り、保存はしない。

export interface Px {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

/** 面積の平均で縮小する（長い辺を maxSide に） */
export function resize(src: Px, maxSide: number): Px {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  if (s >= 1) return src;
  const w = Math.max(1, Math.round(src.width * s));
  const h = Math.max(1, Math.round(src.height * s));
  const out = new Uint8ClampedArray(w * h * 4);
  const fx = src.width / w;
  const fy = src.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * fy);
    const y1 = Math.max(y0 + 1, Math.min(src.height, Math.floor((y + 1) * fy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * fx);
      const x1 = Math.max(x0 + 1, Math.min(src.width, Math.floor((x + 1) * fx)));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = y0; yy < y1; yy++) {
        let i = (yy * src.width + x0) * 4;
        for (let xx = x0; xx < x1; xx++, i += 4) {
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          n++;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

/** 切り抜き（x, y, w, h は画素） */
export function crop(src: Px, x: number, y: number, w: number, h: number): Px {
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  w = Math.max(1, Math.min(src.width - x, Math.round(w)));
  h = Math.max(1, Math.min(src.height - y, Math.round(h)));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let yy = 0; yy < h; yy++) out.set(src.data.subarray(((y + yy) * src.width + x) * 4, ((y + yy) * src.width + x + w) * 4), yy * w * 4);
  return { width: w, height: h, data: out };
}

// ---------------- 色（CIELAB：人の目の感じ方に近い色の数値）
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

export interface Lab {
  L: Float32Array;
  A: Float32Array;
  B: Float32Array;
}

export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const R = LIN[r];
  const G = LIN[g];
  const B = LIN[b];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function toLab(px: Px): Lab {
  const n = px.width * px.height;
  const L = new Float32Array(n);
  const A = new Float32Array(n);
  const B = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [l, a, b] = rgbToLab(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2]);
    L[i] = l;
    A[i] = a;
    B[i] = b;
  }
  return { L, A, B };
}

export function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
  const X = inv(fx) * 0.95047;
  const Y = inv(fy);
  const Z = inv(fz) * 1.08883;
  const R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const B = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  const g = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
  return [g(R), g(G), g(B)];
}

export const dE = (l1: number, a1: number, b1: number, l2: number, a2: number, b2: number) => Math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2);

// ---------------- 形（0/1 の面）
export type Mask = Uint8Array;

export function dilate(m: Mask, w: number, h: number, r = 1): Mask {
  let cur = m;
  for (let k = 0; k < r; k++) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        out[i] = cur[i] || (x > 0 && cur[i - 1]) || (x < w - 1 && cur[i + 1]) || (y > 0 && cur[i - w]) || (y < h - 1 && cur[i + w]) ? 1 : 0;
      }
    cur = out;
  }
  return cur;
}

export function erode(m: Mask, w: number, h: number, r = 1): Mask {
  let cur = m;
  for (let k = 0; k < r; k++) {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        out[i] = cur[i] && x > 0 && cur[i - 1] && x < w - 1 && cur[i + 1] && y > 0 && cur[i - w] && y < h - 1 && cur[i + w] ? 1 : 0;
      }
    cur = out;
  }
  return cur;
}

export interface Comp {
  id: number;
  area: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  touchesEdge: boolean;
  /** 細長さ（主軸と副軸の長さの比） */
  elong: number;
  /** 画素の位置（必要なときだけ） */
  pixels: number[];
}

/** つながった領域に分ける（上下左右のつながり） */
export function components(m: Mask, w: number, h: number, minArea = 1, keepPixels = true): { labels: Int32Array; comps: Comp[] } {
  const labels = new Int32Array(w * h).fill(-1);
  const comps: Comp[] = [];
  const stack: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || labels[s] >= 0) continue;
    const id = comps.length;
    const px: number[] = [];
    labels[s] = id;
    stack.push(s);
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    let edge = false;
    while (stack.length) {
      const i = stack.pop()!;
      px.push(i);
      const x = i % w;
      const y = (i - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      sx += x;
      sy += y;
      sxx += x * x;
      syy += y * y;
      sxy += x * y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      if (x > 0 && m[i - 1] && labels[i - 1] < 0) (labels[i - 1] = id), stack.push(i - 1);
      if (x < w - 1 && m[i + 1] && labels[i + 1] < 0) (labels[i + 1] = id), stack.push(i + 1);
      if (y > 0 && m[i - w] && labels[i - w] < 0) (labels[i - w] = id), stack.push(i - w);
      if (y < h - 1 && m[i + w] && labels[i + w] < 0) (labels[i + w] = id), stack.push(i + w);
    }
    const n = px.length;
    const mx = sx / n;
    const my = sy / n;
    const cxx = sxx / n - mx * mx + 1 / 12;
    const cyy = syy / n - my * my + 1 / 12;
    const cxy = sxy / n - mx * my;
    const tr = cxx + cyy;
    const det = cxx * cyy - cxy * cxy;
    const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
    const l1 = tr / 2 + disc;
    const l2 = Math.max(1e-6, tr / 2 - disc);
    comps.push({ id, area: n, x0, y0, x1, y1, cx: mx, cy: my, touchesEdge: edge, elong: Math.sqrt(l1 / l2), pixels: keepPixels ? px : [] });
  }
  return { labels, comps: comps.filter((c) => c.area >= minArea) };
}

/** 外側（画像の縁）からつながる「服でない」ところを塗り、服の内側の穴を埋めた形を返す */
export function fillHoles(m: Mask, w: number, h: number): Mask {
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (i: number) => {
    if (!m[i] && !outside[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) push(x), push((h - 1) * w + x);
  for (let y = 0; y < h; y++) push(y * w), push(y * w + w - 1);
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = outside[i] ? 0 : 1;
  return out;
}

/** 形の縁からの距離（上下左右に何画素離れているか。服の外は0） */
export function distanceInside(m: Mask, w: number, h: number): Uint16Array {
  const INF = 65535;
  const d = new Uint16Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = m[i] ? INF : 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      const up = y > 0 ? d[i - w] : 0;
      const left = x > 0 ? d[i - 1] : 0;
      d[i] = Math.min(d[i], up + 1, left + 1);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!d[i]) continue;
      const down = y < h - 1 ? d[i + w] : 0;
      const right = x < w - 1 ? d[i + 1] : 0;
      d[i] = Math.min(d[i], down + 1, right + 1);
    }
  return d;
}

/** 形の中だけで平均をとる（半径 r の四角）。形の外は0 */
export function maskedMean(v: Float32Array, m: Mask, w: number, h: number, r: number): Float32Array {
  const W = w + 1;
  const S = new Float64Array(W * (h + 1));
  const C = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let rs = 0;
    let rc = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (m[i]) {
        rs += v[i];
        rc++;
      }
      S[(y + 1) * W + x + 1] = S[y * W + x + 1] + rs;
      C[(y + 1) * W + x + 1] = C[y * W + x + 1] + rc;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - r);
    const yb = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!m[i]) continue;
      const xa = Math.max(0, x - r);
      const xb = Math.min(w, x + r + 1);
      const s = S[yb * W + xb] - S[ya * W + xb] - S[yb * W + xa] + S[ya * W + xa];
      const c = C[yb * W + xb] - C[ya * W + xb] - C[yb * W + xa] + C[ya * W + xa];
      out[i] = c ? s / c : v[i];
    }
  }
  return out;
}

/** 決まった順に選ぶ乱数（テストと結果を毎回同じにする） */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** k-means（色のまとまりを k 個にする）。points は [L,a,b] の並び */
export function kmeans(points: Float32Array, k: number, iters = 10): { centers: Float32Array; counts: Int32Array; assign: Int32Array; spread: Float32Array } {
  const n = points.length / 3;
  k = Math.max(1, Math.min(k, n));
  const centers = new Float32Array(k * 3);
  // 初期値：最初の点から、いちばん遠い点を順に選ぶ
  const d2 = new Float32Array(n).fill(Infinity);
  let pick = 0;
  for (let c = 0; c < k; c++) {
    centers.set(points.subarray(pick * 3, pick * 3 + 3), c * 3);
    let best = 0;
    let bi = 0;
    for (let i = 0; i < n; i++) {
      const dd = (points[i * 3] - centers[c * 3]) ** 2 + (points[i * 3 + 1] - centers[c * 3 + 1]) ** 2 + (points[i * 3 + 2] - centers[c * 3 + 2]) ** 2;
      if (dd < d2[i]) d2[i] = dd;
      if (d2[i] > best) {
        best = d2[i];
        bi = i;
      }
    }
    pick = bi;
  }
  const assign = new Int32Array(n);
  const counts = new Int32Array(k);
  for (let it = 0; it < iters; it++) {
    const sums = new Float64Array(k * 3);
    counts.fill(0);
    for (let i = 0; i < n; i++) {
      let best = Infinity;
      let bc = 0;
      for (let c = 0; c < k; c++) {
        const dd = (points[i * 3] - centers[c * 3]) ** 2 + (points[i * 3 + 1] - centers[c * 3 + 1]) ** 2 + (points[i * 3 + 2] - centers[c * 3 + 2]) ** 2;
        if (dd < best) {
          best = dd;
          bc = c;
        }
      }
      assign[i] = bc;
      counts[bc]++;
      sums[bc * 3] += points[i * 3];
      sums[bc * 3 + 1] += points[i * 3 + 1];
      sums[bc * 3 + 2] += points[i * 3 + 2];
    }
    for (let c = 0; c < k; c++) if (counts[c]) for (let j = 0; j < 3; j++) centers[c * 3 + j] = sums[c * 3 + j] / counts[c];
  }
  const spread = new Float32Array(k);
  for (let i = 0; i < n; i++) {
    const c = assign[i];
    spread[c] += Math.sqrt((points[i * 3] - centers[c * 3]) ** 2 + (points[i * 3 + 1] - centers[c * 3 + 1]) ** 2 + (points[i * 3 + 2] - centers[c * 3 + 2]) ** 2);
  }
  for (let c = 0; c < k; c++) spread[c] = counts[c] ? spread[c] / counts[c] : 0;
  return { centers, counts, assign, spread };
}
