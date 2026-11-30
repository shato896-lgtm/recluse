// 写真から、AIを使わずに服を読み取る（色・柄・おおまかな種類・穴・破れ・シミ・黄ばみ・色あせ・毛玉）。
// やっていること：
//   1. 写真の縁の色を「背景」とみなし、それと違う色のまとまりを服とする
//   2. 服の中の色を k-means でまとめ、アプリの20色の名前にする
//   3. 縞の繰り返し・中央のプリント・小さな点の並びから柄を見る
//   4. 服の形（袖の張り出し・脚の分かれ目・縦横比）からおおまかな種類を見る
//   5. 服の内側に背景の色が見えるところ＝穴・破れ、周りと色が違う小さな点＝シミ、
//      白い服の黄色いところ＝黄ばみ、色が薄く鮮やかさが落ちたところ＝色あせ、アップの細かい粒＝毛玉
// どれも「写真からの目安」。最後は利用者が確かめて選ぶ。
import type { ColorId, GarmentCategory, PatternId } from '../../types';
import { components, dE, dilate, distanceInside, erode, fillHoles, kmeans, maskedMean, resize, toLab, type Comp, type Mask, type Px } from './image';

export type VisionDefectId = 'hole' | 'tear' | 'stain' | 'yellow' | 'fade' | 'pill';
/** アプリの傷みの辞書（conditions.ts）の名前 */
export const VISION_DEFECT_LABEL: Record<VisionDefectId, string> = { hole: '穴', tear: '破れ・裂け', stain: 'シミ', yellow: '黄ばみ', fade: '色あせ', pill: '毛玉' };

export interface VisionDefect {
  id: VisionDefectId;
  label: string;
  /** 確からしさ（0〜1） */
  conf: number;
  /** 写真の中の場所（左上の x, y と幅・高さ。写真の大きさを1とした割合） */
  box: [number, number, number, number];
  note: string;
}

export interface VisionResult {
  /** 服が見つかったか（見つからなければ写真全体を布のアップとして読む） */
  found: boolean;
  closeUp: boolean;
  /** 写真の中で服が占める割合 */
  coverage: number;
  category: { id: GarmentCategory; conf: number; why: string } | null;
  categories: { id: GarmentCategory; score: number }[];
  colors: ColorId[];
  colorShares: { id: ColorId; share: number }[];
  pattern: PatternId | null;
  patternConf: number;
  defects: VisionDefect[];
  tips: string[];
  /** 無地の床に広げたような写真か（そうでなければ、見つけた傷みは「かもしれない」にとどめる） */
  plain: boolean;
  ms: number;
}

/** テストのときだけ中の数値を見る */
const debug = (k: string, v: unknown) => {
  const g = globalThis as { __visionDebug?: Record<string, unknown> };
  if (g.__visionDebug) g.__visionDebug[k] = v;
};
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

// ---------------- 色の名前（CIELAB の明るさ L・鮮やかさ C・色相 h から）
export function nameColor(L: number, a: number, b: number): ColorId {
  const C = Math.hypot(a, b);
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  // 紺は暗くて鮮やかさが低めでも青みがある
  if (C >= 7 && h >= 230 && h < 310 && (L < 31 || (L < 40 && C < 30))) return '紺';
  // 影になった白は少し暗くなるので、白は明るさ72から
  if (C < 8 || (C < 11 && L > 88)) return L >= 72 ? '白' : L <= 27 ? '黒' : 'グレー';
  if (h >= 50 && h < 110 && C < 26) {
    if (L >= 86 && C < 14) return '白';
    if (L >= 66) return 'ベージュ';
    if (h >= 88) return L < 30 ? '黒' : 'カーキ';
    return L < 26 ? '黒' : '茶';
  }
  if (h >= 230 && h < 305) return L >= 64 && C < 40 ? '水色' : '青';
  if (h >= 305 && h < 336) return L >= 72 ? 'ピンク' : '紫';
  // ピンクは赤より鮮やかさが低い（影のピンクを赤にしない）
  if (h >= 336 || h < 30) return L >= 62 || (C < 42 && L >= 48) ? 'ピンク' : L < 36 ? 'エンジ' : '赤';
  if (h >= 30 && h < 47) return C >= 42 ? (L < 36 ? 'エンジ' : '赤') : L < 50 ? '茶' : L >= 70 ? 'ベージュ' : 'オレンジ';
  if (h >= 47 && h < 78) return C >= 40 ? 'オレンジ' : L < 55 ? '茶' : 'ベージュ';
  if (h >= 78 && h < 110) return L >= 62 || C >= 45 ? '黄' : 'カーキ';
  if (h >= 110 && h < 175) return C < 24 && L < 58 ? 'カーキ' : '緑';
  if (h >= 175 && h < 230) return L >= 76 ? '水色' : 'ティール';
  return 'グレー';
}

/** 影や光で分かれた「同じ色」をまとめる組み合わせ */
const NEAR: [ColorId, ColorId][] = [
  ['赤', 'エンジ'], ['青', '紺'], ['水色', '青'], ['グレー', '黒'], ['グレー', '白'], ['ベージュ', '白'], ['茶', 'ベージュ'], ['カーキ', '緑'],
  ['カーキ', '茶'], ['ピンク', '赤'], ['紫', '紺'], ['オレンジ', '茶'], ['黄', 'ベージュ'], ['ティール', '緑'], ['ティール', '青'], ['紺', '黒'], ['茶', '黒'], ['エンジ', '茶'],
];
const near = (x: ColorId, y: ColorId) => NEAR.some(([a, b]) => (a === x && b === y) || (a === y && b === x));

// ---------------- 縞の繰り返し（行や列の明るさの並びに周期があるか）
function periodic(profile: number[]): { ok: boolean; lag: number; corr: number; std: number } {
  const n = profile.length;
  if (n < 14) return { ok: false, lag: 0, corr: 0, std: 0 };
  const win = Math.max(5, Math.round(n / 5));
  const r: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = 0;
    let c = 0;
    for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) (s += profile[j]), c++;
    r.push(profile[i] - s / c);
  }
  const std = Math.sqrt(r.reduce((s, v) => s + v * v, 0) / n);
  let best = 0;
  let lag = 0;
  let prev = 1;
  let rising = false;
  for (let k = 2; k <= Math.floor(n / 3); k++) {
    let s = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i + k < n; i++) {
      s += r[i] * r[i + k];
      a += r[i] * r[i];
      b += r[i + k] * r[i + k];
    }
    const c = a && b ? s / Math.sqrt(a * b) : 0;
    // 最初の山（谷のあとに上がって下がるところ）を周期とみなす
    if (c > prev) rising = true;
    else if (rising && prev > best) {
      best = prev;
      lag = k - 1;
      break;
    }
    prev = c;
  }
  return { ok: best >= 0.42 && std >= 4.5 && lag >= 2, lag, corr: best, std };
}

interface Ctx {
  w: number;
  h: number;
  L: Float32Array;
  A: Float32Array;
  B: Float32Array;
  garment: Mask;
  filled: Mask;
  inner: Mask;
  /** 服の形の中で、背景の色のまま外につながるところ（すき間・白い床の上の白い縞） */
  open: Mask;
  /** 傷みを探すところ（服のふち・へこんだ角を除いた内側） */
  body: Mask;
  area: number;
  bbox: { x0: number; y0: number; x1: number; y1: number; bw: number; bh: number };
  cls: Int8Array;
  names: ColorId[];
  dominant: ColorId;
  domShare: number;
  shares: { id: ColorId; share: number }[];
  sobel: Float32Array;
  closeUp: boolean;
}

function sobelOf(L: Float32Array, w: number, h: number): { mag: Float32Array; gx: Float32Array } {
  const mag = new Float32Array(w * h);
  const gxA = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1];
      const gy = L[i + w - 1] + 2 * L[i + w] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - w] - L[i - w + 1];
      mag[i] = Math.hypot(gx, gy) / 4;
      gxA[i] = Math.abs(gx) / 4;
    }
  return { mag, gx: gxA };
}

// ---------------- 柄
function detectPattern(c: Ctx): { id: PatternId | null; conf: number; edgeRatio: number; centerEdge: number; periphEdge: number } {
  const { w, L, inner, bbox, cls, names, sobel } = c;
  const x0 = Math.round(bbox.x0 + bbox.bw * 0.25);
  const x1 = Math.round(bbox.x0 + bbox.bw * 0.75);
  const y0 = Math.round(bbox.y0 + bbox.bh * 0.2);
  const y1 = Math.round(bbox.y0 + bbox.bh * 0.8);
  const rows: number[] = [];
  for (let y = y0; y < y1; y++) {
    let s = 0;
    let n = 0;
    for (let x = x0; x < x1; x++) if (inner[y * w + x]) (s += L[y * w + x]), n++;
    rows.push(n >= (x1 - x0) * 0.5 ? s / n : NaN);
  }
  const cols: number[] = [];
  for (let x = x0; x < x1; x++) {
    let s = 0;
    let n = 0;
    for (let y = y0; y < y1; y++) if (inner[y * w + x]) (s += L[y * w + x]), n++;
    cols.push(n >= (y1 - y0) * 0.5 ? s / n : NaN);
  }
  const fillNaN = (a: number[]) => {
    let last = a.find((v) => !Number.isNaN(v)) ?? 0;
    return a.map((v) => (Number.isNaN(v) ? last : (last = v)));
  };
  const valid = (a: number[]) => a.filter((v) => !Number.isNaN(v)).length >= a.length * 0.7;
  const pr = valid(rows) ? periodic(fillNaN(rows)) : { ok: false, corr: 0 };
  const pc = valid(cols) ? periodic(fillNaN(cols)) : { ok: false, corr: 0 };
  debug('pattern', { pr, pc, rows: rows.length, cols: cols.length });

  // 線の多さ（全体・胸の中央・まわり）
  let e = 0;
  let en = 0;
  let ce = 0;
  let cn = 0;
  let pe = 0;
  let pn = 0;
  for (let y = bbox.y0; y <= bbox.y1; y++)
    for (let x = bbox.x0; x <= bbox.x1; x++) {
      const i = y * w + x;
      if (!inner[i]) continue;
      const strong = sobel[i] > 9 ? 1 : 0;
      e += strong;
      en++;
      const rx = (x - bbox.x0) / bbox.bw;
      const ry = (y - bbox.y0) / bbox.bh;
      if (rx > 0.28 && rx < 0.72 && ry > 0.18 && ry < 0.6) (ce += strong), cn++;
      else (pe += strong), pn++;
    }
  const edgeRatio = en ? e / en : 0;
  const centerEdge = cn ? ce / cn : 0;
  const periphEdge = pn ? pe / pn : 0;

  // 主な色以外の小さな点（ドット）
  const second = new Uint8Array(c.w * c.h);
  let secondArea = 0;
  for (let i = 0; i < second.length; i++)
    if (inner[i] && cls[i] >= 0 && names[cls[i]] !== c.dominant) {
      second[i] = 1;
      secondArea++;
    }
  const secondShare = c.area ? secondArea / c.area : 0;
  if (secondShare > 0.04 && secondShare < 0.45) {
    const { comps } = components(second, c.w, c.h, 2, false);
    const small = comps.filter((k) => k.area <= Math.max(40, c.area * 0.004) && k.area / ((k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1)) >= 0.45 && k.elong < 2.2);
    const smallArea = small.reduce((s, k) => s + k.area, 0);
    if (small.length >= 15 && smallArea >= secondArea * 0.55) return { id: 'ドット', conf: 0.6, edgeRatio, centerEdge, periphEdge };
  }
  if (pr.ok && pc.ok) return { id: 'チェック', conf: 0.7, edgeRatio, centerEdge, periphEdge };
  if (pr.ok) return { id: 'ボーダー', conf: 0.55 + 0.4 * clamp01((pr.corr - 0.42) / 0.4), edgeRatio, centerEdge, periphEdge };
  if (pc.ok) return { id: 'ストライプ', conf: 0.55 + 0.4 * clamp01((pc.corr - 0.42) / 0.4), edgeRatio, centerEdge, periphEdge };

  const EARTH: ColorId[] = ['カーキ', '茶', '緑', '黒', 'ベージュ', 'グレー'];
  const earth = c.shares.filter((s) => s.share >= 0.1 && EARTH.includes(s.id));
  if (earth.length >= 3 && earth.reduce((s, x) => s + x.share, 0) >= 0.75 && edgeRatio >= 0.06 && earth.some((x) => x.id === 'カーキ' || x.id === '緑')) return { id: '迷彩', conf: 0.55, edgeRatio, centerEdge, periphEdge };
  if (centerEdge >= 0.1 && centerEdge >= periphEdge * 2 && periphEdge < 0.09) return { id: '写真・イラスト', conf: 0.5 + 0.3 * clamp01((centerEdge - 0.1) / 0.2), edgeRatio, centerEdge, periphEdge };
  if (c.domShare >= 0.6 && edgeRatio < 0.07) return { id: '無地', conf: 0.5 + 0.4 * clamp01((c.domShare - 0.6) / 0.3), edgeRatio, centerEdge, periphEdge };
  const s2 = c.shares[1]?.share ?? 0;
  if (s2 >= 0.2 && c.domShare + s2 >= 0.8 && edgeRatio < 0.1) return { id: '切り替え', conf: 0.4, edgeRatio, centerEdge, periphEdge };
  if (c.domShare >= 0.75 && edgeRatio < 0.1) return { id: '無地', conf: 0.4, edgeRatio, centerEdge, periphEdge };
  return { id: null, conf: 0, edgeRatio, centerEdge, periphEdge };
}

// ---------------- おおまかな種類（服の形から）
function detectCategory(c: Ctx): { list: { id: GarmentCategory; score: number }[]; why: string } {
  const { w, filled, bbox, L, inner, sobel } = c;
  const minRun = Math.max(2, Math.round(bbox.bw * 0.03));
  const rows: { width: number; runs: number; centerEmpty: boolean }[] = [];
  const cx0 = Math.round(bbox.x0 + bbox.bw * 0.45);
  const cx1 = Math.round(bbox.x0 + bbox.bw * 0.55);
  for (let y = bbox.y0; y <= bbox.y1; y++) {
    let width = 0;
    let runs = 0;
    let run = 0;
    let centerEmpty = true;
    for (let x = bbox.x0; x <= bbox.x1 + 1; x++) {
      const on = x <= bbox.x1 && filled[y * w + x];
      if (on) {
        width++;
        run++;
        if (x >= cx0 && x <= cx1) centerEmpty = false;
      } else {
        if (run >= minRun) runs++;
        run = 0;
      }
    }
    rows.push({ width: width / bbox.bw, runs, centerEmpty });
  }
  const part = (a: number, b: number) => rows.slice(Math.floor(rows.length * a), Math.max(Math.floor(rows.length * a) + 1, Math.floor(rows.length * b)));
  const frac = (a: number, b: number, p: (r: (typeof rows)[number]) => boolean) => {
    const s = part(a, b);
    return s.filter(p).length / s.length;
  };
  const aspect = bbox.bh / bbox.bw;
  const split = frac(0.62, 0.97, (r) => r.runs >= 2 && r.centerEmpty);
  const sideRuns = frac(0.35, 0.75, (r) => r.runs >= 3);
  const top = part(0.05, 0.45);
  const topMax = Math.max(...top.map((r) => r.width));
  const topPos = (top.findIndex((r) => r.width === topMax) + Math.floor(rows.length * 0.05)) / rows.length;
  const mid = part(0.55, 0.8).reduce((s, r) => s + r.width, 0) / Math.max(1, part(0.55, 0.8).length);
  const ratio = mid ? topMax / mid : 1;

  const list: { id: GarmentCategory; score: number }[] = [];
  if (split >= 0.4 && aspect >= 0.55) list.push({ id: 'パンツ', score: 0.55 + 0.4 * clamp01((split - 0.4) / 0.4) });
  if (ratio >= 1.3 && topPos <= 0.45 && sideRuns < 0.35 && aspect >= 0.65 && aspect <= 1.6 && split < 0.4) list.push({ id: 'Tシャツ', score: 0.5 + 0.4 * clamp01((ratio - 1.3) / 0.5) });
  const longSleeve = split < 0.4 && (sideRuns >= 0.3 || (ratio < 1.25 && aspect >= 0.8));
  if (longSleeve) {
    const base = 0.4 + 0.25 * clamp01(sideRuns / 0.6);
    if (aspect >= 1.45) list.push({ id: 'コート', score: base + 0.15 });
    // 前の合わせ（中央の縦の線）・ボタンの並び・編み目の細かさ
    let band = 0;
    let bandN = 0;
    let all = 0;
    let allN = 0;
    const prof: number[] = [];
    const bx0 = Math.round(bbox.x0 + bbox.bw * 0.46);
    const bx1 = Math.round(bbox.x0 + bbox.bw * 0.54);
    let hf = 0;
    let hfN = 0;
    for (let y = Math.round(bbox.y0 + bbox.bh * 0.25); y < bbox.y0 + bbox.bh * 0.9; y++) {
      let s = 0;
      let n = 0;
      for (let x = bbox.x0 + 1; x < bbox.x1; x++) {
        const i = y * w + x;
        if (!inner[i]) continue;
        all += sobel[i];
        allN++;
        if (x >= bx0 && x <= bx1) (band += sobel[i]), bandN++, (s += L[i]), n++;
        const m = (L[i - 1] + L[i + 1] + L[i - w] + L[i + w]) / 4;
        hf += Math.abs(L[i] - m);
        hfN++;
      }
      if (n) prof.push(s / n);
    }
    const centerLine = bandN && all ? band / bandN / (all / allN) : 1;
    const buttons = periodic(prof);
    const texture = hfN ? hf / hfN : 0;
    if (buttons.ok && buttons.lag <= 30) list.push({ id: 'シャツ', score: base + 0.15 });
    else if (centerLine >= 1.8) list.push({ id: 'ジャケット', score: base + 0.1 }, { id: 'シャツ', score: base });
    else if (texture >= 2.2) list.push({ id: 'ニット', score: base + 0.1 }, { id: 'シャツ', score: base - 0.05 });
    else list.push({ id: 'シャツ', score: base }, { id: 'ニット', score: base - 0.05 }, { id: 'ジャケット', score: base - 0.08 });
  }
  list.sort((x, y) => y.score - x.score);
  const why = `縦横比${aspect.toFixed(2)}・袖の張り出し${ratio.toFixed(2)}・脚の分かれ${split.toFixed(2)}・腕の離れ${sideRuns.toFixed(2)}`;
  return { list: list.filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i), why };
}

// ---------------- 傷み
function boxOf(k: { x0: number; y0: number; x1: number; y1: number }, w: number, h: number, pad = 1): [number, number, number, number] {
  const x0 = Math.max(0, k.x0 - pad);
  const y0 = Math.max(0, k.y0 - pad);
  const x1 = Math.min(w - 1, k.x1 + pad);
  const y1 = Math.min(h - 1, k.y1 + pad);
  return [x0 / w, y0 / h, (x1 - x0 + 1) / w, (y1 - y0 + 1) / h];
}

/** 領域のまわり（2画素の輪）のうち、服の主な色（か近い色）の割合 */
function ringShare(c: Ctx, k: Comp): number {
  const own = new Set(k.pixels);
  const seen = new Set<number>();
  let dom = 0;
  let all = 0;
  for (const i of k.pixels) {
    const x = i % c.w;
    const y = (i - x) / c.w;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= c.w || yy >= c.h) continue;
        const j = yy * c.w + xx;
        if (own.has(j) || seen.has(j)) continue;
        seen.add(j);
        all++;
        const cl = c.cls[j];
        if (cl >= 0 && (c.names[cl] === c.dominant || near(c.names[cl], c.dominant))) dom++;
      }
  }
  return all ? dom / all : 0;
}

/** 領域の少し外側（3〜7画素）の線の多さ（プリント・柄の中なら多い） */
function ringEdge(c: Ctx, k: Comp): number {
  const x0 = Math.max(0, k.x0 - 7);
  const x1 = Math.min(c.w - 1, k.x1 + 7);
  const y0 = Math.max(0, k.y0 - 7);
  const y1 = Math.min(c.h - 1, k.y1 + 7);
  let e = 0;
  let n = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dx = x < k.x0 ? k.x0 - x : x > k.x1 ? x - k.x1 : 0;
      const dy = y < k.y0 ? k.y0 - y : y > k.y1 ? y - k.y1 : 0;
      const d = Math.max(dx, dy);
      if (d < 3) continue;
      const i = y * c.w + x;
      if (!c.filled[i]) continue;
      n++;
      if (c.sobel[i] > 9) e++;
    }
  return n ? e / n : 0;
}

/** 同じ種類で近い場所の見つけたものを1つにまとめる */
function mergeNear(ds: VisionDefect[]): VisionDefect[] {
  const out: VisionDefect[] = [];
  const hk = (id: VisionDefectId) => (id === 'tear' ? 'hole' : id);
  for (const d of [...ds].sort((x, y) => y.conf - x.conf)) {
    const pad = 0.03;
    const m = out.find(
      (o) =>
        hk(o.id) === hk(d.id) &&
        d.box[0] - pad < o.box[0] + o.box[2] && o.box[0] - pad < d.box[0] + d.box[2] && d.box[1] - pad < o.box[1] + o.box[3] && o.box[1] - pad < d.box[1] + d.box[3],
    );
    if (!m) {
      out.push({ ...d, box: [...d.box] as [number, number, number, number] });
      continue;
    }
    const x0 = Math.min(m.box[0], d.box[0]);
    const y0 = Math.min(m.box[1], d.box[1]);
    const x1 = Math.max(m.box[0] + m.box[2], d.box[0] + d.box[2]);
    const y1 = Math.max(m.box[1] + m.box[3], d.box[1] + d.box[3]);
    m.box = [x0, y0, x1 - x0, y1 - y0];
    // 細長くつながったら破れ
    if (m.id === 'hole' && Math.max(m.box[2], m.box[3]) > 3 * Math.min(m.box[2], m.box[3])) {
      m.id = 'tear';
      m.label = VISION_DEFECT_LABEL.tear;
    }
  }
  return out;
}

function minOver(px: number[], v: ArrayLike<number>) {
  let m = Infinity;
  for (const i of px) if (v[i] < m) m = v[i];
  return px.length ? m : 0;
}

function meanOver(px: number[], v: ArrayLike<number>) {
  let s = 0;
  for (const i of px) s += v[i];
  return px.length ? s / px.length : 0;
}

function detectDefects(c: Ctx, bg: { raw: Mask; dist: Float32Array; T: number; domDist: number } | null, pattern: PatternId | null, edgeRatio: number): VisionDefect[] {
  const { w, h, L, A, B, filled, area, bbox, sobel } = c;
  const inner = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inner[i] = c.body[i] && !c.open[i] ? 1 : 0;
  // 穴（背景の色）は inner の外になるので、穴の形を埋めた内側でも距離を測る
  const innerFilled = fillHoles(inner, w, h);
  const out: VisionDefect[] = [];
  // ふち・すき間からの距離（すき間に近い影や角を傷みと間違えないように）
  const distIn = distanceInside(inner, w, h);
  const minDim = Math.min(bbox.bw, bbox.bh);

  // (a) 服の内側に背景の色が見える＝穴・破れ
  if (bg) {
    const hole = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (filled[i] && !c.open[i] && !bg.raw[i] && bg.dist[i] < bg.T * 0.8) hole[i] = 1;
    const { comps } = components(hole, w, h, 3);
    const ambiguous = bg.domDist < bg.T * 1.6; // 服と背景の色が近い（白い服を白い床で撮ったなど）
    for (const k of comps) {
      if (k.area > area * 0.015) continue; // 大きすぎる＝縞やすき間
      if (meanOver(k.pixels, distanceInside(innerFilled, w, h)) < 1.5) continue;
      // 穴のまわりは服の主な色のはず（プリントの白い部分などを除く）
      if (ringShare(c, k) < 0.6 || ringEdge(c, k) > 0.22) continue;
      const len = Math.max(k.x1 - k.x0, k.y1 - k.y0) + 1;
      if (k.elong > 6 && len > minDim * 0.25) continue;
      const tear = k.elong >= 3.2 && len >= 6;
      // プリントの中は、プリントの白い部分かもしれない
      const rx = (k.cx - bbox.x0) / bbox.bw;
      const ry = (k.cy - bbox.y0) / bbox.bh;
      const inPrint = pattern === '写真・イラスト' && rx > 0.25 && rx < 0.75 && ry > 0.15 && ry < 0.62;
      const conf = Math.min(0.95, (0.62 + 0.18 * clamp01(k.area / 30) + 0.12 * clamp01((bg.domDist - bg.T) / 30)) * (ambiguous ? 0.65 : 1) * (inPrint ? 0.6 : 1));
      out.push({ id: tear ? 'tear' : 'hole', label: VISION_DEFECT_LABEL[tear ? 'tear' : 'hole'], conf, box: boxOf(k, w, h), note: inPrint ? '背景の色が見えます（プリントの一部かもしれません）' : '服の内側に背景の色が見えます' });
    }
  }

  // 縞・チェック・ドット・迷彩の服では、柄を傷みと間違えるので点の傷みは探さない。
  // 無地・プリント・切り替えなら探す（本物の写真はしわや布目で線が多いので、服全体ではなく点のまわりが無地かで見る）
  const solid = c.closeUp || !['ボーダー', 'ストライプ', 'チェック', 'ドット', '迷彩'].includes(pattern ?? '');
  debug('gate', { solid, pattern, edgeRatio: Math.round(edgeRatio * 1000) / 1000, domShare: Math.round(c.domShare * 100) / 100, dominant: c.dominant });
  const R = Math.max(4, Math.round(minDim * (c.closeUp ? 0.05 : 0.07)));
  const mL = maskedMean(L, inner, w, h, R);
  const mA = maskedMean(A, inner, w, h, R);
  const mB = maskedMean(B, inner, w, h, R);
  const okComp = (k: Comp, maxShare: number, maxElong: number) =>
    k.area <= area * maxShare &&
    k.elong <= maxElong &&
    k.area / ((k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1)) >= 0.3 &&
    minOver(k.pixels, distIn) >= (c.closeUp ? 1 : 2) &&
    // まわりが服の主な色（顔・手・プリントの中を除く）
    (c.closeUp || ringShare(c, k) >= 0.55);

  if (solid) {
    // (b) 周りよりはっきり暗い・明るい小さな点＝穴（または濃いシミ）
    const spot = new Uint8Array(w * h);
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!inner[i]) continue;
      const dl = L[i] - mL[i];
      const de = Math.hypot(dl, A[i] - mA[i], B[i] - mB[i]);
      if (de < 16) continue;
      if (dl < -Math.max(15, 0.3 * mL[i])) (spot[i] = 1), (dark[i] = 1);
      else if (mL[i] < 45 && dl > 28) spot[i] = 1;
    }
    let spots = components(spot, w, h, 3).comps.filter((k) => okComp(k, 0.012, 8) || (k.elong > 3.2 && k.area <= area * 0.012 && minOver(k.pixels, distIn) >= 2));
    // 縦に3つ以上並ぶ同じくらいの点はボタンとみなす
    const buttons = new Set<Comp>();
    for (const k of spots) {
      const line = spots.filter((o) => Math.abs(o.cx - k.cx) < bbox.bw * 0.03 && o.area < k.area * 2.5 && o.area > k.area / 2.5);
      if (line.length >= 3) line.forEach((o) => buttons.add(o));
    }
    spots = spots.filter((k) => !buttons.has(k));
    for (const k of spots) {
      // 中に線が多い（文字・ロゴ）は除く
      if (k.area > 30 && meanOver(k.pixels, sobel) > 16) continue;
      const isDark = meanOver(k.pixels, dark) > 0.5;
      const depth = Math.abs(meanOver(k.pixels, L) - meanOver(k.pixels, mL));
      const tear = k.elong >= 3.2 && Math.max(k.x1 - k.x0, k.y1 - k.y0) >= 5;
      if (isDark || (c.closeUp && depth > 30)) {
        if (tear) out.push({ id: 'tear', label: VISION_DEFECT_LABEL.tear, conf: 0.4 + 0.25 * clamp01((depth - 22) / 30), box: boxOf(k, w, h), note: '細長い暗い線（破れか、しわ・縫い目の影）' });
        else out.push({ id: 'hole', label: '穴', conf: 0.45 + 0.25 * clamp01((depth - 15) / 30), box: boxOf(k, w, h), note: isDark ? '周りよりはっきり暗い点（穴か濃いシミ）' : '濃い色の服に明るい点（穴か色抜け）' });
      } else {
        if (ringEdge(c, k) < 0.22) out.push({ id: 'stain', label: 'シミ', conf: 0.42, box: boxOf(k, w, h), note: '濃い色の服に明るい点（色抜けか汚れ）' });
      }
    }
    // (c) 周りと少し色が違う、ふちのぼやけた点＝シミ
    const st = new Uint8Array(w * h);
    const dEl = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!inner[i] || spot[i]) continue;
      const dl = L[i] - mL[i];
      const db = B[i] - mB[i];
      const de = Math.hypot(dl, A[i] - mA[i], db);
      dEl[i] = de;
      if (de >= 6.5 && (dl < -3 || db > 3)) st[i] = 1;
    }
    const stComps = components(erode(dilate(st, w, h, 1), w, h, 1), w, h, 4).comps;
    // 細長く暗い線は破れ（細い破れは縮小すると色がまざってシミのように見える）
    for (const k of stComps) {
      if (k.elong <= 4 || k.area > area * 0.02 || minOver(k.pixels, distIn) < 2) continue;
      const dl = meanOver(k.pixels, L) - meanOver(k.pixels, mL);
      const len = Math.max(k.x1 - k.x0, k.y1 - k.y0) + 1;
      if (dl < -8 && len >= 6 && len <= minDim * 0.3 && ringEdge(c, k) < 0.18) out.push({ id: 'tear', label: VISION_DEFECT_LABEL.tear, conf: 0.45, box: boxOf(k, w, h), note: '細長い暗い線（破れか縫い目・しわの影）' });
    }
    const stains = stComps
      .filter((k) => okComp(k, 0.05, 4))
      .map((k) => ({ k, de: meanOver(k.pixels, dEl), edge: meanOver(k.pixels, sobel), ring: ringEdge(c, k) }))
      .filter((x) => x.de >= 8.5 && !(x.k.area > 30 && x.edge > 14) && x.ring < 0.22)
      .sort((x, y) => y.de * Math.sqrt(y.k.area) - x.de * Math.sqrt(x.k.area))
      .slice(0, 3);
    for (const { k, de } of stains) {
      // 色が背景（床）とほぼ同じなら、小さな穴から床が見えている
      if (bg && meanOver(k.pixels, bg.dist) < bg.T * 1.1 && bg.domDist > bg.T * 1.6) {
        out.push({ id: 'hole', label: '穴', conf: 0.6, box: boxOf(k, w, h), note: '小さく背景の色が見えます' });
        continue;
      }
      out.push({ id: 'stain', label: 'シミ', conf: Math.min(0.85, 0.4 + 0.3 * clamp01((de - 8.5) / 15) + 0.15 * clamp01(k.area / 40)), box: boxOf(k, w, h), note: '周りと色が少し違うところ' });
    }
  }

  // (d) 白っぽい服の黄色いところ＝黄ばみ
  const domPx: number[] = [];
  for (let i = 0; i < w * h; i++) if (inner[i] && c.cls[i] >= 0 && c.names[c.cls[i]] === c.dominant) domPx.push(i);
  const dL0 = median(domPx.map((i) => L[i]));
  const dA0 = median(domPx.map((i) => A[i]));
  const dB0 = median(domPx.map((i) => B[i]));
  const light = dL0 >= 66 && Math.hypot(dA0, dB0) <= 16;
  if (light) {
    const y = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!inner[i]) continue;
      const dl = L[i] - dL0;
      // 肌（赤みも強い）は除く
      if (B[i] - dB0 >= 5 && A[i] - dA0 > -3 && A[i] - dA0 < 5 && dl > -22 && dl < 6) y[i] = 1;
    }
    const ys = components(dilate(erode(y, w, h, 1), w, h, 1), w, h, Math.max(6, Math.round(area * 0.003))).comps;
    for (const k of ys) {
      if (k.area > area * 0.45) continue;
      const db = meanOver(k.pixels, B) - dB0;
      if (db < 6.5) continue;
      // 黄ばみはふちがぼやけて中に線がない（プリントの黄色を除く）
      if (ringEdge(c, k) > 0.3 || meanOver(k.pixels, sobel) > 14) continue;
      out.push({ id: 'yellow', label: '黄ばみ', conf: Math.min(0.9, 0.45 + 0.3 * clamp01((db - 6.5) / 8) + 0.15 * clamp01(k.area / (area * 0.02))), box: boxOf(k, w, h), note: '白っぽい服の中で黄色みが強いところ' });
    }
    // 黄ばみとシミが同じ場所なら、黄みが強いほうを残す
    for (const yv of out.filter((d) => d.id === 'yellow')) {
      for (let j = out.length - 1; j >= 0; j--) if (out[j].id === 'stain' && overlap(out[j].box, yv.box) > 0.5) out.splice(j, 1);
    }
  }

  // (e) 色が薄く・くすんだところ＝色あせ（ブロックごとに比べる）
  const G = c.closeUp ? 6 : 8;
  const blocks: { gx: number; gy: number; L: number; C: number; valid: boolean }[] = [];
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const x0 = Math.floor(bbox.x0 + (bbox.bw * gx) / G);
      const x1 = Math.floor(bbox.x0 + (bbox.bw * (gx + 1)) / G);
      const y0 = Math.floor(bbox.y0 + (bbox.bh * gy) / G);
      const y1 = Math.floor(bbox.y0 + (bbox.bh * (gy + 1)) / G);
      let gN = 0;
      let dN = 0;
      let sl = 0;
      let sc = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const i = yy * w + xx;
          if (!inner[i]) continue;
          gN++;
          const cl = c.cls[i];
          // 色あせは主な色が薄くなるので、主な色か近い色の画素で見る
          if (cl >= 0 && (c.names[cl] === c.dominant || near(c.names[cl], c.dominant))) {
            dN++;
            sl += L[i];
            sc += Math.hypot(A[i], B[i]);
          }
        }
      const total = Math.max(1, (x1 - x0) * (y1 - y0));
      blocks.push({ gx, gy, L: dN ? sl / dN : 0, C: dN ? sc / dN : 0, valid: gN >= total * 0.6 && dN >= gN * 0.6 && dN >= 6 });
    }
  const vb = blocks.filter((b) => b.valid);
  if (vb.length >= 8 && !(light && c.dominant === '白')) {
    const medL = median(vb.map((b) => b.L));
    const medC = median(vb.map((b) => b.C));
    const sat = (b: { L: number; C: number }) => b.C / (b.L + 16);
    const medS = median(vb.map(sat));
    // 照明のむら（片側だけ明るい）を平面で差し引く
    let fit = planeFit(vb.map((b) => [b.gx / G, b.gy / G, b.L]));
    {
      // 色あせたブロックに引っぱられないよう、外れたブロックを除いてもう一度当てる
      const res0 = vb.map((b) => b.L - (fit[0] + fit[1] * (b.gx / G) + fit[2] * (b.gy / G)));
      const mad = median(res0.map((x) => Math.abs(x)));
      const keep = vb.filter((_, i) => Math.abs(res0[i]) <= 1.5 * mad + 2);
      if (keep.length >= 6) fit = planeFit(keep.map((b) => [b.gx / G, b.gy / G, b.L]));
    }
    const faded = new Set<number>();
    for (const b of vb) {
      const res = b.L - (fit[0] + fit[1] * (b.gx / G) + fit[2] * (b.gy / G));
      const chromatic = medC >= 12;
      if (chromatic ? sat(b) <= medS * 0.8 && b.L - medL >= 3 : medL <= 72 && res >= 5 && b.L - medL >= 6) faded.add(b.gy * G + b.gx);
    }
    // つながったブロックのまとまり
    const seen = new Set<number>();
    let bestGroup: number[] = [];
    for (const s of faded) {
      if (seen.has(s)) continue;
      const group: number[] = [];
      const st = [s];
      seen.add(s);
      while (st.length) {
        const q = st.pop()!;
        group.push(q);
        const qx = q % G;
        const qy = Math.floor(q / G);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = qx + dx;
            const ny = qy + dy;
            const id = ny * G + nx;
            if (nx >= 0 && ny >= 0 && nx < G && ny < G && faded.has(id) && !seen.has(id)) (seen.add(id), st.push(id));
          }
      }
      if (group.length > bestGroup.length) bestGroup = group;
    }
    if (bestGroup.length >= 3 && bestGroup.length <= vb.length * 0.7) {
      const gxs = bestGroup.map((q) => q % G);
      const gys = bestGroup.map((q) => Math.floor(q / G));
      const k = {
        x0: Math.floor(bbox.x0 + (bbox.bw * Math.min(...gxs)) / G),
        x1: Math.floor(bbox.x0 + (bbox.bw * (Math.max(...gxs) + 1)) / G) - 1,
        y0: Math.floor(bbox.y0 + (bbox.bh * Math.min(...gys)) / G),
        y1: Math.floor(bbox.y0 + (bbox.bh * (Math.max(...gys) + 1)) / G) - 1,
      };
      out.push({ id: 'fade', label: '色あせ', conf: Math.min(0.85, 0.45 + 0.08 * (bestGroup.length - 3)), box: boxOf(k, w, h, 0), note: medC >= 12 ? 'ほかより色が薄く、鮮やかさが落ちたところ' : '濃い色の服で、ほかより白っぽいところ' });
    }
  }

  // (f) アップの写真の細かい粒＝毛玉
  if (c.closeUp) {
    const m5 = maskedMean(L, inner, w, h, 5);
    const bright = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (inner[i] && L[i] - m5[i] >= 6) bright[i] = 1;
    const spots = components(bright, w, h, 3, false).comps.filter((k) => k.area <= 70 && k.elong < 2.5 && k.area / ((k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1)) >= 0.4).length;
    const density = (spots / Math.max(1, area)) * 1000;
    debug('pill', density);
    if (density >= 0.25) out.push({ id: 'pill', label: '毛玉', conf: Math.min(0.7, 0.42 + 0.28 * clamp01((density - 0.25) / 0.5)), box: [0.05, 0.05, 0.9, 0.9], note: `細かい粒が多い（1000画素あたり${density.toFixed(1)}個）` });
  }

  // 色あせ・毛玉の範囲の中の「シミ」は、そのふちを拾ったものとみなす
  const wide = out.filter((d) => d.id === 'fade' || d.id === 'pill');
  let rest = out.filter((d) => !(d.id === 'stain' && wide.some((f) => overlap(d.box, f.box) > 0.6)));
  if (!c.closeUp) {
    // 縦に3つ以上並ぶ同じくらいの点＝ボタン、前の真ん中の細い線＝ファスナー・前立て
    const midX = (bbox.x0 + bbox.bw / 2) / w;
    const small = rest.filter((d) => d.id !== 'fade' && d.id !== 'yellow');
    const isButton = (d: VisionDefect) =>
      small.filter((o) => Math.abs(o.box[0] + o.box[2] / 2 - (d.box[0] + d.box[2] / 2)) < (bbox.bw / w) * 0.03 && o.box[2] * o.box[3] < d.box[2] * d.box[3] * 3 && o.box[2] * o.box[3] > (d.box[2] * d.box[3]) / 3).length >= 3;
    const onPlacket = (d: VisionDefect) => Math.abs(d.box[0] + d.box[2] / 2 - midX) < (bbox.bw / w) * 0.025 && d.box[2] < (bbox.bw / w) * 0.05;
    rest = rest.filter((d) => d.id === 'fade' || d.id === 'yellow' || !(isButton(d) || onPlacket(d)));
  }
  return mergeNear(rest.filter((d) => d.conf >= 0.4)).sort((x, y) => y.conf - x.conf).slice(0, 8);
}

function overlap(a: [number, number, number, number], b: [number, number, number, number]) {
  const x = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]));
  const y = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
  return (x * y) / Math.max(1e-6, Math.min(a[2] * a[3], b[2] * b[3]));
}

/** 最小二乗で平面 L = p0 + p1 x + p2 y を当てる */
function planeFit(pts: number[][]): [number, number, number] {
  let sx = 0, sy = 0, sl = 0, sxx = 0, syy = 0, sxy = 0, sxl = 0, syl = 0;
  const n = pts.length;
  for (const [x, y, l] of pts) {
    sx += x; sy += y; sl += l; sxx += x * x; syy += y * y; sxy += x * y; sxl += x * l; syl += y * l;
  }
  // 3x3 の連立方程式
  const M = [
    [n, sx, sy, sl],
    [sx, sxx, sxy, sxl],
    [sy, sxy, syy, syl],
  ];
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-9) return [sl / Math.max(1, n), 0, 0];
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c];
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

/** 服の形を見つける（写真の縁の色を背景とみなし、それと違う、真ん中寄りのいちばん大きなまとまり） */
export function segment(img: Px) {
  const w = img.width;
  const h = img.height;
  const n = w * h;
  const { L, A, B } = toLab(img);
  // 1. 背景（写真の縁の色）
  const bw = Math.max(2, Math.round(Math.min(w, h) * 0.03));
  const border: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (x < bw || y < bw || x >= w - bw || y >= h - bw) border.push(L[y * w + x], A[y * w + x], B[y * w + x]);
  const bkm = kmeans(new Float32Array(border), 3, 8);
  const total = border.length / 3;
  const bgs: { c: [number, number, number]; spread: number }[] = [];
  for (let k = 0; k < bkm.counts.length; k++)
    if (bkm.counts[k] >= total * 0.12) bgs.push({ c: [bkm.centers[k * 3], bkm.centers[k * 3 + 1], bkm.centers[k * 3 + 2]], spread: bkm.spread[k] });
  const bgSpread = bgs.reduce((s, b) => s + b.spread, 0) / Math.max(1, bgs.length);
  const T = Math.max(10, Math.min(28, 2.2 * bgSpread + 6));
  const dist = new Float32Array(n);
  const raw = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let d = Infinity;
    for (const b of bgs) d = Math.min(d, dE(L[i], A[i], B[i], b.c[0], b.c[1], b.c[2]));
    dist[i] = d;
    raw[i] = d > T ? 1 : 0;
  }
  // 2. 服の形（小さなすき間を閉じ、小さな点を消し、真ん中寄りのいちばん大きなまとまりを服とする）
  let fg = erode(dilate(raw, w, h, 1), w, h, 1);
  fg = dilate(erode(fg, w, h, 1), w, h, 1);
  const { labels, comps } = components(fg, w, h, Math.max(20, n * 0.003), false);
  let best: Comp | null = null;
  let bestScore = 0;
  for (const k of comps) {
    if (k.area < n * 0.01) continue;
    const d = Math.hypot(k.cx / w - 0.5, k.cy / h - 0.5) / 0.7071;
    const s = k.area * (1 - 0.6 * d);
    if (s > bestScore) (bestScore = s), (best = k);
  }
  // 同じ服の、背景と同じ色の部分（白い床の上の白い縞など）で分かれたまとまりもつなげる
  const parts = new Uint8Array(n);
  let close = 3;
  if (best) {
    const ex = 0.04;
    const b0 = best;
    const keep = new Set<number>([b0.id]);
    // 近くのまとまりを順にたどってつなげる（縞の1本ずつが別のまとまりになっていても、服全体になる）
    const touch = (a: Comp, k: Comp) => k.x1 >= a.x0 - w * ex && k.x0 <= a.x1 + w * ex && k.y1 >= a.y0 - h * ex && k.y0 <= a.y1 + h * ex;
    const queue: Comp[] = [b0];
    while (queue.length) {
      const a = queue.pop()!;
      for (const k of comps)
        if (!keep.has(k.id) && touch(a, k)) {
          keep.add(k.id);
          queue.push(k);
        }
    }
    for (let i = 0; i < n; i++) parts[i] = keep.has(labels[i]) ? 1 : 0;
    if (keep.size >= 3) close = 6; // 縞で分かれているときは、広めにつなぐ
    debug('segment', { comps: comps.length, keep: keep.size, best: [b0.x0, b0.y0, b0.x1, b0.y1, b0.area] });
  }
  const filled = fillHoles(erode(dilate(parts, w, h, close), w, h, close), w, h);
  // 背景の色のまま写真の縁までつながるところ（腕と胴のすき間など）は服ではない
  const reach = fillHoles(raw, w, h);
  const open = new Uint8Array(n);
  for (let i = 0; i < n; i++) open[i] = filled[i] && !reach[i] ? 1 : 0;
  const coverage = filled.reduce((s, v) => s + v, 0) / n;
  const found = !!best && coverage >= 0.06 && coverage <= 0.92;
  // 形を整える前の服（へこんだ角の影などを含まない）。傷みはこの内側だけで探す
  const body = fillHoles(parts, w, h);
  return { w, h, L, A, B, bgs, bgSpread, T, dist, raw, garment: filled, filled, open, body, coverage, found };
}

/** 写真を読み取る。closeUp：傷んだところのアップ（服の形は見ない） */
export function analyzePhoto(src: Px, opts: { closeUp?: boolean; size?: number } = {}): VisionResult {
  const t0 = now();
  const img = resize(src, opts.size ?? (opts.closeUp ? 400 : 320));
  const seg = segment(img);
  const { w, h, L, A, B, bgs, bgSpread, T, dist, raw, found } = seg;
  let open = seg.open;
  let body = seg.body;
  const n = w * h;
  const tips: string[] = [];
  let { garment, filled, coverage } = seg;
  let closeUp = !!opts.closeUp;
  if (!found) closeUp = true;
  if (closeUp) {
    garment = new Uint8Array(n);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) garment[y * w + x] = 1;
    filled = garment;
    coverage = 1;
    open = new Uint8Array(n);
    body = garment;
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (filled[y * w + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const bbox = { x0, y0, x1, y1, bw: x1 - x0 + 1, bh: y1 - y0 + 1 };
  const touches = [x0 <= 1, y0 <= 1, x1 >= w - 2, y1 >= h - 2].filter(Boolean).length;

  // 3. 色
  let inner = erode(garment, w, h, closeUp ? 2 : 2);
  if (inner.reduce((s, v) => s + v, 0) < 200) inner = garment;
  const idx: number[] = [];
  for (let i = 0; i < n; i++) if (inner[i]) idx.push(i);
  const stride = Math.max(1, Math.floor(idx.length / 6000));
  const pts: number[] = [];
  for (let j = 0; j < idx.length; j += stride) pts.push(L[idx[j]], A[idx[j]], B[idx[j]]);
  const ckm = kmeans(new Float32Array(pts), 6, 10);
  const K = ckm.counts.length;
  const names: ColorId[] = [];
  for (let k = 0; k < K; k++) names.push(nameColor(ckm.centers[k * 3], ckm.centers[k * 3 + 1], ckm.centers[k * 3 + 2]));
  // 影・光で分かれた同じ色をまとめる（大きいまとまりの名前に寄せる）
  const order = [...Array(K).keys()].sort((a, b) => ckm.counts[b] - ckm.counts[a]);
  for (const k of order) {
    for (const big of order) {
      if (big === k || ckm.counts[big] <= ckm.counts[k]) continue;
      const d = dE(ckm.centers[k * 3], ckm.centers[k * 3 + 1], ckm.centers[k * 3 + 2], ckm.centers[big * 3], ckm.centers[big * 3 + 1], ckm.centers[big * 3 + 2]);
      if (names[k] !== names[big] && near(names[k], names[big]) && d < 22) {
        names[k] = names[big];
        break;
      }
    }
  }
  const shareMap = new Map<ColorId, number>();
  const sampled = pts.length / 3;
  for (let k = 0; k < K; k++) shareMap.set(names[k], (shareMap.get(names[k]) ?? 0) + ckm.counts[k] / Math.max(1, sampled));
  const shares = [...shareMap].map(([id, share]) => ({ id, share })).sort((a, b) => b.share - a.share);
  let colors = shares.filter((s) => s.share >= 0.1).map((s) => s.id);
  if (!colors.length && shares[0]) colors = [shares[0].id];
  // 4色以上あっても「マルチ」にはせず、面積の大きい順に出す（人や背景が写ると色が増えるため）
  colors = colors.slice(0, 3);

  // 画素ごとの色のまとまり
  const cls = new Int8Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    if (!garment[i]) continue;
    let bd = Infinity;
    let bk = 0;
    for (let k = 0; k < K; k++) {
      const d = (L[i] - ckm.centers[k * 3]) ** 2 + (A[i] - ckm.centers[k * 3 + 1]) ** 2 + (B[i] - ckm.centers[k * 3 + 2]) ** 2;
      if (d < bd) (bd = d), (bk = k);
    }
    cls[i] = bk;
  }
  const area = garment.reduce((s, v) => s + v, 0);
  const { mag: sobel } = sobelOf(L, w, h);
  const ctx: Ctx = { w, h, L, A, B, garment, filled, inner, open, body: erode(body, w, h, 2), area, bbox, cls, names, dominant: shares[0]?.id ?? 'グレー', domShare: shares[0]?.share ?? 0, shares, sobel, closeUp };

  // 4. 柄・種類
  const pat = detectPattern(ctx);
  const cat = !closeUp && touches <= 1 ? detectCategory(ctx) : { list: [], why: '' };
  // 5. 傷み
  let domDist = Infinity;
  const dk = order[0];
  for (const b of bgs) domDist = Math.min(domDist, dE(ckm.centers[dk * 3], ckm.centers[dk * 3 + 1], ckm.centers[dk * 3 + 2], b.c[0], b.c[1], b.c[2]));
  // 服の形が見つからなかった全体の写真は、傷みを探さない（人や物が多い写真で、模様や影を傷みと間違えるため）
  let defects = !found && !opts.closeUp ? [] : detectDefects(ctx, closeUp ? null : { raw, dist, T, domDist }, pat.id, pat.edgeRatio);
  // 無地の床に広げた写真でなければ（背景に物が多い・服がはみ出す・小さい）、見つけた傷みは「かもしれない」にとどめる
  const plain = closeUp || (bgSpread <= 10 && touches <= 1 && coverage >= 0.12 && coverage <= 0.85);
  if (!plain) defects = defects.map((d) => ({ ...d, conf: Math.min(d.conf, 0.45) }));

  // 撮り方のアドバイス
  let sumL = 0;
  let lap = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      sumL += L[i];
      lap += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]);
    }
  const inside = (w - 2) * (h - 2);
  if (sumL / inside < 22) tips.push('写真が暗めです。明るいところで撮ると、色や傷みを読み取りやすくなります');
  if (lap / inside < 2) tips.push('ピントが合っていないかもしれません。傷みは近づいてもう1枚撮ると見つけやすくなります');
  if (!opts.closeUp && found && touches >= 2) tips.push('服の一部が写真からはみ出しています。全体が入るように撮ると、種類も読み取れます');
  if (!opts.closeUp && !found) tips.push('服の形を見つけられませんでした（傷みは読み取っていません）。無地の床に広げて撮ると、形と穴・シミを読み取れます');
  else if (!opts.closeUp && !plain && defects.length) tips.push('背景に物が多い・服がはみ出している写真なので、見つけた傷みは目安です。無地の床に広げて撮ると確かになります');
  else if (!opts.closeUp && bgSpread > 12) tips.push('背景に模様や物があります。無地の床や壁の前で撮ると、服の形と傷みを読み取りやすくなります');
  if (!opts.closeUp && !defects.some((d) => d.id === 'pill')) tips.push('毛玉や小さな穴は、近づいて撮った「傷んだところ」の写真で見つけやすくなります');

  const categories = cat.list;
  return {
    found,
    closeUp,
    coverage,
    category: categories[0] && categories[0].score >= 0.4 ? { id: categories[0].id, conf: categories[0].score, why: cat.why } : null,
    categories,
    colors,
    colorShares: shares.map((s) => ({ id: s.id, share: Math.round(s.share * 1000) / 1000 })),
    pattern: pat.id,
    patternConf: pat.conf,
    defects,
    tips,
    plain,
    ms: Math.round(now() - t0),
  };
}

/** 写真の中の場所を言葉にする（「右上」など） */
export function placeWord(box: [number, number, number, number]): string {
  const cx = box[0] + box[2] / 2;
  const cy = box[1] + box[3] / 2;
  const v = cy < 0.36 ? '上' : cy > 0.64 ? '下' : '';
  const hz = cx < 0.36 ? '左' : cx > 0.64 ? '右' : '';
  if (!v && !hz) return '中央';
  return `${hz}${v}`.replace(/^(上|下)$/, '$1のほう').replace(/^(左|右)$/, '$1のほう');
}
