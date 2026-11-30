// Wikidata の商品（data/sources/products.json）の写真（P18：Wikimedia Commons のファイル名）を集める。
// 画像そのものはダウンロードしない。ファイル名だけを data/sources/product-images.json に保存し、
// アプリは Wikimedia Commons の縮小画像をその場で表示する（出典ページへのリンクつき）。
// ブランドのロゴ（P154）は fetch-sources.mjs が取得済み（wikidata-entities.json）。
//   node scripts/brands/fetch-images.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'data', 'sources');
const OUT = join(SRC, 'product-images.json');
const UA = 'RECLUSE-brand-db/1.0 (open data import; https://www.wikidata.org/wiki/Wikidata:Data_access)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.status === 429 || r.status >= 500) {
        await sleep(Number(r.headers.get('retry-after')) * 1000 || 5000 * (i + 1));
        continue;
      }
      if (!r.ok) throw new Error(`${r.status}`);
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(3000 * (i + 1));
    }
  }
}

const products = JSON.parse(readFileSync(join(SRC, 'products.json'), 'utf8'));
const out = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const ids = Object.keys(products).filter((q) => !(q in out));
console.log('products', Object.keys(products).length, 'to fetch', ids.length);
for (let i = 0; i < ids.length; i += 50) {
  const batch = ids.slice(i, i + 50);
  const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${batch.join('|')}&props=claims`);
  for (const q of batch) {
    const v = j?.entities?.[q]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    out[q] = typeof v === 'string' ? v : null;
  }
  writeFileSync(OUT, JSON.stringify(out));
  await sleep(500);
}
console.log('with image', Object.values(out).filter(Boolean).length);
