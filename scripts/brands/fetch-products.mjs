// Wikidata から、服・靴ブランドの「商品（モデル・シリーズ）」を集める（data/sources/products.json）。
// 例：Converse Chuck Taylor All-Star、Levi's 501、Air Jordan、Barbour Beaufort など。
// fetch-sources.mjs のあとに実行する（ブランドの Wikidata ID を使う）。
//   node scripts/brands/fetch-products.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'data', 'sources');
const UA = 'RECLUSE-brand-db/1.0 (open data import; https://www.wikidata.org/wiki/Wikidata:Data_access)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function getJson(url, opts = {}, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(90000), headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers ?? {}) } });
      if (r.status === 429 || r.status >= 500) {
        await sleep(Number(r.headers.get('retry-after')) * 1000 || 5000 * (i + 1));
        continue;
      }
      if (!r.ok) throw new Error(`${r.status}`);
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(4000 * (i + 1));
    }
  }
}
const sparql = (q) => getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' } });

const ents = existsSync(join(SRC, 'wikidata-entities.json')) ? JSON.parse(readFileSync(join(SRC, 'wikidata-entities.json'), 'utf8')) : {};
const brandIds = Object.entries(ents).filter(([, e]) => !e.missing).map(([q]) => q);
log('brands', brandIds.length);

// 1) ブランド（P1716）・製造者（P176）が、集めたブランドである項目（200件ずつ問い合わせ）
const pairs = new Map(); // product qid -> Set(brand qid)
// 前回までに問い合わせたブランドは飛ばす（途中から再開・追加分だけ問い合わせる）
const PAIRS = join(SRC, 'products-pairs.json');
const prevPairs = existsSync(PAIRS) ? JSON.parse(readFileSync(PAIRS, 'utf8')) : { done: [], pairs: {} };
const doneBrands = new Set(prevPairs.done);
for (const [p, bs] of Object.entries(prevPairs.pairs)) pairs.set(p, new Set(bs));
const savePairs = () => writeFileSync(PAIRS, JSON.stringify({ done: [...doneBrands], pairs: Object.fromEntries([...pairs].map(([k, v]) => [k, [...v]])) }));
const todoBrands = brandIds.filter((q) => !doneBrands.has(q));
log('brand batches todo', todoBrands.length);
for (let i = 0; i < todoBrands.length; i += 200) {
  const batch = todoBrands.slice(i, i + 200);
  const vals = batch.map((q) => `wd:${q}`).join(' ');
  const q = `SELECT DISTINCT ?p ?b WHERE { VALUES ?b { ${vals} } { ?p wdt:P1716 ?b } UNION { ?p wdt:P176 ?b } FILTER NOT EXISTS { ?p wdt:P31 wd:Q5 } }`;
  try {
    const j = await sparql(q);
    for (const r of j?.results?.bindings ?? []) {
      const p = r.p.value.split('/').pop();
      const b = r.b.value.split('/').pop();
      if (!pairs.has(p)) pairs.set(p, new Set());
      pairs.get(p).add(b);
    }
    for (const q of batch) doneBrands.add(q);
  } catch (e) {
    log('skip batch', i, e.message);
  }
  if ((i / 200) % 10 === 0) {
    log('brand batches', i + 200, '/', todoBrands.length, 'products', pairs.size);
    savePairs();
  }
  await sleep(1500);
}
savePairs();

// 2) 服・靴の下位分類の項目で、ブランドがあるもの（スニーカー・ジーンズのモデルなど）
for (const cls of ['Q11460', 'Q22676', 'Q83363']) {
  try {
    const j = await sparql(`SELECT DISTINCT ?p ?b WHERE { ?p wdt:P31/wdt:P279* wd:${cls}. { ?p wdt:P1716 ?b } UNION { ?p wdt:P176 ?b } } LIMIT 20000`);
    for (const r of j?.results?.bindings ?? []) {
      const p = r.p.value.split('/').pop();
      const b = r.b.value.split('/').pop();
      if (!pairs.has(p)) pairs.set(p, new Set());
      pairs.get(p).add(b);
    }
    log('class', cls, 'products', pairs.size);
  } catch (e) {
    log('skip class', cls, e.message);
  }
  await sleep(2000);
}

// 3) 商品の詳細（名前・説明・発売年・種類）
const ids = [...pairs.keys()];
const out = existsSync(join(SRC, 'products.json')) ? JSON.parse(readFileSync(join(SRC, 'products.json'), 'utf8')) : {};
const todo = ids.filter((q) => !out[q]);
log('product entities todo', todo.length);
for (let i = 0; i < todo.length; i += 50) {
  const batch = todo.slice(i, i + 50);
  try {
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${batch.join('|')}&props=labels|aliases|descriptions|claims|sitelinks&languages=en|ja`);
    for (const [q, e] of Object.entries(j?.entities ?? {})) {
      if (e.missing !== undefined) continue;
      const v = (p) => (e.claims?.[p] ?? []).map((c) => c.mainsnak?.datavalue?.value).filter(Boolean);
      out[q] = {
        en: e.labels?.en?.value ?? null,
        ja: e.labels?.ja?.value ?? null,
        aliases: [...(e.aliases?.en ?? []), ...(e.aliases?.ja ?? [])].map((a) => a.value).slice(0, 8),
        desc: e.descriptions?.ja?.value ?? e.descriptions?.en?.value ?? null,
        kinds: v('P31').map((x) => x.id).filter(Boolean),
        since: (v('P571')[0]?.time ?? v('P577')[0]?.time ?? null),
        brands: [...pairs.get(q)],
        wikiEn: e.sitelinks?.enwiki?.title ?? null,
        wikiJa: e.sitelinks?.jawiki?.title ?? null,
        links: Object.keys(e.sitelinks ?? {}).filter((k) => /^[a-z_]+wiki$/.test(k) && k !== 'commonswiki').length,
      };
    }
  } catch (e) {
    log('skip entities', i, e.message);
  }
  if ((i / 50) % 20 === 0) {
    log('product entities', i + batch.length, '/', todo.length);
    writeFileSync(join(SRC, 'products.json'), JSON.stringify(out));
  }
  await sleep(400);
}
writeFileSync(join(SRC, 'products.json'), JSON.stringify(out));

// 種類（P31）の名前
const kindIds = [...new Set(Object.values(out).flatMap((p) => p.kinds))];
const labels = existsSync(join(SRC, 'wikidata-labels.json')) ? JSON.parse(readFileSync(join(SRC, 'wikidata-labels.json'), 'utf8')) : {};
const need = kindIds.filter((q) => !labels[q]);
for (let i = 0; i < need.length; i += 50) {
  try {
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${need.slice(i, i + 50).join('|')}&props=labels&languages=en|ja`);
    for (const [q, e] of Object.entries(j?.entities ?? {})) labels[q] = { en: e.labels?.en?.value ?? null, ja: e.labels?.ja?.value ?? null, iso: null };
  } catch (e) {
    log('skip labels', e.message);
  }
  await sleep(300);
}
writeFileSync(join(SRC, 'wikidata-labels.json'), JSON.stringify(labels));
log('done products', Object.keys(out).length);
