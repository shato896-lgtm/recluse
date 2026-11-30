// 査定エンジン。ブランド・状態・真贋の確認ポイント・相場を、アプリに組み込んだ基礎データだけで決める。
// AI（Gemini）は写真から「書いてあること・見えること」を読み取るだけで、価格や状態の基準は持たない。
import { AUTH, GENERAL_POINTS, type AuthInfo } from '../data/appraisal/authenticity';
import { DEFECTS, MILDER, UNUSED, WORSE, type Defect } from '../data/appraisal/conditions';
import { MODELS, VALUE_HINTS } from '../data/appraisal/models';
import { PRODUCTS_A } from '../data/appraisal/products/workOutdoor';
import { PRODUCTS_B } from '../data/appraisal/products/designerLuxury';
import { PRODUCTS_C } from '../data/appraisal/products/index';
import { BRAND_ERA_CLUES, GENERAL_ERA_CLUES, type EraClue } from '../data/appraisal/eras';
import { BRAND_SERVICES, generalRepair, remakeFit, type BrandService } from '../data/appraisal/brandServices';
import {
  CATEGORY_MULT, GRADE_MARKET, GRADE_MULT, MIN_LISTING_PRICE, TIERS, UNKNOWN_BRAND, seasonMult, type Tier, type TierId,
} from '../data/appraisal/tiers';
import { DESIGNER } from '../data/appraisal/brands/designer';
import { CASUAL, DEPT, SELECT, SUIT } from '../data/appraisal/brands/domestic';
import { FAST, KIDS } from '../data/appraisal/brands/fastkids';
import { LUXURY } from '../data/appraisal/brands/luxury';
import { GOLF, OUTDOOR, SPORTS } from '../data/appraisal/brands/outdoor';
import { STREET } from '../data/appraisal/brands/street';
import { DENIM, TRAD, WORK } from '../data/appraisal/brands/trad';
import { BAGS, FOOTWEAR, GENRES } from '../data/appraisal/brands/footwearBags';
import { ACC_CASUAL, ACC_DESIGNER, ACC_LUX, ACC_SELECT, ACC_SPORTS, ACC_TRAD } from '../data/appraisal/brands/accessories';
import { colorsForProduct } from '../data/appraisal/visual';
import { COLOR_IDS, type AnalysisResult, type ColorId, type GarmentCategory, type Grade, type TagFacts } from '../types';

// ---------------------------------------------------------------- 文字の正規化

const KANA_OFFSET = 0x60;
/** 表記ゆれを吸収して比べるための形にする（全角半角・大文字小文字・ひらがな/カタカナ・記号・アクセント） */
export function norm(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + KANA_OFFSET))
    .replace(/[\s・･.\-‐－_'’‘`"“”&＆,，。、/／()（）!！:：;+＋#＃*~〜!?？@]/g, '')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae');
}

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);

// ---------------------------------------------------------------- ブランド

export interface Brand {
  id: string;
  name: string;
  aliases: string[];
  tier: TierId;
  p: number;
  r: number;
  risk: 'H' | 'M' | '';
  origin: string;
  outer: boolean;
  /** 区分の共通説明の代わりに出す、このブランドの説明（ジュエリー・メガネ・着物など服以外のもの） */
  note?: string;
  /** 以下はデータベース（公開データ）から来たブランドだけが持つ */
  curated?: boolean;
  nameJa?: string | null;
  tierSrc?: 'curated' | 'parent' | 'keyword' | 'default' | 'user';
  qid?: string | null;
  founded?: number | null;
  parent?: string | null;
  website?: string | null;
  wikiEn?: string | null;
  wikiJa?: string | null;
  desc?: string | null;
  /** ロゴ（Wikimedia Commons のファイル名） */
  logo?: string | null;
  links?: number;
  sources?: string[];
  /** データベースの行番号（商品の取得に使う） */
  dbId?: number;
}

const SOURCES: [TierId, string[]][] = [
  ['luxury', LUXURY], ['designer', DESIGNER], ['street', STREET], ['outdoor', OUTDOOR], ['sports', SPORTS], ['golf', GOLF],
  ['trad', TRAD], ['denim', DENIM], ['work', WORK], ['select', SELECT], ['dept', DEPT], ['casual', CASUAL], ['suit', SUIT],
  ['fast', FAST], ['kids', KIDS], ['trad', FOOTWEAR], ['select', BAGS], ['trad', GENRES],
  ['luxury', ACC_LUX], ['select', ACC_SELECT], ['designer', ACC_DESIGNER], ['trad', ACC_TRAD], ['sports', ACC_SPORTS], ['casual', ACC_CASUAL],
];

function parseRow(tier: TierId, row: string): Brand {
  const [name, aliasStr = '', pStr = '', rStr = '', risk = '', origin = '', flags = '', note = ''] = row.split('|');
  const t = TIERS[tier];
  const p = Number(pStr) || t.p;
  // キッズの低価格帯は「量販」として扱う
  const realTier: TierId = tier === 'kids' && p < 2000 ? 'kidsfast' : tier;
  return {
    id: norm(name),
    name,
    aliases: aliasStr ? aliasStr.split('/').filter(Boolean) : [],
    tier: realTier,
    p,
    r: Number(rStr) || TIERS[realTier].r,
    risk: risk === 'H' || risk === 'M' ? risk : '',
    origin,
    outer: flags.includes('o'),
    ...(note ? { note } : {}),
  };
}

export const BRANDS: Brand[] = [];
const EXACT = new Map<string, Brand>();
const KEYS: [string, Brand][] = [];

for (const [tier, rows] of SOURCES) {
  for (const row of rows) {
    const b = parseRow(tier, row);
    if (EXACT.has(b.id)) continue; // 同じ名前の重複は先に書いたほうを使う
    BRANDS.push(b);
    for (const k of new Set([b.name, ...b.aliases].map(norm))) {
      if (!k || EXACT.has(k)) continue;
      EXACT.set(k, b);
      KEYS.push([k, b]);
    }
  }
}
KEYS.sort((a, b) => b[0].length - a[0].length);

export const BRAND_COUNT = BRANDS.length;
const BY_NAME = new Map(BRANDS.map((b) => [b.name, b]));
export const brandByName = (name: string) => BY_NAME.get(name) ?? null;

/** 表記ゆれをそろえて完全に一致するブランドだけを返す */
export const findBrandExact = (text: string | null | undefined) => (text ? EXACT.get(norm(text)) ?? null : null);

/**
 * データベースから見つけたブランドを、このアプリの中でも引けるようにする（査定は同期で動くため）。
 * texts には、AIが読んだ表記など、このブランドに結びつけたい文字列を渡す。
 */
export function registerBrand(b: Brand, texts: (string | null | undefined)[] = []) {
  let added = false;
  for (const k of new Set([b.name, b.nameJa, ...b.aliases, ...texts].filter((x): x is string => !!x).map(norm))) {
    if (!k || EXACT.has(k)) continue;
    EXACT.set(k, b);
    KEYS.push([k, b]);
    added = true;
  }
  if (added) KEYS.sort((a, c) => c[0].length - a[0].length);
}

/** AIが読み取ったブランド名（表記ゆれあり）からデータのブランドを探す */
export function findBrand(text: string | null | undefined): Brand | null {
  if (!text) return null;
  const n = norm(text);
  if (!n) return null;
  const exact = EXACT.get(n);
  if (exact) return exact;
  for (const [k, b] of KEYS) {
    if (k.length >= (isAscii(k) ? 4 : 3) && n.includes(k)) return b;
  }
  return null;
}

// ---------------------------------------------------------------- 表記違い（読み間違い・偽物によくある表記）

/** 編集距離（隣どうしの入れ替わりも1つと数える。短い文字列どうしなので素直に計算） */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

let SPELL_KEYS: [string, Brand][] | null = null;
/** 確認済みブランドの英字の表記（4文字以上） */
function spellKeys(): [string, Brand][] {
  if (SPELL_KEYS) return SPELL_KEYS;
  SPELL_KEYS = [];
  for (const b of BRANDS) {
    if (b.id.startsWith('db:') || b.id.startsWith('user:')) continue;
    for (const k of new Set([b.name, ...b.aliases].map(norm))) if (k.length >= 4 && /^[a-z0-9]+$/.test(k)) SPELL_KEYS.push([k, b]);
  }
  return SPELL_KEYS;
}

const MARKED = new Map<string, string>();
const GENUINE = new Set<string>();
/** データベースで実在のブランド名と完全に一致した表記（別のブランドとして存在するので、表記違いとは言わない） */
export function markGenuine(text: string) {
  GENUINE.add(norm(text));
}
/** データベースのあいまい照合で、表記の違うブランドに当てたことを記録する（brandDb.ts から呼ぶ） */
export function markSpelling(text: string, official: string) {
  MARKED.set(norm(text), official);
}

const phraseIn = (lower: string, phrase: string) => {
  const p = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s._-]*');
  return new RegExp(`(^|[^a-z0-9])${p}([^a-z0-9]|$)`).test(lower);
};

/**
 * タグやロゴの表記が、確認済みブランドの正式な表記と少しだけ違うか（Nikee・Gucchi・Louis Vuiton など）。
 * 読み間違いのことも、偽物・パロディ品のこともある。違えば正式なブランド名を返す。
 */
export function spellingNote(text: string | null | undefined, matched: Brand | null = null): { read: string; official: string } | null {
  if (!text) return null;
  const n = norm(text);
  if (!n) return null;
  const marked = MARKED.get(n);
  if (marked) return { read: text, official: marked };
  if (GENUINE.has(n)) return null;
  const exact = EXACT.get(n);
  if (exact && !exact.id.startsWith('db:')) return null;
  const maxFor = (k: string) => (k.length <= 8 ? 1 : 2);
  const nearest = (c: string, minLen: number) => {
    let best: { d: number; k: string; b: Brand } | null = null;
    if (c.length < minLen || !/^[a-z0-9]+$/.test(c)) return null;
    for (const [k, b] of spellKeys()) {
      if (k.length < minLen || k[0] !== c[0]) continue; // 読み違い・偽物の表記でも、最初の文字は同じことが多い
      const max = maxFor(k);
      const d = editDistance(c, k, max);
      if (d === 0 || d > max) continue;
      if (!best || d < best.d || (d === best.d && k.length > best.k.length)) best = { d, k, b };
    }
    return best;
  };
  // 1) 表記全体が、確認済みブランドの表記（ライン名を含む）に近いか（例：Theory luex → Theory luxe）
  const whole = nearest(n, 4);
  if (whole && (!matched || matched.id.startsWith('db:') || whole.b === matched || norm(matched.name).length < whole.k.length)) return { read: text, official: whole.b.name };
  const lower = text.normalize('NFKC').toLowerCase();
  // 2) 正式な表記・別名が単語としてそのまま入っていれば違いではない（例：NIKE ACG）
  if (matched && !matched.id.startsWith('db:') && [matched.name, ...matched.aliases].some((k) => phraseIn(lower, k))) return null;
  // 3) 短い表記（3語まで）なら、1語ずつ・2語つなぎで近いブランドを探す（例：Nikee Air → NIKE）
  const toks = lower.split(/[^a-z0-9]+/).filter(Boolean);
  if (toks.length > 3) return null;
  const cands = [...toks, ...toks.slice(1).map((t, i) => toks[i] + t)];
  if (cands.some((c) => EXACT.has(c) && !EXACT.get(c)!.id.startsWith('db:'))) return null;
  for (const c of cands) {
    if (COMMON_WORDS.has(c)) continue;
    const hit = nearest(c, 5);
    if (hit) return { read: text, official: hit.b.name };
  }
  return null;
}

/** 会社名・服の説明によく出る言葉（ブランド名の読み違いとは見なさない） */
const COMMON_WORDS = new Set([
  'company', 'limited', 'sports', 'sport', 'shoes', 'house', 'international', 'group', 'holdings', 'corporation', 'clothing', 'apparel', 'fashion',
  'jeans', 'denim', 'store', 'stores', 'shop', 'shops', 'mountain', 'outdoor', 'outdoors', 'wear', 'works', 'brand', 'brands', 'collection', 'studio',
  'design', 'designs', 'original', 'originals', 'vintage', 'made', 'japan', 'america', 'american', 'london', 'paris', 'italy', 'cotton', 'label', 'black',
  'white', 'blue', 'green', 'red', 'kids', 'women', 'woman', 'men', 'mens', 'boys', 'girls', 'baby', 'golf', 'tennis', 'football', 'running', 'jacket',
]);

// ---------------------------------------------------------------- ブランドが読めないとき、モデル・プリントの言葉から推定

const GENERIC_MODEL_KEYS = new Set(
  [
    'デニム', 'ジーンズ', 'シャツ', 'パンツ', 'ジャケット', 'コート', 'ニット', 'セーター', 'スウェット', 'パーカー', 'フーディー',
    'ベスト', 'カーディガン', 'tシャツ', 'ティーシャツ', 'ロンt', 'カットソー', 'ポロシャツ', 'チノ', 'チノパン', 'スラックス',
    'ショートパンツ', 'ハーフパンツ', 'ショーツ', 'スカート', 'ワンピース', 'セットアップ', 'スーツ', 'ブレザー',
    'デニムジャケット', 'レザージャケット', 'ダウン', 'ダウンジャケット', 'フリース', 'ナイロンジャケット', 'ミリタリージャケット',
    'テーラードジャケット', 'トレンチコート', 'ウールコート', 'チェックシャツ', 'ネルシャツ', 'オックスフォードシャツ',
    'スニーカー', 'ブーツ', 'ローファー', 'サンダル', 'バッグ', 'トート', 'トートバッグ', 'ショルダーバッグ', 'リュック', 'バックパック',
    'キャップ', 'ハット', 'ニット帽', 'ビーニー', 'ベルト', 'マフラー', 'ストール', 'レザー', 'コットン', 'ウール', 'シルク', 'リネン',
    'ノーカラー', 'ショート丈', 'オーバーサイズ', 'ヴィンテージ',
  ].map(norm),
);

let UNIQUE_KEYS: [string, Brand][] | null = null;
/** ひとつのブランドにしか出てこない、十分に長い商品名の表記（一般的な服の種類・素材名は除く） */
function uniqueModelKeys(): [string, Brand][] {
  if (UNIQUE_KEYS) return UNIQUE_KEYS;
  const owner = new Map<string, Brand | null>();
  for (const b of BRANDS) {
    for (const m of modelsOf(b)) {
      for (const k of m.keys) {
        if (GENERIC_MODEL_KEYS.has(k)) continue;
        if (!(/^[a-z0-9]+$/.test(k) ? k.length >= 6 : k.length >= 3)) continue;
        const cur = owner.get(k);
        // 同じ言葉が別のブランドにもあれば使わない。ただしジャンル（バンドT・アニメT など）どうしなら最初のジャンルを使う
        const genre = (x: Brand) => /^(VINTAGE|U\.S\. MILITARY|EURO MILITARY|SOUVENIR|KIMONO)/.test(x.name);
        owner.set(k, cur === undefined || cur === b ? b : cur && genre(cur) && genre(b) ? cur : null);
      }
    }
  }
  UNIQUE_KEYS = [...owner].filter((x): x is [string, Brand] => !!x[1]).sort((a, b) => b[0].length - a[0].length);
  return UNIQUE_KEYS;
}

/** モデル名・プリント・見えるマークの言葉から、ブランドやジャンル（バンドT・着物など）を推定する */
export function inferBrandFromText(text: string | null | undefined): Brand | null {
  if (!text) return null;
  const n = norm(text);
  for (const [k, b] of uniqueModelKeys()) if (n.includes(k)) return b;
  return null;
}

let UNIQUE_CODES: Map<string, Brand | null> | null = null;
/** 品番（タグの番号。例：ND92335・501XX・874）だけから、ブランドが1つに決まるときはそのブランド */
export function brandFromCode(...texts: (string | null | undefined)[]): Brand | null {
  if (!UNIQUE_CODES) {
    UNIQUE_CODES = new Map();
    for (const b of BRANDS)
      for (const m of modelsOf(b))
        for (const c of (m.code ?? '').split('/')) {
          const k = norm(c);
          if (k.length < 3 || !/[0-9]/.test(k)) continue;
          const cur = UNIQUE_CODES.get(k);
          // 同じ番号が別のブランドにもある（Lee 101 と RED WING 101 など）ときは決めない
          UNIQUE_CODES.set(k, cur === undefined || cur === b ? b : null);
        }
  }
  for (const t of texts)
    for (const tok of (t ?? '').split(/[\s,、/／・]+/)) {
      const b = UNIQUE_CODES.get(norm(tok));
      if (b) return b;
    }
  return null;
}

/** ブランド辞典の検索 */
export function searchBrands(q: string, tier: TierId | null = null, limit = 50): Brand[] {
  const n = norm(q);
  const pool = tier ? BRANDS.filter((b) => b.tier === tier) : BRANDS;
  if (!n) return pool.slice(0, limit);
  const scored: [number, Brand][] = [];
  for (const b of pool) {
    const keys = [b.name, ...b.aliases].map(norm);
    let score = -1;
    for (const k of keys) {
      if (k === n) score = Math.max(score, 3);
      else if (k.startsWith(n)) score = Math.max(score, 2);
      else if (k.includes(n)) score = Math.max(score, 1);
    }
    if (score >= 0) scored.push([score, b]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length).slice(0, limit).map((x) => x[1]);
}

export const tierCount = (t: TierId) => BRANDS.filter((b) => b.tier === t).length;

// ---------------------------------------------------------------- 人気モデル・価値の要素

export interface ModelInfo {
  label: string;
  keys: string[];
  mult: number;
  note: string;
  /** 以下は商品・アーカイブの知識（products/*.ts）にあるもの */
  aliases?: string[];
  code?: string | null;
  category?: string | null;
  years?: string | null;
  /** カラーリング（面積の大きい順のおおまかな色） */
  colors?: ColorId[];
  /** 写真（Wikimedia Commons のファイル名。Wikidata の商品だけ） */
  image?: string | null;
}

/** "白,黒" → ['白','黒']（知らない色の名前は捨てる） */
export function parseColors(text: string | null | undefined): ColorId[] {
  if (!text) return [];
  return [...new Set(text.split(/[,、・×/]/).map((x) => x.trim()).filter((x): x is ColorId => (COLOR_IDS as readonly string[]).includes(x)))];
}

const MODELS_BY_BRAND = new Map<string, ModelInfo[]>();
function addModel(brandName: string, m: ModelInfo) {
  const b = BY_NAME.get(brandName) ?? findBrand(brandName);
  if (!b) return;
  const list = MODELS_BY_BRAND.get(b.id) ?? [];
  // 同じ名前があれば、情報の多いほう（商品知識）にまとめる
  const same = list.find((x) => x.keys.some((k) => m.keys.includes(k)));
  if (same) {
    if (m.years && !same.years) Object.assign(same, { ...m, keys: [...new Set([...same.keys, ...m.keys])], colors: same.colors ?? m.colors });
    else same.keys = [...new Set([...same.keys, ...m.keys])];
    if (!same.colors?.length && m.colors?.length) same.colors = m.colors;
  } else list.push(m);
  MODELS_BY_BRAND.set(b.id, list);
}
// 商品・アーカイブの知識（品番・種類・年代・説明つき）
for (const row of [...PRODUCTS_A, ...PRODUCTS_B, ...PRODUCTS_C]) {
  const [brandName, names, code = '', category = '', years = '', mult = '1', desc = '', colorText = ''] = row.split('|');
  const nameList = names.split('/');
  const codes = code && code !== '-' ? code.split('/') : [];
  const colors = parseColors(colorsForProduct(brandName, nameList[0], colorText));
  addModel(brandName, {
    label: nameList[0],
    aliases: nameList.slice(1),
    keys: [...nameList, ...codes].map(norm).filter((k) => k.length >= 2),
    mult: Number(mult) || 1,
    note: desc,
    code: codes.join(' / ') || null,
    category: category || null,
    years: years || null,
    ...(colors.length ? { colors } : {}),
  });
}
// 人気モデルの倍率（models.ts）
for (const row of MODELS) {
  const [brandName, names, mult, note = ''] = row.split('|');
  const nameList = names.split('/');
  const colors = parseColors(colorsForProduct(brandName, nameList[0]));
  addModel(brandName, { label: nameList[0], aliases: nameList.slice(1), keys: nameList.map(norm).filter(Boolean), mult: Number(mult) || 1, note, ...(colors.length ? { colors } : {}) });
}

export const modelsOf = (b: Brand | null) => (b ? MODELS_BY_BRAND.get(b.id) ?? [] : []);
export const PRODUCT_COUNT = [...MODELS_BY_BRAND.values()].reduce((s, l) => s + l.length, 0);

/** 英数字の単語を1〜3語つなげたもの（"KD 4" → kd4、"XT-6" → xt6 を作るため） */
function tokenGrams(lower: string): Set<string> {
  const toks = lower.split(/[^a-z0-9]+/).filter(Boolean);
  const set = new Set<string>();
  for (let i = 0; i < toks.length; i++) {
    let s = '';
    for (let j = i; j < Math.min(toks.length, i + 3); j++) set.add((s += toks[j]));
  }
  return set;
}

/**
 * 商品名が文章に出てくるか。短い名前は他の言葉の一部に当たりやすいので、
 * 数字だけ（990 など）は前後が数字でないとき、短い英数字（og・lv・nas など）は単語として出たとき、
 * 2文字のカタカナ（アイ・カバなど）は前後がカタカナでないときだけ当たりにする。
 */
function keyHit(k: string, n: string, lower: string, grams: Set<string>): boolean {
  if (k.length < 2) return false;
  if (/^\d+$/.test(k)) return k.length >= 3 && new RegExp(`(^|\\D)${k}(\\D|$)`).test(lower);
  if (/^[a-z0-9]+$/.test(k) && k.length <= 4) return grams.has(k);
  if (/^[ァ-ヿ]{2}$/.test(k)) return new RegExp(`(^|[^ァ-ヿ])${k}([^ァ-ヿ]|$)`).test(n);
  return containsBounded(n, k);
}

/**
 * k が s の中に出てくるか。数字で終わる（始まる）名前は、続く（前の）文字が数字なら別物とみなす
 * （"airjordan1" は "airjordan11" に当たらない）。
 */
export function containsBounded(s: string, k: string): boolean {
  const endDigit = /\d$/.test(k);
  const startDigit = /^\d/.test(k);
  for (let i = s.indexOf(k); i >= 0; i = s.indexOf(k, i + 1)) {
    if (endDigit && /\d/.test(s[i + k.length] ?? '')) continue;
    if (startDigit && /\d/.test(s[i - 1] ?? '')) continue;
    return true;
  }
  return false;
}

/** 文章にこの言葉が出てくるか（商品名と同じく、短い言葉は単語として出たときだけ） */
export function textHas(text: string, key: string): boolean {
  const k = norm(key);
  if (!k || !text) return false;
  const lower = text.normalize('NFKC').toLowerCase();
  return keyHit(k, norm(text), lower, tokenGrams(lower));
}

function findModel(b: Brand | null, text: string): ModelInfo | null {
  if (!b || !text) return null;
  const n = norm(text);
  const lower = text.normalize('NFKC').toLowerCase();
  const grams = tokenGrams(lower);
  const hits = modelsOf(b)
    .map((m) => ({ m, len: Math.max(0, ...m.keys.filter((k) => keyHit(k, n, lower, grams)).map((k) => k.length)) }))
    .filter((h) => h.len > 0);
  // もっと詳しい商品も当たっていたら、おおまかなほうは外す（"KD 4" と "KD 4 Nerf" なら後者、"Air Jordan 1" と "Air Jordan 1 Mocha" なら後者）
  const moreSpecific = (o: ModelInfo, m: ModelInfo) => o !== m && o.keys.some((ko) => m.keys.some((km) => ko.length > km.length && containsBounded(ko, km)));
  const left = hits.filter((h) => !hits.some((o) => moreSpecific(o.m, h.m)));
  // 残りは倍率の差が大きいほう、同じなら長い名前で当たったほう
  let best: (typeof left)[number] | null = null;
  for (const h of left) {
    const d = Math.abs(h.m.mult - 1);
    const bd = best ? Math.abs(best.m.mult - 1) : -1;
    if (!best || d > bd || (d === bd && h.len > best.len)) best = h;
  }
  return best?.m ?? null;
}

const HINTS = VALUE_HINTS.map((h) => ({ ...h, nkeys: h.keys.map(norm).filter(Boolean) }));
function findHint(text: string) {
  const n = norm(text);
  if (!n) return null;
  let best: (typeof HINTS)[number] | null = null;
  for (const h of HINTS) if (h.nkeys.some((k) => n.includes(k)) && (!best || h.mult > best.mult)) best = h;
  return best;
}

// ---------------------------------------------------------------- 状態

const ORDER: Grade[] = ['A', 'B', 'C', 'D'];
const better = (g: Grade): Grade => (g === 'D' ? 'C' : g === 'C' ? 'B' : g);
const worse = (g: Grade): Grade => (g === 'B' ? 'C' : g === 'C' ? 'D' : g);
const worst = (a: Grade, b: Grade): Grade => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

export interface ConditionHit {
  text: string;
  defect: Defect | null;
  grade: Grade;
}
export interface ConditionResult {
  grade: Grade;
  hits: ConditionHit[];
  storeNg: boolean;
  authImpact: boolean;
}

export const defectsIn = (text: string) => DEFECTS.filter((d) => d.keys.some((k) => text.includes(k)));

/** 傷みの文章を辞書と照らし合わせて状態（A〜D）を決める */
export function assessCondition(damages: string[], aiGrade: Grade): ConditionResult {
  const hits: ConditionHit[] = [];
  let grade: Grade = 'B';
  // 「タグ付き新品」などは傷みではないので除く
  const real = damages.filter((d) => !UNUSED.test(d));
  const unused = real.length < damages.length;
  for (const text of real) {
    const ds = defectsIn(text);
    const adjust = (g: Grade) => (MILDER.test(text) ? better(g) : WORSE.test(text) ? worse(g) : g);
    if (ds.length === 0) {
      const g = adjust('C');
      hits.push({ text, defect: null, grade: g });
      grade = worst(grade, g);
      continue;
    }
    // 1つの文章が複数に当たるときは最も重いもの
    const top = ds.reduce((a, b) => (ORDER.indexOf(b.grade) > ORDER.indexOf(a.grade) ? b : a));
    const g = adjust(top.grade);
    hits.push({ text, defect: top, grade: g });
    grade = worst(grade, g);
  }
  if (real.length === 0 && (aiGrade === 'A' || unused)) grade = 'A';
  return {
    grade,
    hits,
    storeNg: hits.some((h) => h.defect?.storeNg),
    authImpact: hits.some((h) => h.defect?.authImpact),
  };
}

// ---------------------------------------------------------------- 年代の手がかり

export interface EraHit {
  clue: EraClue;
  source: 'general' | 'brand' | 'product';
}
export interface EraResult {
  hits: EraHit[];
  from: number | null;
  to: number | null;
  summary: string | null;
  conflict: boolean;
}

const decade = (y: number) => `${Math.floor(y / 10) * 10}年代`;

/** 「1950s〜現在」「1942〜1946」「〜1971」「1970s前半」などを年の範囲にする */
export function parseYears(s: string | null | undefined): { from?: number; to?: number } {
  if (!s) return {};
  const first = s.split(',')[0];
  const [a, b] = first.includes('〜') ? first.split('〜') : [first, first];
  const year = (x: string, end: boolean) => {
    const m = /(\d{4})\s*s?/.exec(x);
    if (!m) return undefined;
    const y = Number(m[1]);
    if (/s/.test(x.slice(m.index, m.index + 6))) {
      if (/前半/.test(x)) return end ? y + 5 : y;
      if (/後半/.test(x)) return end ? y + 9 : y + 5;
      return end ? y + 9 : y;
    }
    return y;
  };
  return { from: year(a, false), to: /現在/.test(b ?? '') ? undefined : year(b ?? a, true) };
}

export function eraRangeText(from?: number | null, to?: number | null): string {
  if (from && to) return Math.floor(from / 10) === Math.floor(to / 10) ? `${decade(from)}` : `${decade(from)}〜${decade(to)}`;
  if (from) return `${from}年ごろ以降`;
  if (to) return `${decade(to)}ごろまで`;
  return '';
}

/** タグの文字・洗濯表示・縫い方・モデルから、作られた年代の手がかりを集める（断定はしない） */
export function estimateEra(result: AnalysisResult, brand: Brand | null, model: ModelInfo | null): EraResult {
  const t = result.tags;
  const text = [...(t?.text ?? []), t?.madeIn ?? '', ...(t?.codes ?? []), result.item.model ?? '', result.item.brand ?? ''].join(' \n ');
  const test = (c: EraClue) =>
    (!!c.re && c.re.test(text)) || (!!c.care && !!t?.care && c.care.includes(t.care)) || (!!c.stitch && t?.stitch === c.stitch);
  const hits: EraHit[] = [];
  const brandClues = brand ? BRAND_ERA_CLUES[brand.name] ?? [] : [];
  for (const c of brandClues) if (test(c)) hits.push({ clue: c, source: 'brand' });
  for (const c of GENERAL_ERA_CLUES) {
    // ブランド別に同じ内容（アメリカ製など）があれば一般のほうは出さない
    if (c.id === 'made-usa' && hits.some((h) => /usa/.test(h.clue.id))) continue;
    if (test(c)) hits.push({ clue: c, source: 'general' });
  }
  if (model?.years) {
    const y = parseYears(model.years);
    if (y.to) hits.push({ clue: { id: 'product', label: `${model.label}（${model.years}）`, from: y.from, to: y.to, note: 'このモデル・タグが作られていた時期' }, source: 'product' });
  }
  let from: number | null = null;
  let to: number | null = null;
  for (const h of hits) {
    if (h.clue.from) from = Math.max(from ?? 0, h.clue.from);
    if (h.clue.to) to = Math.min(to ?? 9999, h.clue.to);
  }
  const conflict = from !== null && to !== null && from > to;
  const summary = !conflict && (from || to) ? eraRangeText(from, to) : null;
  return { hits, from, to, summary, conflict };
}

// ---------------------------------------------------------------- 修理・下取り・リメイク

const SERVICES_BY_KEY = new Map(Object.entries(BRAND_SERVICES).map(([k, v]) => [norm(k), v]));
export interface ServiceInfo {
  brand: BrandService | null;
  general: string[];
  remake: string | null;
}
export function servicesFor(b: Brand | null, category: GarmentCategory, material: string | null): ServiceInfo {
  return {
    brand: b ? SERVICES_BY_KEY.get(norm(b.name)) ?? null : null,
    general: generalRepair(b?.tier ?? null, category, material),
    remake: remakeFit(b?.tier ?? null, category, material),
  };
}

// ---------------------------------------------------------------- 真贋の確認

export type CheckState = 'ok' | 'warn' | 'unknown';
export interface AuthCheck {
  label: string;
  state: CheckState;
  detail: string;
  /** 検索して照合するための語 */
  search?: string;
}

export interface AuthResult {
  risk: 'H' | 'M' | '';
  info: AuthInfo | null;
  checks: AuthCheck[];
  general: typeof GENERAL_POINTS;
}

const includesNorm = (hay: string, needles: string[]) => needles.some((x) => norm(hay).includes(norm(x)));

function authCheck(b: Brand | null, tags: TagFacts | undefined, tagsCut: boolean): AuthResult {
  const info = b ? AUTH[b.name] ?? null : null;
  const checks: AuthCheck[] = [];
  const t = tags;
  if (tagsCut) checks.push({ label: 'タグ', state: 'warn', detail: 'タグが無い・切られている。真贋の確認ができず、ブランド物は売れにくい' });
  if (!t || t.jpLabel === null) {
    checks.push({ label: '日本語の品質表示', state: 'unknown', detail: 'タグの写真が無いか読めませんでした。タグを撮ると確認できます' });
  } else if (t.jpLabel) {
    checks.push({ label: '日本語の品質表示', state: 'ok', detail: '組成・洗濯表示・表示者の書かれたタグが写っています' });
  } else {
    checks.push({ label: '日本語の品質表示', state: 'warn', detail: '日本語の品質表示が見つかりません。海外で買ったもの（並行輸入品）でなければ要注意' });
  }
  if (t?.holder) {
    if (info?.jpHolder) {
      const ok = includesNorm(t.holder, info.jpHolder);
      checks.push({
        label: '表示者',
        state: ok ? 'ok' : 'warn',
        detail: ok
          ? `「${t.holder}」は日本の正規品の表示者と一致します`
          : `「${t.holder}」は、日本の正規品で一般的な表示者（${info.jpHolder[0]}）と違います。並行輸入品の可能性もあるため、購入場所を確認`,
      });
    } else {
      checks.push({ label: '表示者', state: 'unknown', detail: `「${t.holder}」と書かれています。ブランドの日本の取扱い会社か調べてみましょう`, search: `${t.holder} ${b?.name ?? ''}`.trim() });
    }
  }
  if (t?.madeIn) {
    if (info?.madeIn) {
      const ok = includesNorm(t.madeIn, info.madeIn);
      checks.push({
        label: '製造国',
        state: ok ? 'ok' : 'warn',
        detail: ok ? `「${t.madeIn}」は一般に知られる製造国と合っています` : `「${t.madeIn}」は一般に知られる製造国（${info.madeIn[0]}など）と違います。生産国は変わることもあるため、品番と合わせて確認`,
      });
    } else {
      checks.push({ label: '製造国', state: 'unknown', detail: `「${t.madeIn}」と書かれています` });
    }
  }
  if (t && t.codes.length) {
    checks.push({ label: '品番・コード', state: 'unknown', detail: `「${t.codes.join('」「')}」が読み取れました。検索して同じ色・形の製品があるか確かめましょう`, search: `${b?.name ?? ''} ${t.codes[0]}`.trim() });
  } else if (b && (b.risk === 'H' || b.risk === 'M')) {
    checks.push({ label: '品番・コード', state: 'unknown', detail: '品番やコードが読み取れませんでした。タグ（首・脇の内側）をはっきり撮ると照合できます' });
  }
  return { risk: b?.risk ?? '', info, checks, general: GENERAL_POINTS };
}

// ---------------------------------------------------------------- 査定

const round100 = (n: number) => Math.round(n / 100) * 100;
const round10 = (n: number) => Math.round(n / 10) * 10;

export interface Appraisal {
  brand: Brand | null;
  tier: Tier | null;
  category: GarmentCategory;
  grade: Grade;
  marketGrade: string;
  /** 定価の目安（この種類の服で） */
  newPrice: number;
  resale: number;
  gradeMult: number;
  season: { mult: number; note: string | null };
  model: ModelInfo | null;
  hint: { label: string; mult: number; note: string; base?: number } | null;
  center: number;
  min: number;
  max: number;
  /** フリマの最低価格付近 */
  floor: boolean;
  store: { min: number; max: number; text: string; ng: boolean };
  condition: ConditionResult;
  auth: AuthResult;
  era: EraResult;
  services: ServiceInfo;
  /** タグの表記が正式な表記と少し違う（読み間違い・偽物によくある表記） */
  spelling: { read: string; official: string } | null;
  /** ブランドをどこから決めたか（tag=タグ・ロゴの表記 / model=モデル名・プリントから推定） */
  brandFrom: 'tag' | 'model' | null;
  /** 読み取った元のブランド表記（未記入・読み取りなしと未登録の区別用） */
  rawBrand: string | null;
}

export function categoryMult(b: Brand | null, category: GarmentCategory): number {
  const tier = b ? TIERS[b.tier] : null;
  if (b?.outer && (category === 'ジャケット' || category === 'コート')) return category === 'ジャケット' ? 5.5 : 7;
  return tier?.cat?.[category] ?? CATEGORY_MULT[category];
}

/** 定価の目安・再販率・状態・季節・モデルから相場を計算する */
export function estimate(
  b: Brand | null,
  category: GarmentCategory,
  grade: Grade,
  opts: { month?: number; model?: ModelInfo | null; hintMult?: number; hintBase?: number } = {},
) {
  const p = b?.p ?? UNKNOWN_BRAND.p;
  const r = b?.r ?? UNKNOWN_BRAND.r;
  const newPrice = round100(p * categoryMult(b, category));
  const season = seasonMult(category, opts.month ?? new Date().getMonth() + 1);
  let center = newPrice * r * GRADE_MULT[grade] * season.mult * (opts.model?.mult ?? 1) * (opts.hintMult ?? 1);
  // 年代・ジャンルで価値が決まる服（古いバンドTなど）は、ブランドに関係なくつく相場を下限にする
  if (opts.hintBase) center = Math.max(center, opts.hintBase * CATEGORY_MULT[category] * GRADE_MULT[grade] * season.mult);
  const min = Math.max(MIN_LISTING_PRICE, round100(center * 0.7));
  const max = Math.max(min + 200, round100(center * 1.35));
  return { newPrice, r, season, center: Math.round(center), min, max, floor: center < MIN_LISTING_PRICE * 1.2 };
}

export function storeEstimate(b: Brand | null, center: number, ng: boolean) {
  const rate = b ? TIERS[b.tier].store : UNKNOWN_BRAND.store;
  const c = center * rate;
  const min = round10(c * 0.6);
  const max = round10(c * 1.2);
  if (ng) return { min: 0, max: 0, ng: true, text: '傷みの内容から、店頭では断られる可能性が高い' };
  if (max < 100) return { min: 0, max: 100, ng: false, text: '0〜100円程度（値がつかないことも多い）' };
  return { min, max, ng: false, text: `${min.toLocaleString()}〜${max.toLocaleString()}円前後` };
}

export function appraise(result: AnalysisResult, now = new Date()): Appraisal {
  let brand = findBrand(result.item.brand);
  let brandFrom: Appraisal['brandFrom'] = brand ? 'tag' : null;
  // 表記が正式なものと少し違うときは、正式なブランドの知識（確認ポイントなど）を使い、画面で表記違いを知らせる
  const spelling = spellingNote(result.item.brand, brand);
  if (spelling && (!brand || brand.id.startsWith('db:'))) {
    brand = BY_NAME.get(spelling.official) ?? findBrand(spelling.official);
    brandFrom = brand ? 'tag' : null;
  }
  // ブランドが読めなければ、モデル名・プリント・見えるマークの言葉から推定する
  if (!brand) {
    brand = inferBrandFromText([result.item.model, ...(result.item.marks ?? [])].filter(Boolean).join(' ')) ?? brandFromCode(result.item.model, ...(result.tags?.codes ?? []));
    if (brand) brandFrom = 'model';
  }
  const condition = assessCondition(result.condition.damages, result.condition.grade);
  const grade = condition.grade;
  const text = [result.item.model, result.item.brand].filter(Boolean).join(' ');
  const model = findModel(brand, text);
  const hintRaw = findHint(text);
  const hint = hintRaw && hintRaw.label !== 'タグ付き' ? { label: hintRaw.label, mult: hintRaw.mult, note: hintRaw.note, base: hintRaw.base } : null;
  const e = estimate(brand, result.item.category, grade, { month: now.getMonth() + 1, model, hintMult: hint?.mult, hintBase: hint?.base });
  return {
    brand,
    tier: brand ? TIERS[brand.tier] : null,
    category: result.item.category,
    grade,
    marketGrade: GRADE_MARKET[grade],
    newPrice: e.newPrice,
    resale: e.r,
    gradeMult: GRADE_MULT[grade],
    season: e.season,
    model,
    hint,
    center: e.center,
    min: e.min,
    max: e.max,
    floor: e.floor,
    store: storeEstimate(brand, e.center, condition.storeNg),
    condition,
    auth: authCheck(brand, result.tags, condition.authImpact),
    era: estimateEra(result, brand, model),
    services: servicesFor(brand, result.item.category, result.item.material),
    spelling,
    brandFrom,
    rawBrand: result.item.brand,
  };
}

/** 分析結果の「状態」と「相場」を、アプリの査定データで決め直す */
export function applyAppraisal(result: AnalysisResult): AnalysisResult {
  const a = appraise(result);
  const basis = a.brand
    ? `アプリのブランドデータ（${a.brand.name}・${a.tier?.label}）から計算`
    : result.item.brand
      ? `「${result.item.brand}」は未登録のため、ノーブランドの基準データから計算`
      : 'ブランド表記なしのため、ノーブランドの基準データから計算';
  return {
    ...result,
    condition: { ...result.condition, grade: a.grade },
    price: { min: a.min, max: a.max, basis },
  };
}
