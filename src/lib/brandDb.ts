// ブランドのデータベース（サーバーの /api/brands/*）を使う。
// サーバーやデータベースが無いときは、アプリに内蔵した確認済みブランドだけで動く。
import { useEffect, useState } from 'react';
import { BRAND_COUNT, brandByName, findBrand, findBrandExact, markGenuine, markSpelling, norm, parseColors, registerBrand, searchBrands, type Brand, type ModelInfo } from './appraise';
import { TIERS, type TierId } from '../data/appraisal/tiers';

interface DbBrand {
  id: number;
  name: string;
  nameJa: string | null;
  aliases: string[];
  tier: TierId;
  tierSrc: Brand['tierSrc'];
  p: number;
  r: number;
  risk: 'H' | 'M' | '';
  outer: boolean;
  origin: string;
  founded: number | null;
  parent: string | null;
  website: string | null;
  wikiEn: string | null;
  wikiJa: string | null;
  desc: string | null;
  qid: string | null;
  links: number;
  sources: string[];
  curated: boolean;
  logo?: string | null;
}

export interface DbStatus {
  available: boolean;
  total: number;
  curated: number;
  products?: number;
  productsWikidata?: number;
  sources: Record<string, number>;
  builtAt?: string;
  tiers: Partial<Record<TierId, number>>;
}

export const SOURCE_LABEL: Record<string, string> = {
  curated: 'アプリで確認済み',
  wikidata: 'Wikidata',
  wikipedia: 'Wikipedia',
  'osm-nsi': 'OpenStreetMap（ブランド辞書）',
  'osm-shop': 'OpenStreetMap（日本の店）',
  ebay: 'eBay',
  user: 'あなたが登録',
};

async function getJson<T>(url: string, ms = 3000): Promise<T | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** データベースの行を、査定に使えるブランドにする（確認済みのものはアプリ内のデータを優先） */
function toBrand(d: DbBrand): Brand {
  const local = d.curated ? brandByName(d.name) : null;
  const facts = {
    nameJa: d.nameJa, tierSrc: d.tierSrc, qid: d.qid, founded: d.founded, parent: d.parent, website: d.website,
    wikiEn: d.wikiEn, wikiJa: d.wikiJa, desc: d.desc, logo: d.logo ?? null, links: d.links, sources: d.sources, dbId: d.id,
  };
  if (local) return Object.assign(local, { ...facts, curated: true, origin: local.origin || d.origin });
  return { id: `db:${d.id}`, name: d.name, aliases: d.aliases, tier: d.tier, p: d.p, r: d.r, risk: d.risk, origin: d.origin, outer: d.outer, curated: false, ...facts };
}

let statusPromise: Promise<DbStatus | null> | null = null;
export function fetchDbStatus(): Promise<DbStatus | null> {
  statusPromise ??= getJson<DbStatus>('/api/brands/status').then((s) => (s?.available ? s : null));
  return statusPromise;
}

export function useDbStatus() {
  const [s, setS] = useState<DbStatus | null>(null);
  useEffect(() => {
    let alive = true;
    fetchDbStatus().then((x) => alive && setS(x));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

/** 表示用のブランド数（データベースがあればその件数） */
export const brandTotal = (s: DbStatus | null) => s?.total ?? BRAND_COUNT;

export async function searchDb(q: string, tier: TierId | null, limit = 40, offset = 0): Promise<{ total: number; items: Brand[] } | null> {
  const p = new URLSearchParams({ q, limit: String(limit), offset: String(offset) });
  if (tier) p.set('tier', tier);
  const r = await getJson<{ total: number; items: DbBrand[] }>(`/api/brands/search?${p}`);
  if (!r) return null;
  return { total: r.total, items: r.items.map(toBrand) };
}

/** 候補（入力欄の下に出す）：内蔵データ＋データベース */
export async function suggestBrands(q: string, limit = 20): Promise<Brand[]> {
  const local = searchBrands(q, null, limit);
  if (norm(q).length < 2) return local;
  const r = await searchDb(q, null, limit);
  if (!r) return local;
  const seen = new Set(local.map((b) => b.name));
  return [...local, ...r.items.filter((b) => !seen.has(b.name))].slice(0, limit);
}

const matchCache = new Map<string, Brand | null>();

/**
 * AIが読んだ（または利用者が入力した）ブランド表記を、データベースで照合して査定に使えるようにする。
 * 内蔵データで完全一致すればそれを使い、無ければデータベースに問い合わせる（失敗時は内蔵データのあいまい一致）。
 */
export async function ensureBrand(text: string | null | undefined): Promise<Brand | null> {
  if (!text?.trim()) return null;
  const exact = findBrandExact(text);
  if (exact) return exact;
  const n = norm(text);
  if (matchCache.has(n)) return matchCache.get(n) ?? findBrand(text);
  const r = await getJson<{ brand: DbBrand; how: string; score: number } | null>(`/api/brands/match?text=${encodeURIComponent(text.slice(0, 120))}`, 2500);
  if (r?.brand) {
    const b = toBrand(r.brand);
    registerBrand(b, [text]);
    // 確認済みブランドに、表記の違う読み取りであいまいに当たったときは「表記違い」として知らせる
    if (r.how === 'fuzzy' && r.brand.curated) markSpelling(text, b.name);
    // 実在する（ほかの資料にも載っている）ブランドと完全に一致したら、表記違いとは言わない。
    // 資料の少ないブランド（有名ブランドのそっくりな名前のことが多い）は対象外
    if (r.how === 'exact' && (r.brand.links ?? 0) >= 2) markGenuine(text);
    matchCache.set(n, b);
    return b;
  }
  matchCache.set(n, null);
  return findBrand(text);
}

const logoCache = new Map<string, Promise<string | null>>();
/** ブランドのロゴ（Wikimedia Commons のファイル名）。データベースが無ければ null */
export function brandLogo(b: Brand | null): Promise<string | null> {
  if (!b) return Promise.resolve(null);
  if (b.logo !== undefined) return Promise.resolve(b.logo ?? null);
  if (!logoCache.has(b.name)) {
    logoCache.set(
      b.name,
      getJson<{ brand: DbBrand } | null>(`/api/brands/match?text=${encodeURIComponent(b.name)}`, 2500).then((r) => r?.brand?.logo ?? null),
    );
  }
  return logoCache.get(b.name)!;
}

export function useBrandLogo(b: Brand | null) {
  const [logo, setLogo] = useState<string | null>(b?.logo ?? null);
  useEffect(() => {
    let alive = true;
    brandLogo(b).then((x) => alive && setLogo(x));
    return () => {
      alive = false;
    };
  }, [b]);
  return logo;
}

/** 入力中のブランド表記から、候補（内蔵＋データベース）と照合結果を返す（少し待ってから問い合わせる） */
export function useBrandLookup(text: string | null) {
  const [options, setOptions] = useState<Brand[]>(() => searchBrands(text ?? '', null, 20));
  const [brand, setBrand] = useState<Brand | null>(() => findBrand(text));
  useEffect(() => {
    let alive = true;
    setOptions(searchBrands(text ?? '', null, 20));
    setBrand(findBrandExact(text) ?? findBrand(text));
    const t = setTimeout(async () => {
      const [opts, b] = await Promise.all([suggestBrands(text ?? '', 20), ensureBrand(text)]);
      if (!alive) return;
      setOptions(opts);
      setBrand(b);
    }, 350);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [text]);
  return { options, brand };
}

// ---------------------------------------------------------------- あなたが登録したブランド（個人ブランド・データにないブランド）

const USER_KEY = 'recluse.userBrands.v1';
export interface UserBrandInput {
  name: string;
  aliases: string[];
  tier: TierId;
  /** Tシャツ1枚に相当する定価の目安（円）。空なら区分の標準 */
  p?: number | null;
  note?: string;
}

function readUser(): UserBrandInput[] {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || '[]') as UserBrandInput[];
  } catch {
    return [];
  }
}

function userToBrand(u: UserBrandInput): Brand {
  const t = TIERS[u.tier] ?? TIERS.other;
  return {
    id: `user:${norm(u.name)}`, name: u.name, aliases: u.aliases, tier: u.tier, p: u.p || t.p, r: t.r, risk: '', origin: '', outer: false,
    curated: false, tierSrc: 'user', desc: u.note || null, sources: ['user'],
  };
}

export const userBrands = (): Brand[] => readUser().map(userToBrand);

export function addUserBrand(u: UserBrandInput): Brand {
  const list = readUser().filter((x) => norm(x.name) !== norm(u.name));
  list.push(u);
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(list));
  } catch {
    /* 保存できなくても、この画面では使える */
  }
  const b = userToBrand(u);
  registerBrand(b, [u.name, ...u.aliases]);
  return b;
}

export function removeUserBrand(name: string) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(readUser().filter((x) => x.name !== name)));
  } catch {
    /* noop */
  }
}

// 起動時に登録済みのブランドを読み込む
for (const b of userBrands()) registerBrand(b, [b.name, ...b.aliases]);

/** データベースにある、このブランドの商品（Wikidata の商品を含む） */
export async function fetchProducts(dbId: number | undefined): Promise<(ModelInfo & { source: string; wiki?: string | null })[]> {
  if (!dbId) return [];
  const rows = await getJson<
    { name: string; aliases: string[]; code: string | null; category: string | null; years: string | null; mult: number; descr: string | null; wiki_ja: string | null; wiki_en: string | null; source: string; colors?: string | null; image?: string | null }[]
  >(`/api/brands/products?id=${dbId}`);
  return (rows ?? []).map((p) => ({
    label: p.name, aliases: p.aliases, keys: [norm(p.name)], mult: p.mult || 1, note: p.descr ?? '', code: p.code, category: p.category, years: p.years, source: p.source,
    colors: parseColors(p.colors), image: p.image ?? null,
    wiki: p.wiki_ja ? `https://ja.wikipedia.org/wiki/${encodeURIComponent(p.wiki_ja)}` : p.wiki_en ? `https://en.wikipedia.org/wiki/${encodeURIComponent(p.wiki_en)}` : null,
  }));
}
