// data/sources/ に集めた公開データと、アプリ内の確認済みブランド（src/data/appraisal/brands）を合わせて
// data/brands.sqlite を作る。ネットワークは使わない。
//   node scripts/brands/build-db.mjs
// 区分（ラグジュアリー・スポーツ…）は、確認済みデータ → 親会社 → Wikipedia の分類名・説明文 → 標準値 の順で決める。
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STOP_KEYS, norm, stripParen } from '../../server/norm.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'data', 'sources');
const OUT = join(ROOT, 'data', 'brands.sqlite');
const read = (f, d = null) => (existsSync(join(SRC, f)) ? JSON.parse(readFileSync(join(SRC, f), 'utf8')) : d);

// ---------------------------------------------------------------- 確認済みブランド（アプリ内のデータ）

async function loadCurated() {
  const tmp = join(SRC, '.curated.mjs');
  mkdirSync(SRC, { recursive: true });
  await build({
    stdin: {
      contents:
        "export { BRANDS } from './src/lib/appraise.ts'; export { TIERS } from './src/data/appraisal/tiers.ts'; export { MODELS } from './src/data/appraisal/models.ts'; export { PRODUCTS_A } from './src/data/appraisal/products/workOutdoor.ts'; export { PRODUCTS_B } from './src/data/appraisal/products/designerLuxury.ts'; export { PRODUCTS_C } from './src/data/appraisal/products/index.ts'; export { colorsForProduct } from './src/data/appraisal/visual/index.ts';",
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: tmp,
    logLevel: 'error',
  });
  const mod = await import(pathToFileURL(tmp).href + `?t=${Date.now()}`);
  rmSync(tmp);
  return { curated: mod.BRANDS, TIERS: mod.TIERS, curatedProducts: [...mod.PRODUCTS_A, ...mod.PRODUCTS_B, ...mod.PRODUCTS_C], curatedModels: mod.MODELS, colorsForProduct: mod.colorsForProduct };
}

// ---------------------------------------------------------------- 区分の推定

const PARENT_TIER = [
  [/lvmh|moethennessy|kering|richemont|hermes|chanel|pradaspa|pradagroup|capriholdings|valentino|mayhoola|dolcegabbana|armani|ermenegildozegna|zegnagroup|burberry|monclersp|tod.?s|ferragamo|versace|puig|labelux|onwardluxury|aeffe/, 'luxury'],
  [/otbgroup|onlythebrave|staffinternational|commedesgarcons|yohjiyamamoto|isseymiyake/, 'designer'],
  [/inditex|hennesmauritz|hmgroup|^hm$|fastretailing|primark|associatedbritishfoods|shein|forever21|shimamura|lppsa|^lpp$|newyorker|takko|kiabi/, 'fast'],
  [/vfcorporation|^vf$|amersports|columbiasportswear|goldwin|thulegroup|fenixoutdoor|mammutsportsgroup|deckers|wolverineworldwide|anta.?sports/, 'outdoor'],
  [/^nike|adidas|puma|asics|mizuno|^anta|lining|descente|underarmour|newbalance|lululemon|yonex|xtep|361degrees|peaksport|joma|frasersgroup|jdsports/, 'sports'],
  [/pvh|phillipsvanheusen|ralphlauren|tapestry|abercrombie|americaneagle|gapinc|^gap$|jcrew|brooksbrothers|authenticbrandsgroup|iconix|wrangler|kontoor|haggar|hanesbrands/, 'trad'],
  [/levistrauss|levis/, 'denim'],
  [/carhartt|williamsonDickie|williamsondickie|dickies/i, 'work'],
  [/onward|world(co|corp)?ltd|^world$|sanyoshokai|itochu|tsiholdings|tokyostylesinc|look(inc|holdings)|renown|daidoh/, 'dept'],
  [/adastria|stripeinternational|pointinc|baycrews|unitedarrows|beams|ships|tomorrowland|urbanresearch|palgroup|basement|marui/, 'select'],
  [/aoyamatrading|aoki|konaka|haruyama/, 'suit'],
];

const KEYWORDS = [
  [/child|kid|baby|infant|toddler|子供|子ども|キッズ|ベビー|こども/i, 'kids'],
  [/golf|ゴルフ/i, 'golf'],
  [/luxury (fashion|brand|goods|label|house)|haute couture|couture house|fashion house|maison de couture|高級ブランド|高級ファッション|ラグジュアリー|オートクチュール/i, 'luxury'],
  [/outdoor|mountaineer|climbing|camping|hiking|\bski|snowboard|アウトドア|登山|スキー|キャンプ/i, 'outdoor'],
  [/streetwear|skateboard|skate|surf|hip.?hop|ストリート|スケート|サーフ|裏原/i, 'street'],
  [/jeans|denim|ジーンズ|デニム/i, 'denim'],
  [/workwear|work clothing|work wear|safety clothing|作業服|作業着|ワークウェア/i, 'work'],
  [/sportswear|sporting goods|sports equipment|athletic|athleisure|running|football kit|tennis|basketball|スポーツ|運動/i, 'sports'],
  [/fast fashion|discount|hypermarket|supermarket|value retailer|ファストファッション|量販/i, 'fast'],
  [/fashion designer|designer label|avant.?garde|デザイナーズ|ファッションデザイナー|モード/i, 'designer'],
  [/department store|百貨店/i, 'dept'],
  [/select shop|セレクトショップ/i, 'select'],
  [/\bsuits?\b|tailor|menswear retailer|紳士服|スーツ/i, 'suit'],
  [/lingerie|underwear|hosiery|swimwear|下着|肌着|水着|ランジェリー/i, 'casual'],
  [/shoe|footwear|sneaker|boot|sandal|flip-flop|靴|シューズ|スニーカー/i, 'casual'],
  [/clothing retailer|clothing store|fashion retailer|apparel|clothing company|clothing brand|fashion label|clothing manufacturer|衣料|アパレル|洋服/i, 'casual'],
];

function inferTier(e) {
  const parents = (e.parents ?? []).map(norm).join(' ');
  if (parents) for (const [re, t] of PARENT_TIER) if (re.test(parents)) return [t, 'parent'];
  // 説明文・種類を先に見て、Wikipedia の分類名（広めにくくられている）はそのあと
  const strong = [e.descEn ?? '', e.descJa ?? '', ...(e.kinds ?? []), e.shop ?? '', e.clothes ?? ''].join(' | ');
  for (const [re, t] of KEYWORDS) if (re.test(strong)) return [t, 'keyword'];
  const weak = (e.cats ?? []).join(' | ');
  for (const [re, t] of KEYWORDS) if (re.test(weak)) return [t, 'keyword'];
  return ['other', 'default'];
}

// ---------------------------------------------------------------- 除外する種類（人・作品・場所など）

const DENY = new Set([
  'Q5', 'Q4167836', 'Q4167410', 'Q13406463', 'Q11424', 'Q5398426', 'Q41298', 'Q1002697', 'Q7725634', 'Q571', 'Q482994', 'Q134556',
  'Q13442814', 'Q3305213', 'Q1656682', 'Q41176', 'Q515', 'Q6256', 'Q618779', 'Q11460', 'Q215380', 'Q5633421', 'Q7397', 'Q16521',
  'Q3918', 'Q2564325', 'Q22676', 'Q83363', 'Q1792379', 'Q17537576', 'Q47461344', 'Q732577', 'Q1004', 'Q8148', 'Q5611991',
]);

const APPAREL = /vestimentaire|vêtement|habillement|abbigliamento|\bmoda\b|\bmode\b|bekleidung|kleidung|ropa|calzado|chaussure|calzatur|schuh|의류|패션|신발|服装|服裝|时装|時裝|鞋|cloth|apparel|fashion|(?<!eye)wear|shoe|footwear|textile|garment|denim|jean|knit|tailor|couture|boutique|sneaker|lingerie|hosiery|衣|服|ファッション|アパレル|靴|繊維|ニット|下着/i;
const NON_APPAREL = /automobile|\bcar\b|cars\b|vehicle|motorcycle|watch|clock|hotel|airline|aircraft|bank|wine|champagne|spirit|whisk|vodka|cognac|brandy|beverage|brewery|food|restaurant|chocolate|confection|cosmetic|perfume|fragrance|jewel|diamond|crystal|piano|cruise|yacht|tobacco|cigar|furniture|electronic|camera|audio|loudspeaker|mobile phone|eyewear|sunglass|spectacles|luggage|suitcase|software|video game|record label|publisher|newspaper|magazine|television|film|pen manufacturer|writing instrument|stationery|real estate|insurance|pharmac|supermarket|hypermarket|grocery|modell?ing agency|model agency|amusement|theme park|university|college|school|museum|fashion week|award|conglomerate|railway|shipping|steel|chemical|petroleum|mining|construction|telecom|semiconductor|自動車|時計|ホテル|航空|銀行|食品|飲料|化粧品|香水|宝飾|宝石|ダイヤモンド|ピアノ|カメラ|音響|眼鏡|サングラス|旅行かばん|家具|出版|放送|大学|学校|博物館|遊園地|財閥|化学|鉄鋼|鉄道|海運|建設|通信|半導体/i;
const ORG = /company|business|enterprise|brand|label|fashion house|manufacturer|retailer|chain|store|shop|corporation|conglomerate|subsidiary|organi[sz]ation|firm|maker|trademark|企業|会社|ブランド|メーカー|小売|チェーン|商標/i;

const year = (t) => {
  const m = /^[+-]?(\d{1,4})-/.exec(t ?? '');
  return m ? Number(m[1]) : null;
};

// ---------------------------------------------------------------- 組み立て

const { curated, TIERS, curatedProducts, curatedModels, colorsForProduct } = await loadCurated();
// Wikidata の商品の写真（Wikimedia Commons のファイル名。fetch-images.mjs）
const productImages = existsSync(join(ROOT, 'data', 'sources', 'product-images.json')) ? JSON.parse(readFileSync(join(ROOT, 'data', 'sources', 'product-images.json'), 'utf8')) : {};
const wdProducts = read('products.json', {});
const wiki = read('wikipedia.json', {});
const sets = read('wikidata-sparql.json', {});
const nsi = read('nsi.json', []);
const ents = read('wikidata-entities.json', {});
const labels = read('wikidata-labels.json', {});
const ebay = read('ebay-brands.json', []);
const altLabels = read('wikidata-altlabels.json', {});
const meta = read('meta.json', {});

const rows = []; // { ...brand, keys:Set }
const keyIndex = new Map(); // key -> row（名前のキーで重複をまとめる）
const lbl = (q) => labels[q]?.ja ?? labels[q]?.en ?? null;
const iso = (q) => labels[q]?.iso ?? null;

/** 「Ted Baker Plc」「Li-Ning Company Limited」のような会社の形を外した名前 */
const LEGAL = /[,\s]+(inc\.?|incorporated|ltd\.?|limited|plc|llc|gmbh|ag|s\.?a\.?|s\.?p\.?a\.?|s\.?r\.?l\.?|co\.?|company|corporation|corp\.?|group|holdings?|se|n\.?v\.?|b\.?v\.?|ab|oy|株式会社|有限会社)$/i;
const stripLegal = (x) => {
  let v = String(x).trim();
  for (let i = 0; i < 3; i++) v = v.replace(LEGAL, '').trim();
  return v.replace(/^(株式会社|有限会社)\s*/, '');
};

function addKeys(row, names) {
  for (const raw of names) {
    if (!raw) continue;
    for (const v of new Set([raw, stripParen(raw), stripLegal(stripParen(raw))])) {
      const k = norm(v);
      if (k.length < 2 || STOP_KEYS.has(k) || /^\d+$/.test(k)) continue;
      row.keys.add(k);
    }
  }
}

// 1) 確認済み
for (const b of curated) {
  const row = {
    name: b.name, nameJa: b.aliases.find((a) => /[ぁ-んァ-ヶ一-龠]/.test(a)) ?? null, aliases: b.aliases, tier: b.tier, tierSrc: 'curated',
    p: b.p, r: b.r, risk: b.risk, outer: b.outer ? 1 : 0, country: b.origin || null, founded: null, parent: null, website: null,
    wikiEn: null, wikiJa: null, desc: null, qid: null, links: 0, sources: new Set(['curated']), curated: 1, keys: new Set(),
  };
  addKeys(row, [b.name, ...b.aliases]);
  rows.push(row);
  for (const k of row.keys) if (!keyIndex.has(k)) keyIndex.set(k, row);
}
const curatedCount = rows.length;

// 2) Wikidata（Wikipedia のカテゴリ・SPARQL・NSI で見つかったもの）
const nsiByQ = new Map();
for (const it of nsi) if (it.qid) nsiByQ.set(it.qid, it);
const setOf = (q) => Object.entries(sets).filter(([, ids]) => ids.includes(q)).map(([k]) => k);
let skipped = 0;
const companies = []; // 衣料関連の企業（卸・製造。ブランドの照合には使わない）
// よく知られたもの（Wikipedia の言語版が多いもの）から順に処理する（同名のときに有名なほうを優先）
const entries = Object.entries(ents).sort((a, b) => (b[1].links ?? 0) - (a[1].links ?? 0));
for (const [q, e] of entries) {
  if (e.missing) continue;
  const kinds = e.claims?.P31 ?? [];
  if (kinds.some((k) => DENY.has(k))) {
    skipped++;
    continue;
  }
  const n = nsiByQ.get(q);
  const name = e.en ?? n?.name ?? e.ja ?? (altLabels[q] || null);
  if (!name) continue;
  const names = [e.en, e.ja, n?.name, n?.ja, n?.en, ...(n?.match ?? []), ...(e.aliases ?? []), e.wikiEn, e.wikiJa, wiki[q]?.title?.en, wiki[q]?.title?.ja];
  // 確認済みと同じ名前なら、確認済みに事実（国・創業・親会社…）を足す
  const nameKeys = [e.en, e.ja, n?.name].filter(Boolean).map((x) => norm(stripParen(x)));
  const hit = nameKeys.map((k) => keyIndex.get(k)).find((r) => r && r.curated && !r.qid);
  const parents = [...(e.claims?.P749 ?? []), ...(e.claims?.P127 ?? [])].map(lbl).filter(Boolean);
  const facts = {
    country: iso(e.claims?.P495?.[0]) ?? iso(e.claims?.P17?.[0]),
    founded: year(e.claims?.P571?.[0]),
    parent: parents[0] ?? null,
    website: e.claims?.P856?.[0] ?? null,
    wikiEn: e.wikiEn,
    wikiJa: e.wikiJa,
    desc: e.descJa ?? e.descEn ?? null,
    qid: q,
    links: e.links ?? 0,
    // ロゴ（Wikimedia Commons のファイル名）
    logo: e.claims?.P154?.[0] ?? null,
  };
  // 服と関係のない項目（車・時計・ホテル・食品など）は入れない（服に関係する手がかりが一つも無いもの）
  if (!hit) {
    const kindsTxt = kinds.map(lbl).filter(Boolean).join(' | ');
    const indTxt = (e.claims?.P452 ?? []).map(lbl).filter(Boolean).join(' | ');
    const descTxt = [e.descEn ?? '', e.descJa ?? ''].join(' | ');
    const catsTxt = (wiki[q]?.cats ?? []).join(' | ');
    // ① 会社・ブランドであること（概念・職業・イベント・学校などを除く）
    // 「組織」とだけ分類されたものは、説明か分類名に服の言葉があるときだけ（登記データの工場などを除く）
    const isOrg = ORG.test(kindsTxt) || (/組織|organi[sz]ation/i.test(kindsTxt) && APPAREL.test(descTxt + ' | ' + catsTxt)) || (!kinds.length && (!!n || !!wiki[q]));
    // ② 服に関係する手がかりがあること
    const apparel = APPAREL.test([descTxt, kindsTxt, catsTxt, n?.shop ?? ''].join(' | ')) || APPAREL.test(indTxt);
    // ③ 主に別の業種（宝飾・時計・ピアノ・ホテル・化粧品…）なら、説明に服の言葉が無い限り除く
    const other = NON_APPAREL.test([descTxt, kindsTxt, indTxt].join(' | ')) && !APPAREL.test(descTxt);
    // ④ 業種がたくさんある複合企業は、説明・分類に服の言葉が無ければ除く
    const conglomerate = (e.claims?.P452 ?? []).length >= 4 && !APPAREL.test([descTxt, catsTxt].join(' | '));
    if (!isOrg || !apparel || other || conglomerate) {
      // 登記データ由来の衣料の卸・製造会社（「組織」としか分類されていないもの）は、ブランドとは別に記録する
      if (!other && !conglomerate && apparel && /組織|organi[sz]ation|business|企業|会社|事業者|工場|factory/i.test(kindsTxt)) {
        companies.push({ name, country: iso(e.claims?.P17?.[0]) ?? null, industry: indTxt.slice(0, 120) || null, qid: q });
      }
      skipped++;
      continue;
    }
  }
  if (hit) {
    Object.assign(hit, { ...facts, country: hit.country || facts.country, nameJa: hit.nameJa ?? e.ja ?? n?.ja ?? null });
    hit.sources.add('wikidata');
    if (wiki[q]) hit.sources.add('wikipedia');
    if (n) hit.sources.add('osm-nsi');
    // Wikidata の別名（日本語名など）でも引けるようにする
    const before = hit.keys.size;
    addKeys(hit, names);
    if (hit.keys.size > before) for (const k of hit.keys) if (!keyIndex.has(k)) keyIndex.set(k, hit);
    continue;
  }
  const [tier, tierSrc] = inferTier({
    parents,
    cats: wiki[q]?.cats ?? [],
    descEn: e.descEn,
    descJa: e.descJa,
    kinds: [...kinds.map(lbl).filter(Boolean), ...(e.claims?.P452 ?? []).map(lbl).filter(Boolean), ...setOf(q)],
    shop: n?.shop,
    clothes: n?.clothes,
  });
  const t = TIERS[tier] ?? TIERS.other;
  // よく知られたブランド（多くの言語版に記事がある）は少し高めに再販される傾向
  const pop = facts.links >= 30 ? 1.15 : facts.links <= 2 ? 0.9 : 1;
  const row = {
    name: stripParen(name), nameJa: e.ja ?? n?.ja ?? null, aliases: [...new Set(names.filter(Boolean).map(stripParen))].filter((x) => x !== stripParen(name)).slice(0, 12),
    tier, tierSrc, p: t.p, r: Math.round(t.r * pop * 100) / 100, risk: '', outer: 0, ...facts,
    sources: new Set(['wikidata', ...(wiki[q] ? ['wikipedia'] : []), ...(n ? ['osm-nsi'] : [])]), curated: 0, keys: new Set(),
  };
  addKeys(row, names);
  if (!row.keys.size) continue;
  rows.push(row);
  for (const k of row.keys) if (!keyIndex.has(k)) keyIndex.set(k, row);
}

// 3) Wikidata の ID が無い NSI のブランド
for (const it of nsi) {
  if (it.qid || !it.name) continue;
  const k = norm(it.name);
  if (keyIndex.has(k)) {
    keyIndex.get(k).sources.add('osm-nsi');
    continue;
  }
  const [tier, tierSrc] = inferTier({ shop: it.shop, clothes: it.clothes });
  const t = TIERS[tier] ?? TIERS.other;
  const row = { name: it.name, nameJa: it.ja, aliases: [it.ja, it.en, ...it.match].filter(Boolean), tier, tierSrc, p: t.p, r: t.r, risk: '', outer: 0, country: it.countries?.length === 1 ? it.countries[0].toUpperCase() : null, founded: null, parent: null, website: null, wikiEn: null, wikiJa: null, desc: null, qid: null, links: 0, sources: new Set(['osm-nsi']), curated: 0, keys: new Set() };
  addKeys(row, [it.name, it.ja, it.en, ...it.match]);
  if (!row.keys.size) continue;
  rows.push(row);
  for (const kk of row.keys) if (!keyIndex.has(kk)) keyIndex.set(kk, row);
}

// 3b) OpenStreetMap にある日本の服・靴の店の名前（個人のブランド・セレクトショップを補う）
const osmShops = read('osm-shops-jp.json', []);
const SHOP_SKIP = /古着|リサイクル|リユース|買取|質屋|クリーニング|仕立|修理|リフォーム|ユニフォーム|制服|作業服|作業着|呉服|着物|きもの|和装|浴衣|足袋|洋品店|衣料品店|衣料店|洋服店|婦人服店|紳士服店|子供服店|靴店|履物|はきもの|シューズ館|ショッピング|モール|アウトレット|百貨店|デパート|スーパー|ドラッグ|^店$|^shop$/i;
let osmAdded = 0;
for (const it of osmShops) {
  // 「〇〇 新宿店」のような支店名を外す
  const base = String(it.name).replace(/[\s　]+\S*(店|支店|本店|館)$/, '').replace(/(店|支店|本店)$/, '').trim();
  if (!base || base.length < 2 || SHOP_SKIP.test(base) || SHOP_SKIP.test(it.name)) continue;
  const k = norm(base);
  if (!k || k.length < 2 || STOP_KEYS.has(k) || /^\d+$/.test(k)) continue;
  if (keyIndex.has(k)) {
    keyIndex.get(k).sources.add('osm-shop');
    continue;
  }
  const [tier, tierSrc] = inferTier({ shop: (it.shops ?? []).join(' '), clothes: (it.clothes ?? []).join(' ') });
  const t = TIERS[tier] ?? TIERS.other;
  const row = {
    name: base, nameJa: it.ja ?? null, aliases: [it.en, it.ja].filter(Boolean), tier, tierSrc, p: t.p, r: t.r, risk: '', outer: 0, country: 'JP',
    founded: null, parent: null, website: null, wikiEn: null, wikiJa: null, desc: it.count > 1 ? `日本国内に${it.count}店舗（OpenStreetMap）` : '日本の服の店（OpenStreetMap）',
    qid: null, links: 0, sources: new Set(['osm-shop']), curated: 0, keys: new Set(),
  };
  addKeys(row, [base, it.en, it.ja]);
  if (!row.keys.size) continue;
  rows.push(row);
  for (const kk of row.keys) if (!keyIndex.has(kk)) keyIndex.set(kk, row);
  osmAdded++;
}
console.log('osm shops added', osmAdded);

// 4) eBay のブランド一覧（scripts/brands/import-ebay.mjs で取得した場合）
for (const it of ebay) {
  const k = norm(it.name);
  if (!k || k.length < 2 || STOP_KEYS.has(k)) continue;
  if (keyIndex.has(k)) {
    keyIndex.get(k).sources.add('ebay');
    continue;
  }
  const [tier, tierSrc] = inferTier({ cats: it.categories ?? [] });
  const t = TIERS[tier] ?? TIERS.other;
  const row = { name: it.name, nameJa: null, aliases: [], tier, tierSrc, p: t.p, r: t.r, risk: '', outer: 0, country: null, founded: null, parent: null, website: null, wikiEn: null, wikiJa: null, desc: null, qid: null, links: 0, sources: new Set(['ebay']), curated: 0, keys: new Set([k]) };
  rows.push(row);
  keyIndex.set(k, row);
}

// ---------------------------------------------------------------- 書き出し

try {
  if (existsSync(OUT)) rmSync(OUT);
} catch (e) {
  console.error('data/brands.sqlite を消せません。開発サーバー（npm run dev / npm start）を止めてから実行してください。', e.message);
  process.exit(1);
}
mkdirSync(dirname(OUT), { recursive: true });
const db = new DatabaseSync(OUT);
db.exec(`
  PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;
  CREATE TABLE brand (id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_ja TEXT, aliases TEXT, tier TEXT, tier_src TEXT, p INTEGER, r REAL, risk TEXT,
    outer INTEGER, country TEXT, founded INTEGER, parent TEXT, website TEXT, wiki_en TEXT, wiki_ja TEXT, descr TEXT, qid TEXT, links INTEGER, sources TEXT, curated INTEGER, logo TEXT);
  CREATE TABLE brand_key (key TEXT NOT NULL, brand_id INTEGER NOT NULL, PRIMARY KEY (key, brand_id)) WITHOUT ROWID;
  CREATE VIRTUAL TABLE brand_fts USING fts5(keys, tokenize = 'trigram');
  CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);
  CREATE TABLE product (id INTEGER PRIMARY KEY, brand_id INTEGER, name TEXT NOT NULL, aliases TEXT, code TEXT, category TEXT, years TEXT,
    mult REAL, descr TEXT, qid TEXT, wiki_en TEXT, wiki_ja TEXT, links INTEGER, source TEXT, colors TEXT, image TEXT);
`);
const insB = db.prepare('INSERT INTO brand VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
const insK = db.prepare('INSERT OR IGNORE INTO brand_key VALUES (?,?)');
const insF = db.prepare('INSERT INTO brand_fts(rowid, keys) VALUES (?,?)');
db.exec('BEGIN');
let id = 0;
const bySource = {};
for (const r of rows) {
  id++;
  for (const s of r.sources) bySource[s] = (bySource[s] ?? 0) + 1;
  insB.run(id, r.name, r.nameJa, JSON.stringify(r.aliases ?? []), r.tier, r.tierSrc, r.p, r.r, r.risk, r.outer, r.country, r.founded, r.parent, r.website, r.wikiEn, r.wikiJa, r.desc, r.qid, r.links, JSON.stringify([...r.sources]), r.curated, r.logo ?? null);
  for (const k of r.keys) insK.run(k, id);
  insF.run(id, [...r.keys].join(' '));
}
// ---- 商品（アプリの商品知識 ＋ Wikidata の商品）
const insP = db.prepare('INSERT INTO product (brand_id, name, aliases, code, category, years, mult, descr, qid, wiki_en, wiki_ja, links, source, colors, image) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
const rowId = new Map(rows.map((r, i) => [r, i + 1]));
const brandIdByName = (name) => {
  const r = keyIndex.get(norm(name));
  return r ? rowId.get(r) : null;
};
let productCount = 0;
const seenProduct = new Set();
for (const row of curatedProducts) {
  const [bn, names, code = '', category = '', years = '', mult = '1', desc = '', colorText = ''] = row.split('|');
  const bid = brandIdByName(bn);
  if (!bid) continue;
  const list = names.split('/');
  // アプリと同じく、名前か別名が同じ商品はひとつにまとめる（別のファイルに同じ商品が書かれていても二重に数えない）
  const keys = list.map(norm).filter((k) => k.length >= 2);
  if (keys.some((k) => seenProduct.has(`${bid}:${k}`))) continue;
  for (const k of keys) seenProduct.add(`${bid}:${k}`);
  insP.run(bid, list[0], JSON.stringify(list.slice(1)), code === '-' ? null : code, category || null, years || null, Number(mult) || 1, desc || null, null, null, null, 0, 'curated', colorsForProduct(bn, list[0], colorText) || null, null);
  productCount++;
}
for (const row of curatedModels) {
  const [bn, names, mult = '1', note = ''] = row.split('|');
  const bid = brandIdByName(bn);
  const list = names.split('/');
  const keys = list.map(norm).filter((k) => k.length >= 2);
  if (!bid || keys.some((k) => seenProduct.has(`${bid}:${k}`))) continue;
  for (const k of keys) seenProduct.add(`${bid}:${k}`);
  insP.run(bid, list[0], JSON.stringify(list.slice(1)), null, null, null, Number(mult) || 1, note || null, null, null, null, 0, 'curated', colorsForProduct(bn, list[0]) || null, null);
  productCount++;
}
// Wikidata：服・靴・バッグなど身につけるものだけ
const WEAR = /shoe|sneaker|boot|sandal|jean|denim|trouser|pant|jacket|coat|parka|shirt|t-shirt|polo|sweater|cardigan|hoodie|sweatshirt|dress|skirt|suit|garment|clothing|apparel|footwear|sportswear|uniform|swimsuit|bikini|lingerie|underwear|sock|hat|cap|scarf|glove|bag|handbag|backpack|wallet|belt|tie|靴|服|衣|ジャケット|シャツ|パンツ|ジーンズ|コート|スニーカー|バッグ|帽子|下着|水着/i;
const qRow = new Map(rows.filter((r) => r.qid).map((r) => [r.qid, rowId.get(r)]));
let wdCount = 0;
for (const [q, pr] of Object.entries(wdProducts)) {
  const name = pr.en ?? pr.ja;
  if (!name) continue;
  const kindText = (pr.kinds ?? []).map(lbl).filter(Boolean).join(' ');
  if (!WEAR.test(`${kindText} ${pr.desc ?? ''} ${name}`)) continue;
  const bid = (pr.brands ?? []).map((b) => qRow.get(b)).find(Boolean);
  if (!bid) continue;
  if (seenProduct.has(`${bid}:${norm(stripParen(name))}`)) continue;
  seenProduct.add(`${bid}:${norm(stripParen(name))}`);
  const since = year(pr.since);
  insP.run(bid, stripParen(name), JSON.stringify([pr.ja, ...(pr.aliases ?? [])].filter((x) => x && x !== name).slice(0, 6)), null, kindText.slice(0, 60) || null, since ? `${since}〜` : null, 1, pr.desc ?? null, q, pr.wikiEn ?? null, pr.wikiJa ?? null, pr.links ?? 0, 'wikidata', null, productImages[q] ?? null);
  wdCount++;
}
productCount += wdCount;
db.exec('CREATE INDEX product_brand ON product(brand_id)');

// ---- 衣料関連の企業（卸・製造・繊維。照合には使わず、件数と参照用）
db.exec('CREATE TABLE company (id INTEGER PRIMARY KEY, name TEXT, country TEXT, industry TEXT, qid TEXT)');
const insC = db.prepare('INSERT INTO company (name, country, industry, qid) VALUES (?,?,?,?)');
for (const c of companies) insC.run(c.name, c.country, c.industry, c.qid);

const put = db.prepare('INSERT INTO meta VALUES (?,?)');
put.run('products', String(productCount));
put.run('productsWikidata', String(wdCount));
put.run('companies', String(companies.length));
put.run('total', String(rows.length));
put.run('curated', String(curatedCount));
put.run('sources', JSON.stringify(bySource));
put.run('builtAt', new Date().toISOString());
put.run('fetchedAt', meta.fetchedAt ?? '');
db.exec('COMMIT');
db.exec('CREATE INDEX brand_key_key ON brand_key(key); CREATE INDEX brand_tier ON brand(tier, curated, links); ANALYZE; VACUUM;');
db.close();

const tiers = {};
for (const r of rows) tiers[r.tier] = (tiers[r.tier] ?? 0) + 1;
const srcs = {};
for (const r of rows) srcs[r.tierSrc] = (srcs[r.tierSrc] ?? 0) + 1;
writeFileSync(join(ROOT, 'data', 'brands-summary.json'), JSON.stringify({ total: rows.length, curated: curatedCount, products: productCount, productsWikidata: wdCount, companies: companies.length, skipped, bySource, tiers, tierSources: srcs, builtAt: new Date().toISOString() }, null, 2));
console.log(JSON.stringify({ total: rows.length, curated: curatedCount, products: productCount, productsWikidata: wdCount, companies: companies.length, skipped, bySource, tiers, tierSources: srcs }, null, 1));
