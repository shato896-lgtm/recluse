// 写真の読み取りテスト（本物の写真）に使う画像のリストを作る。
// Wikimedia Commons のカテゴリから、ファイル名と縮小画像の URL・カテゴリから分かる正解（色・柄・種類・傷み）だけを書く。画像は取らない。
// Commons の負担にならないよう、問い合わせは1.2秒おき。
import { writeFileSync, mkdirSync } from 'node:fs';

const UA = 'RECLUSE-test/1.0 (image evaluation; images are not stored)';
const API = 'https://commons.wikimedia.org/w/api.php?format=json&';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(q: string) {
  for (let t = 0; t < 5; t++) {
    await sleep(1200);
    const r = await fetch(API + q, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r?.ok) {
      const txt = await r.text();
      if (txt.startsWith('{')) return JSON.parse(txt);
    }
    await sleep(5000 * (t + 1));
  }
  return {};
}

interface Truth {
  color?: string;
  pattern?: string;
  category?: string;
  defect?: string;
}
// カテゴリ → 正解
const CATS: [string, Truth, number][] = [
  ['Category:White T-shirts', { color: '白', category: 'Tシャツ' }, 60],
  ['Category:Black T-shirts', { color: '黒', category: 'Tシャツ' }, 60],
  ['Category:Pink T-shirts', { color: 'ピンク', category: 'Tシャツ' }, 20],
  ['Category:Red T-shirts', { color: '赤', category: 'Tシャツ' }, 30],
  ['Category:Blue T-shirts', { color: '青', category: 'Tシャツ' }, 30],
  ['Category:Green T-shirts', { color: '緑', category: 'Tシャツ' }, 30],
  ['Category:Yellow T-shirts', { color: '黄', category: 'Tシャツ' }, 30],
  ['Category:Grey T-shirts', { color: 'グレー', category: 'Tシャツ' }, 30],
  ['Category:Gray T-shirts', { color: 'グレー', category: 'Tシャツ' }, 30],
  ['Category:Orange T-shirts', { color: 'オレンジ', category: 'Tシャツ' }, 25],
  ['Category:Purple T-shirts', { color: '紫', category: 'Tシャツ' }, 25],
  ['Category:Brown T-shirts', { color: '茶', category: 'Tシャツ' }, 20],
  ['Category:Striped T-shirts', { pattern: 'ボーダー', category: 'Tシャツ' }, 30],
  ['Category:Telnyashkas', { pattern: 'ボーダー' }, 40],
  ['Category:Marinière shirts', { pattern: 'ボーダー' }, 40],
  ['Category:Striped shirts', { pattern: '縞' }, 40],
  ['Category:Checkered shirts', { pattern: 'チェック', category: 'シャツ' }, 20],
  ['Category:Madras (fabric)', { pattern: 'チェック' }, 25],
  ['Category:Polka dot clothing', { pattern: 'ドット' }, 25],
  ['Category:Camouflage clothing', { pattern: '迷彩' }, 25],
  ['Category:Jeans', { category: 'パンツ' }, 40],
  ['Category:Trousers', { category: 'パンツ' }, 30],
  ['Category:Sweaters', { category: 'ニット' }, 35],
  ['Category:Denim jackets', { category: 'ジャケット' }, 30],
  ['Category:Leather jackets', { category: 'ジャケット' }, 30],
  ['Category:Down jackets', { category: 'ジャケット' }, 25],
  ['Category:Trench coats', { category: 'コート' }, 30],
  ['Category:Pea coats', { category: 'コート' }, 20],
  ['Category:Dress shirts', { category: 'シャツ' }, 30],
  ['Category:T-shirts', { category: 'Tシャツ' }, 40],
  ['Category:Ripped or torn jeans', { defect: 'hole', category: 'パンツ' }, 30],
  ['Category:Ripped or torn clothes', { defect: 'hole' }, 60],
  ['Category:Color fades of clothing', { defect: 'fade' }, 10],
  ['Category:Fade jeans', { defect: 'fade', category: 'パンツ' }, 10],
  ['Category:Worn socks', { defect: 'hole' }, 5],
];
const SKIP = /logo|\.svg|\.gif|\.tif|\.pdf|\.webm|\.ogv|store|shop|boutique|building|sign|advert|poster|map|chart|catwalk|runway|portrait of|painting|drawing|stamp|coin/i;

async function members(cat: string, type: 'file' | 'subcat', max: number): Promise<string[]> {
  const out: string[] = [];
  let cont = '';
  do {
    const j = await get(`action=query&list=categorymembers&cmlimit=200&cmtype=${type}&cmtitle=${encodeURIComponent(cat)}${cont}`);
    out.push(...(j.query?.categorymembers ?? []).map((x: { title: string }) => x.title));
    cont = j.continue ? `&cmcontinue=${encodeURIComponent(j.continue.cmcontinue)}` : '';
  } while (cont && out.length < max);
  return out;
}

const items: { title: string; thumb: string; truth: Truth; from: string }[] = [];
const seen = new Set<string>();
for (const [cat, truth, max] of CATS) {
  let files = (await members(cat, 'file', max * 2)).filter((t) => !SKIP.test(t) && !seen.has(t));
  // ファイルが少なければ、下のカテゴリ（人が着ている写真を除く）からも
  if (files.length < max) {
    for (const sub of (await members(cat, 'subcat', 20)).filter((x) => !/wearing|people|men |women|girls|boys|children|by country|in art/i.test(x)).slice(0, 4)) {
      files.push(...(await members(sub, 'file', 60)).filter((t) => !SKIP.test(t) && !seen.has(t)));
      if (files.length >= max) break;
    }
  }
  files = [...new Set(files)].slice(0, max);
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const j = await get(`action=query&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&titles=${encodeURIComponent(batch.join('|'))}`);
    for (const p of Object.values(j.query?.pages ?? {}) as { title: string; imageinfo?: { thumburl?: string; mime?: string }[] }[]) {
      const ii = p.imageinfo?.[0];
      if (!ii?.thumburl || !/jpeg|png/.test(ii.mime ?? '') || seen.has(p.title)) continue;
      seen.add(p.title);
      items.push({ title: p.title, thumb: ii.thumburl, truth, from: cat });
    }
  }
  console.log(cat, '->', items.filter((x) => x.from === cat).length);
}
mkdirSync('data/test-results', { recursive: true });
writeFileSync('data/test-results/vision-list.json', JSON.stringify(items, null, 1));
console.log('total', items.length);
