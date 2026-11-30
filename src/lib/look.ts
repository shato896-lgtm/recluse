// 見た目（色・柄・ロゴやマーク）からの判定。
// AI は写真に見える色・柄・マークを決まった言葉で書くだけ。ブランドやカラーリングの候補は、
// アプリの知識（visual/ のロゴの手がかり・カラーリング・チームのカラー）と照らし合わせてここで出す。
// 文字（タグ・ロゴの表記）が読めたときはそちらを優先し、見た目は「候補」と「確かめるための材料」として出す。
import { VISUAL_CUES } from '../data/appraisal/visual';
import { containsBounded, findBrand, modelsOf, textHas, type Brand, type ModelInfo } from './appraise';
import type { AnalysisResult, ColorId, PatternId } from '../types';

interface Cue {
  brandName: string;
  product: string | null;
  keys: string[];
  text: string;
}

let CUES: Cue[] | null = null;
function cues(): Cue[] {
  if (CUES) return CUES;
  CUES = VISUAL_CUES.map((row) => {
    const [head, keys = '', text = ''] = row.split('|');
    const [brandName, product = null] = head.split('>');
    return { brandName, product, keys: keys.split('/').filter(Boolean), text };
  });
  return CUES;
}

export interface CueHit {
  brand: Brand;
  /** 特定の商品の手がかりなら、その商品名 */
  product: string | null;
  /** 見分け方の説明 */
  text: string;
  /** 写真の説明のどの言葉で当たったか */
  word: string;
}

/** このブランドの見た目の見分け方（ブランドの画面に出す） */
export function cuesOf(b: Brand | null): { product: string | null; text: string }[] {
  if (!b) return [];
  return cues()
    .filter((c) => findBrand(c.brandName)?.id === b.id)
    .map((c) => ({ product: c.product, text: c.text }));
}

/** 写真の説明（マーク・モデル・タグの文字）に、ロゴや柄の手がかりが出てくるか */
export function findCues(texts: (string | null | undefined)[]): CueHit[] {
  const t = texts.filter(Boolean).join(' / ');
  if (!t.trim()) return [];
  const out: CueHit[] = [];
  for (const c of cues()) {
    const word = c.keys.find((k) => textHas(t, k));
    if (!word) continue;
    const brand = findBrand(c.brandName);
    if (!brand) continue;
    if (out.some((h) => h.brand.id === brand.id && h.product === c.product)) continue;
    out.push({ brand, product: c.product, text: c.text, word });
  }
  return out;
}

// ---------------------------------------------------------------- 色の近さ

/** 近い色（写真の光や言い方で入れ替わりやすいもの）は半分の一致とみなす */
const NEAR: [ColorId, ColorId][] = [
  ['白', 'ベージュ'], ['白', '銀'], ['白', 'グレー'], ['グレー', '銀'], ['グレー', '黒'], ['紺', '青'], ['紺', '黒'], ['青', '水色'],
  ['赤', 'エンジ'], ['赤', 'ピンク'], ['赤', 'オレンジ'], ['緑', 'カーキ'], ['緑', 'ティール'], ['青', 'ティール'], ['水色', 'ティール'],
  ['茶', 'ベージュ'], ['茶', 'カーキ'], ['黄', '金'], ['黄', 'オレンジ'], ['紫', 'ピンク'], ['紫', 'エンジ'], ['銀', '金'],
];
const near = (a: ColorId, b: ColorId) => (a === b ? 1 : NEAR.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? 0.5 : 0);
const W = [1, 0.7, 0.5, 0.4];
const w = (i: number) => W[i] ?? 0.3;

/** 写真の色と商品のカラーリングの近さ（0〜1）。先に書いた色（面積の大きい色）ほど重く数える */
export function colorScore(observed: ColorId[], product: ColorId[]): number {
  if (!observed.length || !product.length) return 0;
  if (product.length === 1 && product[0] === 'マルチ') return observed.includes('マルチ') || observed.length >= 3 ? 0.7 : 0.2;
  const side = (A: ColorId[], B: ColorId[]) => A.reduce((s, c, i) => s + w(i) * Math.max(0, ...B.map((d) => near(c, d))), 0);
  const total = observed.reduce((s, _, i) => s + w(i), 0) + product.reduce((s, _, i) => s + w(i), 0);
  return (side(observed, product) + side(product, observed)) / total;
}

export interface ColorCandidate {
  model: ModelInfo;
  score: number;
}

/**
 * 色から近いカラーリングの商品を探す。モデル（例：ダンク ロー）が分かっていれば、そのカラーリング違いの中から選ぶ。
 * 0.55 未満は出さない。
 */
export function colorCandidates(brand: Brand | null, colors: ColorId[], base: ModelInfo | null, limit = 5): ColorCandidate[] {
  if (!brand || !colors.length) return [];
  let pool = modelsOf(brand).filter((m) => m.colors?.length);
  if (base) {
    const narrower = pool.filter((m) => m !== base && m.keys.some((k) => base.keys.some((bk) => k.length > bk.length && containsBounded(k, bk))));
    if (narrower.length) pool = narrower;
    else if (base.colors?.length) return [];
  }
  const scored = pool
    .map((model) => ({ model, score: colorScore(colors, model.colors!) }))
    .filter((x) => x.score >= 0.55)
    .sort((a, b) => b.score - a.score);
  // 同じもの（年だけ違う代表のモデル・同じカラーリングの別名）は1つにまとめる
  const seen = new Set<string>();
  const out: ColorCandidate[] = [];
  for (const x of scored) {
    const key = `${x.model.label.replace(/\s*(19|20)\d{2}\b.*$/, '').trim()}|${x.model.colors!.join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(x);
  }
  return out.slice(0, limit);
}

/** 写真の色とほぼ同じ（0.9以上）カラーリングの商品がいくつあるか（多いときは色だけでは決められない） */
export function sameColorCount(brand: Brand | null, colors: ColorId[]): number {
  if (!brand || !colors.length) return 0;
  return modelsOf(brand).filter((m) => m.colors?.length && colorScore(colors, m.colors) >= 0.9).length;
}

export interface Look {
  colors: ColorId[];
  pattern: PatternId | null;
  marks: string[];
  /** ブランドが分からない（データにない）ときの、見た目からのブランドの候補 */
  brandCandidates: CueHit[];
  /** 分かったブランドの見た目の特徴と一致したもの（確かめる材料） */
  sameBrand: CueHit[];
  /** 分かったブランドとは別のブランドの特徴に見えるもの */
  otherBrand: CueHit[];
  /** 色から近いカラーリングの候補 */
  candidates: ColorCandidate[];
  /** 判定に使ったモデルにカラーリングの知識があるとき、写真の色との近さ */
  modelColorMatch: number | null;
  /** 写真とほぼ同じ色の商品の数（多いときは色だけでは決められない） */
  sameColor: number;
}

const GENRE = /^(VINTAGE |U\.S\. MILITARY|EURO MILITARY|SOUVENIR JACKET|KIMONO|INDIAN JEWELRY|LOLITA FASHION)/;

/** 写真の見た目と、アプリの知識を照らし合わせる */
export function lookAt(result: AnalysisResult, brand: Brand | null, model: ModelInfo | null): Look {
  const colors = result.item.colors ?? [];
  const marks = result.item.marks ?? [];
  const hits = findCues([...marks, result.item.model, ...(result.tags?.text ?? [])]);
  const sameBrand = brand ? hits.filter((h) => h.brand.id === brand.id) : [];
  const others = hits.filter((h) => !brand || h.brand.id !== brand.id);
  const brandCandidates = brand ? [] : others.slice(0, 3);
  // ジャンル（バンドT・ミリタリーなど）はどのブランドにも重なるので、「別のブランドの特徴」には入れない
  const otherBrand = brand ? others.filter((h) => !GENRE.test(h.brand.name)).slice(0, 2) : [];
  const forColors = brand ?? brandCandidates[0]?.brand ?? null;
  const candidates = colorCandidates(forColors, colors, brand ? model : null).filter((c) => c.model !== model);
  const sameColor = model?.colors?.length ? 0 : sameColorCount(forColors, colors);
  return {
    colors,
    pattern: result.item.pattern ?? null,
    marks,
    brandCandidates,
    sameBrand,
    otherBrand,
    candidates,
    modelColorMatch: model?.colors?.length && colors.length ? colorScore(colors, model.colors) : null,
    sameColor,
  };
}
