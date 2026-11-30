// ブランドの基礎データを、無料で使える公開データから集める（結果は data/sources/ に保存）。
//   1. Wikipedia（英語・日本語）の服・靴・スポーツ・ラグジュアリー等のブランド／企業カテゴリを下までたどる
//   2. Wikidata の SPARQL（ファッションレーベル・ファッションハウス・衣料産業の企業 など）
//   3. OpenStreetMap の Name Suggestion Index（服・靴・スポーツ店のブランド。BSD-3-Clause）
//   4. 集めた Wikidata ID の詳細（名前・別名・国・創業年・親会社・公式サイト・Wikipedia の記事）
// 使い方: node scripts/brands/fetch-sources.mjs        （途中まで取れていれば続きから）
//         node scripts/brands/fetch-sources.mjs --fresh （最初から取り直す）
// 公開APIに負荷をかけないよう、間隔をあけ、混雑時は待ってから再試行する。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'data', 'sources');
mkdirSync(OUT, { recursive: true });
const FRESH = process.argv.includes('--fresh');
const UA = 'RECLUSE-brand-db/1.0 (open data import; https://www.wikidata.org/wiki/Wikidata:Data_access)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function getJson(url, opts = {}, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      // 応答が返らないまま止まらないよう、1回の問い合わせは60秒で打ち切る
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(60000), headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers ?? {}) } });
      if (r.status === 429 || r.status >= 500) {
        const wait = Number(r.headers.get('retry-after')) * 1000 || 4000 * (i + 1);
        log('busy', r.status, '→ wait', wait, 'ms');
        await sleep(wait);
        continue;
      }
      if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 120)}`);
      const j = await r.json();
      if (j?.error?.code === 'maxlag') {
        await sleep(5000);
        continue;
      }
      return j;
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(3000 * (i + 1));
    }
  }
}

const cached = (name) => (!FRESH && existsSync(join(OUT, name)) ? JSON.parse(readFileSync(join(OUT, name), 'utf8')) : null);
const save = (name, data) => writeFileSync(join(OUT, name), JSON.stringify(data));

// ---------------------------------------------------------------- 1. Wikipedia のカテゴリ

const ROOTS = {
  en: [
    'Clothing brands', 'Clothing brands by country', 'Clothing companies by country', 'Clothing retailers by country',
    'Sportswear brands', 'Luxury brands', 'Outdoor clothing brands', 'Streetwear brands', 'Jeans by brand',
    "Children's clothing brands", 'Lingerie brands', 'Swimwear brands', 'Shoe brands', 'Footwear companies by country',
    'Fashion accessory brands', 'Underwear brands', 'Hosiery brands', 'Surfwear brands', 'Workwear brands',
    'Haute couture', 'Fashion houses', 'High fashion brands', 'Skateboarding companies', 'Golf clothing brands',
    'Clothing companies established in the 21st century', 'Clothing companies established in the 20th century',
  ],
  ja: [
    'ファッションブランド', '日本のファッションブランド', 'アパレルメーカー', '日本のアパレルメーカー', '衣料品販売店',
    'スポーツ用品メーカー', '日本のスポーツ用品メーカー', '靴メーカー', 'セレクトショップ', '子供服', '下着メーカー',
    'アウトドア用品メーカー', 'ジーンズ', 'ストリートファッション', '日本の衣料品店', 'ファッションデザイナーのブランド',
  ],
  // ほかの言語版（欧州・アジアのブランドを補う。浅くたどる）
  de: ['Bekleidungsmarke', 'Schuhhersteller', 'Sportartikelhersteller', 'Bekleidungsunternehmen', 'Modelabel'],
  fr: ["Entreprise de l'habillement", 'Équipementier sportif', 'Marque de mode vestimentaire', 'Maison de couture'],
  it: ['Aziende italiane di abbigliamento', 'Aziende di abbigliamento', 'Marchi di moda', 'Case di moda'],
  es: ['Empresas textiles', 'Marcas de ropa', 'Empresas de moda'],
  ko: ['의류 브랜드', '패션 브랜드', '대한민국의 의류 기업'],
  zh: ['服装品牌', '服裝品牌', '時裝品牌', '服装公司'],
};
const CAT_PREFIX = { en: 'Category:', ja: 'Category:', de: 'Kategorie:', fr: 'Catégorie:', it: 'Categoria:', es: 'Categoría:', ko: '분류:', zh: 'Category:' };
const MAX_DEPTH = { en: 4, ja: 4 };
// たどるカテゴリ名（服・ブランドに関係するものだけ）と、たどらないもの
const KEEP = /bekleidung|schuh|sportartikel|mode|marke|habillement|vêtement|chaussure|équipementier|couture|abbigliamento|moda|calzatur|ropa|textil|calzado|의류|패션|신발|服装|服裝|時裝|时装|品牌|鞋|cloth|fashion|apparel|sportswear|footwear|outerwear|underwear|swimwear|workwear|surfwear|brand|shoe|jean|denim|lingerie|hosiery|sporting goods|sports equipment|outdoor|luxury|couture|garment|knit|tailor|boutique|streetwear|surf|skate|衣|服|ファッション|ブランド|アパレル|靴|スポーツ用品|下着|ジーンズ|セレクト|アウトドア|ストリートファッション/i;
const SKIP = /people|designer|model|by year|image|stub|template|list|history|museum|magazine|award|event|film|television|song|album|book|photograph|wikipedia|user|draft|perfume|fragrance|cosmetic|watch|jewel|eyewear|car |cars|automobile|vehicle|motorcycle|hotel|wine|champagne|spirit|whisk|vodka|food|drink|beverage|cigar|tobacco|pens|furniture|yacht|aircraft|airline|bank|tea |coffee|chocolate|bicycle|golf course|courses|^fashion (in|of|by)|fashion week|fashion event|fashion school|journalism|district|shopping|streets|mall|デザイナー|人物|モデル|雑誌|一覧|画像|テンプレート|歴史|香水|化粧品|時計|自転車|自動車|食品|飲料|楽器|玩具|文具|家電|眼鏡|宝飾|商店街/i;

async function crawlCategories() {
  const pages = {}; // qid -> { title:{en,ja,...}, cats:[] }
  for (const lang of Object.keys(ROOTS)) {
    // 言語ごとに保存しておき、途中で止まっても終わった言語は取り直さない
    const done = cached(`wikipedia-${lang}.json`);
    if (done) {
      for (const [q, e] of Object.entries(done)) {
        const t = (pages[q] ??= { title: {}, cats: [] });
        Object.assign(t.title, e.title);
        for (const c of e.cats) if (!t.cats.includes(c)) t.cats.push(c);
      }
      log(lang, 'cached', Object.keys(done).length);
      continue;
    }
    const mine = {};
    const api = `https://${lang}.wikipedia.org/w/api.php`;
    const seen = new Set();
    const queue = ROOTS[lang].map((c) => ({ c, d: 0 }));
    while (queue.length) {
      const { c, d } = queue.shift();
      if (seen.has(c)) continue;
      seen.add(c);
      // 記事（Wikidata ID つき）
      let cont = '';
      do {
        const u = `${api}?action=query&format=json&maxlag=5&generator=categorymembers&gcmtitle=${encodeURIComponent(CAT_PREFIX[lang] + c)}&gcmtype=page&gcmlimit=500&prop=pageprops&ppprop=wikibase_item${cont}`;
        const j = await getJson(u);
        for (const p of Object.values(j?.query?.pages ?? {})) {
          const q = p.pageprops?.wikibase_item;
          if (!q) continue;
          for (const store of [pages, mine]) {
            const e = (store[q] ??= { title: {}, cats: [] });
            e.title[lang] = p.title;
            if (!e.cats.includes(c)) e.cats.push(c);
          }
        }
        cont = j?.continue?.gcmcontinue ? `&gcmcontinue=${encodeURIComponent(j.continue.gcmcontinue)}` : '';
        await sleep(250);
      } while (cont);
      // 下位カテゴリ
      if (d < (MAX_DEPTH[lang] ?? 2)) {
        let cc = '';
        do {
          const u = `${api}?action=query&format=json&maxlag=5&list=categorymembers&cmtitle=${encodeURIComponent(CAT_PREFIX[lang] + c)}&cmtype=subcat&cmlimit=500${cc}`;
          const j = await getJson(u);
          for (const m of j?.query?.categorymembers ?? []) {
            const name = m.title.replace(/^[^:]+:/, '');
            if (KEEP.test(name) && !SKIP.test(name)) queue.push({ c: name, d: d + 1 });
          }
          cc = j?.continue?.cmcontinue ? `&cmcontinue=${encodeURIComponent(j.continue.cmcontinue)}` : '';
          await sleep(250);
        } while (cc);
      }
      if (seen.size % 25 === 0) log(lang, 'categories', seen.size, 'pages', Object.keys(pages).length, 'queue', queue.length);
    }
    log(lang, 'done: categories', seen.size, 'pages(with wikidata)', Object.keys(mine).length);
    save(`wikipedia-${lang}.json`, mine);
  }
  save('wikipedia.json', pages);
  return pages;
}

// ---------------------------------------------------------------- 2. Wikidata SPARQL

const SPARQL = {
  // ファッションレーベル・ファッションハウス・服のブランド・衣料品店チェーン（下位分類も含む）
  classes: 'SELECT DISTINCT ?i WHERE { VALUES ?c { wd:Q1618899 wd:Q1941779 wd:Q133459332 wd:Q76213285 } ?i wdt:P31 ?c }',
  // 業種が 衣料・ファッション・繊維・靴・アウター製造・衣料卸 など
  industry:
    'SELECT DISTINCT ?i WHERE { VALUES ?ind { wd:Q11828862 wd:Q12684 wd:Q607081 wd:Q5915560 wd:Q112165215 wd:Q112165695 wd:Q29583 wd:Q124656580 wd:Q1505660 } ?i wdt:P452 ?ind. FILTER NOT EXISTS { ?i wdt:P31 wd:Q5 } }',
  // 作っているもの が 服・靴（ブランド・企業）
  products:
    'SELECT DISTINCT ?i WHERE { VALUES ?prod { wd:Q11460 wd:Q22676 } ?i wdt:P1056 ?prod. FILTER NOT EXISTS { ?i wdt:P31 wd:Q5 } }',
  // ブランドで、業種か製品が服に関係するもの
  brands:
    'SELECT DISTINCT ?i WHERE { ?i wdt:P31 wd:Q431289. { ?i wdt:P452 ?x. VALUES ?x { wd:Q11828862 wd:Q12684 wd:Q607081 wd:Q5915560 } } UNION { ?i wdt:P1056 ?y. VALUES ?y { wd:Q11460 wd:Q22676 } } }',
};

async function sparqlSets() {
  const prev = cached('wikidata-sparql.json');
  if (prev) return prev;
  const out = {};
  for (const [k, q] of Object.entries(SPARQL)) {
    try {
      const j = await getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json' } }, 3);
      out[k] = [...new Set((j?.results?.bindings ?? []).map((b) => b.i.value.replace('http://www.wikidata.org/entity/', '')).filter((x) => /^Q\d+$/.test(x)))];
      log('sparql', k, out[k].length);
    } catch (e) {
      // 重い問い合わせが時間切れになっても、ほかの取得元で続ける
      out[k] = [];
      log('sparql skip', k, e.message);
    }
    await sleep(2000);
  }
  save('wikidata-sparql.json', out);
  return out;
}

// ---------------------------------------------------------------- 3. Name Suggestion Index（OSM）

const NSI_FILES = ['shop/clothes', 'shop/shoes', 'shop/sports', 'shop/fashion_accessories', 'shop/second_hand', 'shop/bag', 'shop/department_store', 'shop/outdoor', 'shop/tailor', 'shop/fabric'];

async function nsi() {
  const prev = cached('nsi.json');
  if (prev) return prev;
  const items = [];
  for (const f of NSI_FILES) {
    try {
      const j = await getJson(`https://raw.githubusercontent.com/osmlab/name-suggestion-index/main/data/brands/${f}.json`);
      for (const it of j.items ?? []) {
        const t = it.tags ?? {};
        items.push({
          name: t.brand ?? t.name ?? it.displayName,
          ja: t['brand:ja'] ?? t['name:ja'] ?? null,
          en: t['brand:en'] ?? null,
          qid: t['brand:wikidata'] ?? null,
          match: it.matchNames ?? [],
          shop: f.replace('shop/', ''),
          clothes: t.clothes ?? null,
          countries: it.locationSet?.include ?? [],
        });
      }
      log('nsi', f, (j.items ?? []).length);
    } catch (e) {
      log('nsi skip', f, e.message);
    }
    await sleep(300);
  }
  save('nsi.json', items);
  return items;
}

// ---------------------------------------------------------------- 4. Wikidata の詳細

const PROPS = ['P31', 'P17', 'P495', 'P571', 'P749', 'P127', 'P856', 'P452', 'P1056', 'P112', 'P1128', 'P154'];

function pickClaims(claims) {
  const out = {};
  for (const p of PROPS) {
    const vals = (claims?.[p] ?? [])
      .map((c) => c.mainsnak?.datavalue?.value)
      .filter(Boolean)
      .map((v) => (typeof v === 'string' ? v : v.id ?? v.time ?? v.amount ?? null))
      .filter(Boolean);
    if (vals.length) out[p] = vals.slice(0, 5);
  }
  return out;
}

async function entities(ids) {
  const prev = cached('wikidata-entities.json') ?? {};
  const todo = ids.filter((q) => !prev[q]);
  log('entities: have', Object.keys(prev).length, 'todo', todo.length);
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const u = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${batch.join('|')}&props=labels|aliases|descriptions|claims|sitelinks&languages=en|ja`;
    const j = await getJson(u);
    for (const [q, e] of Object.entries(j?.entities ?? {})) {
      if (e.missing !== undefined) {
        prev[q] = { missing: true };
        continue;
      }
      prev[q] = {
        en: e.labels?.en?.value ?? null,
        ja: e.labels?.ja?.value ?? null,
        aliases: [...(e.aliases?.en ?? []), ...(e.aliases?.ja ?? [])].map((a) => a.value).slice(0, 15),
        descEn: e.descriptions?.en?.value ?? null,
        descJa: e.descriptions?.ja?.value ?? null,
        claims: pickClaims(e.claims),
        wikiEn: e.sitelinks?.enwiki?.title ?? null,
        wikiJa: e.sitelinks?.jawiki?.title ?? null,
        // 人気の目安：Wikipedia の言語版の数（多いほど世界的に知られている）
        links: Object.keys(e.sitelinks ?? {}).filter((k) => /^[a-z_]+wiki$/.test(k) && k !== 'commonswiki').length,
      };
    }
    if ((i / 50) % 20 === 0) {
      log('entities', i + batch.length, '/', todo.length);
      save('wikidata-entities.json', prev);
    }
    await sleep(400);
  }
  save('wikidata-entities.json', prev);
  return prev;
}

/** 国・親会社・業種などの ID を、名前と国コードにする */
async function labelsFor(ids) {
  const prev = cached('wikidata-labels.json') ?? {};
  const todo = [...new Set(ids)].filter((q) => !prev[q]);
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${batch.join('|')}&props=labels|claims&languages=en|ja`);
    for (const [q, e] of Object.entries(j?.entities ?? {})) {
      const iso = e.claims?.P297?.[0]?.mainsnak?.datavalue?.value ?? null;
      prev[q] = { en: e.labels?.en?.value ?? null, ja: e.labels?.ja?.value ?? null, iso };
    }
    await sleep(300);
  }
  save('wikidata-labels.json', prev);
  return prev;
}

// ---------------------------------------------------------------- 実行

const wiki = await crawlCategories();
const sets = await sparqlSets();
const nsiItems = await nsi();
const ids = new Set([...Object.keys(wiki), ...Object.values(sets).flat(), ...nsiItems.map((x) => x.qid).filter(Boolean)]);
log('unique wikidata ids', ids.size);
const ents = await entities([...ids]);
const refIds = [];
for (const e of Object.values(ents)) for (const p of ['P17', 'P495', 'P749', 'P127', 'P452', 'P31']) refIds.push(...(e.claims?.[p] ?? []).filter((x) => /^Q\d+$/.test(x)));
await labelsFor(refIds);
// 英語・日本語の名前が無い項目は、ほかの言語の名前を取る（欧州・アジアのブランドの取りこぼしを減らす）
{
  const alt = cached('wikidata-altlabels.json') ?? {};
  const need = Object.entries(ents).filter(([q, e]) => !e.missing && !e.en && !e.ja && !alt[q]).map(([q]) => q);
  log('alt labels todo', need.length);
  for (let i = 0; i < need.length; i += 50) {
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&maxlag=5&ids=${need.slice(i, i + 50).join('|')}&props=labels&languages=mul|de|fr|it|es|pt|nl|sv|da|nb|fi|pl|cs|tr|ru|uk|zh|ko|id|vi|th|ar|he|el|hu|ro`);
    for (const [q, e] of Object.entries(j?.entities ?? {})) {
      const l = Object.values(e.labels ?? {})[0];
      alt[q] = l ? l.value : '';
    }
    if ((i / 50) % 40 === 0) {
      log('alt labels', i + 50, '/', need.length);
      save('wikidata-altlabels.json', alt);
    }
    await sleep(300);
  }
  save('wikidata-altlabels.json', alt);
}
writeFileSync(join(OUT, 'meta.json'), JSON.stringify({ fetchedAt: new Date().toISOString(), ids: ids.size, nsi: nsiItems.length }));
log('done');
