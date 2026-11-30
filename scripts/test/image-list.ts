// 画像の判定テストに使う画像のリストを作る（Wikimedia Commons のファイル名と縮小画像の URL だけ。画像は取らない）。
//   brand … ブランドごとのカテゴリの写真（期待するブランド＝カテゴリのブランド）
//   fake  … 偽物（押収品など）のカテゴリの写真
//   hard  … ブランドが見えにくい服（着物・ミリタリー・アロハ・スカジャン・無地の服など）
// 使い方：esbuild で束ねて node で実行。開発サーバー（ブランドのデータベース照合）が動いていること。
import { writeFileSync, mkdirSync } from 'node:fs';
import { findBrand } from '../../src/lib/appraise';

const UA = 'RECLUSE-test/1.0 (image evaluation; images are not stored)';
const API = 'https://commons.wikimedia.org/w/api.php?format=json&';
const BASE = 'http://localhost:5173';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const get = async (q: string) => {
  for (let t = 0; t < 4; t++) {
    const r = await fetch(API + q, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r?.ok) return r.json();
    await sleep(2000 * (t + 1));
  }
  return {};
};

async function members(cat: string, type: 'subcat' | 'file', max = 500): Promise<string[]> {
  const out: string[] = [];
  let cont = '';
  do {
    const j = await get(`action=query&list=categorymembers&cmlimit=500&cmtype=${type}&cmtitle=${encodeURIComponent(cat)}${cont}`);
    out.push(...(j.query?.categorymembers ?? []).map((x: { title: string }) => x.title));
    cont = j.continue ? `&cmcontinue=${encodeURIComponent(j.continue.cmcontinue)}` : '';
  } while (cont && out.length < max);
  return out;
}

const SKIP = /logo|\.svg|\.gif|\.tif|\.pdf|store|shop|boutique|headquarter|building|office|factory|warehouse|sign|advert|billboard|poster|map|chart|catwalk|runway|fashion week|event|stand|exhibition|ceo|founder|portrait of/i;

async function files(cat: string, max: number): Promise<string[]> {
  const direct = (await members(cat, 'file', 300)).filter((t) => !SKIP.test(t));
  if (direct.length >= max) return direct.slice(0, max);
  const subs = (await members(cat, 'subcat', 40)).slice(0, 5);
  const more: string[] = [];
  for (const s of subs) {
    if (direct.length + more.length >= max) break;
    more.push(...(await members(s, 'file', 100)).filter((t) => !SKIP.test(t)).slice(0, 6));
  }
  return [...direct, ...more].slice(0, max);
}

async function thumbs(titles: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const j = await get(`action=query&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&titles=${encodeURIComponent(batch.join('|'))}`);
    for (const p of Object.values(j.query?.pages ?? {}) as { title: string; imageinfo?: { thumburl?: string; mime?: string }[] }[]) {
      const ii = p.imageinfo?.[0];
      if (ii?.thumburl && /jpeg|png|webp/.test(ii.mime ?? '')) m.set(p.title, ii.thumburl);
    }
  }
  return m;
}

/** カテゴリ名からブランドを探す（内蔵データ → ブランドのデータベース） */
async function brandOf(name: string): Promise<string | null> {
  const clean = name
    .replace(/^Category:/, '')
    .replace(/\s*\((clothing|brand|company|fashion|apparel|footwear|shop|clothing brand|clothing company|clothing retailer|fashion brand|apparel brand)[^)]*\)/gi, '')
    .replace(/\s+(brand clothing|clothing|Clothing|clothings|footwear|Clothing$|S\.A\.|Inc\.|AG|Limited|Group|Holdings)\b.*$/g, '')
    .trim();
  const local = findBrand(clean);
  if (local) return local.name;
  const r = await fetch(`${BASE}/api/brands/match?text=${encodeURIComponent(clean)}`).then((x) => x.json()).catch(() => null);
  return r?.how === 'exact' ? r.brand.name : null;
}

interface Item {
  title: string;
  thumb: string;
  kind: 'brand' | 'fake' | 'hard';
  expect: string | null;
  from: string;
}
const items: Item[] = [];
const seen = new Set<string>();
async function add(cat: string, kind: Item['kind'], expect: string | null, max: number, expectFromTitle = false) {
  const fs = (await files(cat, max)).filter((t) => !seen.has(t));
  const th = await thumbs(fs);
  for (const t of fs) {
    const url = th.get(t);
    if (!url) continue;
    seen.add(t);
    const e = expectFromTitle ? findBrand(t.replace(/^File:|\.\w+$/g, ''))?.name ?? null : expect;
    items.push({ title: t, thumb: url, kind, expect: e, from: cat });
  }
  console.log(kind, cat, '->', expect, fs.length);
}

// ---------------- 偽物（服・バッグ・靴・帽子に関係するものだけ）
const WEAR = /shirt|jersey|jacket|hoodie|sweat|jeans|denim|cloth|garment|apparel|fashion|bag|handbag|purse|wallet|shoe|sneaker|boot|cap|hat|scarf|belt|polo|dress|uniform|kit|adidas|nike|puma|gucci|louis|vuitton|chanel|dior|prada|burberry|lacoste|hermes|fendi|versace|armani|supreme|north face|ralph|polo|jordan|football|soccer|nfl|nba|designer|brand|luxury|fake|counterfeit|top manta|knock/i;
const NOT_WEAR = /watch|medic|pill|drug|electron|coin|money|banknote|stamp|phone|console|famicom|software|game|disc|dvd|cd |motorcycle|car |bus|porcelain|food|lottery|amber|respirator|parts|dryer|ticket|postal|text|identity|document|tamagotchi|perfume|cigarette|liquor|wine/i;
const FAKE = ['Category:Counterfeit clothing', 'Category:Counterfeit Christian Dior handbags', 'Category:Museum of Counterfeit Goods (Bangkok)', 'Category:Musée de la Contrefaçon', 'Category:Top manta', 'Category:Product piracy', 'Category:Counterfeit objects', 'Category:Intellectual piracy'];
for (const c of FAKE) {
  const before = items.length;
  await add(c, 'fake', null, 80, true);
  for (const s of (await members(c, 'subcat', 40)).filter((x) => !NOT_WEAR.test(x))) await add(s, 'fake', null, 25, true);
  // 服に関係しないもの（家電・車・お金など）を外す
  for (let i = items.length - 1; i >= before; i--) if (NOT_WEAR.test(items[i].title) || !(WEAR.test(items[i].title) || /clothing|handbag|Dior|Top manta/i.test(items[i].from))) { seen.delete(items[i].title); items.splice(i, 1); }
}

// ---------------- 判別が難しいもの（ブランドが見えにくい・ジャンルもの）
const HARD: [string, string | null][] = [
  ['Category:Furisode', 'KIMONO'], ['Category:Yukata', 'KIMONO'], ['Category:Hōmongi', 'KIMONO'], ['Category:Tomesode', 'KIMONO'], ['Category:Obi (sash)', 'KIMONO'], ['Category:Haori', 'KIMONO'],
  ['Category:Aloha shirts', 'VINTAGE HAWAIIAN'], ['Category:Sukajan', 'SOUVENIR JACKET'],
  ['Category:M-1965 field jacket', 'U.S. MILITARY'], ['Category:MA-1 flight jackets', 'U.S. MILITARY'], ['Category:A-2 flight jackets', 'U.S. MILITARY'], ['Category:Pea coats', null],
  ['Category:Band T-shirts', 'VINTAGE BAND TEE'], ['Category:Football shirts', 'VINTAGE SPORTS TEAM'], ['Category:Basketball jerseys', 'VINTAGE SPORTS TEAM'],
  ['Category:Varsity jackets', null], ['Category:Hoodies', null], ['Category:T-shirts', null], ['Category:Jeans', null], ['Category:Sweaters', null],
  ['Category:Denim jackets', null], ['Category:Trench coats', null], ['Category:Down jackets', null], ['Category:Second-hand clothing', null], ['Category:Vintage clothing', null],
  ['Category:Lolita fashion', 'LOLITA FASHION'], ['Category:Leather jackets', null], ['Category:Tie-dye', null], ['Category:Flannel shirts', null], ['Category:Cardigans', null],
];
for (const [c, e] of HARD) await add(c, 'hard', e, 14);

// ---------------- ブランド（カテゴリのブランドが分かる写真）
const brandCats = [
  ...(await members('Category:Clothing by brand', 'subcat')),
  ...(await members('Category:Footwear by brand', 'subcat')),
  ...(await members('Category:T-shirts by brand', 'subcat')),
].filter((c) => !/by brand|by country|Socks|Underwear|Helmets|Sunglasses|Cycling/i.test(c));
const perBrand = 16;
const TARGET = 1500;
// 6カテゴリずつ並べて問い合わせる（Commons の負担にならない程度）
for (let i = 0; i < brandCats.length && items.length < TARGET; i += 6) {
  await Promise.all(
    brandCats.slice(i, i + 6).map(async (c) => {
      const b = await brandOf(c);
      if (b) await add(c, 'brand', b, perBrand);
    }),
  );
}

mkdirSync('data/test-results', { recursive: true });
writeFileSync('data/test-results/image-list.json', JSON.stringify(items.slice(0, TARGET), null, 1));
const count = (k: string) => items.slice(0, TARGET).filter((x) => x.kind === k).length;
console.log('total', Math.min(items.length, TARGET), 'brand', count('brand'), 'fake', count('fake'), 'hard', count('hard'));
