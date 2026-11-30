// eBay の公式API（Taxonomy API）から、服・靴・小物カテゴリで使われている「ブランド」の一覧を取り込む。
// eBay の開発者アカウント（無料）で発行したキーが必要。キーはコードに書かず、.env.local に置く：
//   EBAY_CLIENT_ID=...
//   EBAY_CLIENT_SECRET=...
// 実行: node --env-file-if-exists=.env.local scripts/brands/import-ebay.mjs
// 結果: data/sources/ebay-brands.json → node scripts/brands/build-db.mjs でデータベースに入る。
// 利用前に eBay API License Agreement の条件（データの保存・利用範囲）を確認すること。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'data', 'sources');
const ID = process.env.EBAY_CLIENT_ID;
const SECRET = process.env.EBAY_CLIENT_SECRET;
const MARKETPLACE = process.env.EBAY_MARKETPLACE || 'EBAY_US';
/** 服・靴・小物（Clothing, Shoes & Accessories）の親カテゴリ */
const ROOT_CATEGORY = process.env.EBAY_ROOT_CATEGORY || '11450';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!ID || !SECRET) {
  console.log('EBAY_CLIENT_ID / EBAY_CLIENT_SECRET が設定されていないため、eBay の取り込みは行いません。');
  console.log('https://developer.ebay.com/ で無料の開発者アカウントを作り、Production のキーを .env.local に書いてから実行してください。');
  process.exit(0);
}

async function token() {
  const r = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${Buffer.from(`${ID}:${SECRET}`).toString('base64')}` },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
  });
  if (!r.ok) throw new Error(`トークンを取得できません（${r.status}）`);
  return (await r.json()).access_token;
}

const t = await token();
const api = async (path) => {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`https://api.ebay.com${path}`, { headers: { Authorization: `Bearer ${t}`, 'Accept-Language': 'en-US' } });
    if (r.status === 429 || r.status >= 500) {
      await sleep(5000 * (i + 1));
      continue;
    }
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return r.json();
  }
  throw new Error(`retry over: ${path}`);
};

const { categoryTreeId } = await api(`/commerce/taxonomy/v1/get_default_category_tree_id?marketplace_id=${MARKETPLACE}`);
const sub = await api(`/commerce/taxonomy/v1/category_tree/${categoryTreeId}/get_category_subtree?category_id=${ROOT_CATEGORY}`);

// 末端のカテゴリを集める（カテゴリ名は区分の推定に使う）
const leaves = [];
(function walk(node, path) {
  const name = node.category?.categoryName ?? '';
  const p = [...path, name];
  if (node.leafCategoryTreeNode || !node.childCategoryTreeNodes?.length) leaves.push({ id: node.category.categoryId, path: p.join(' > ') });
  for (const c of node.childCategoryTreeNodes ?? []) walk(c, p);
})(sub.categorySubtreeNode, []);
console.log('leaf categories', leaves.length);

const brands = new Map(); // name -> Set(categories)
for (const [i, leaf] of leaves.entries()) {
  try {
    const j = await api(`/commerce/taxonomy/v1/category_tree/${categoryTreeId}/get_item_aspects_for_category?category_id=${leaf.id}`);
    const brandAspect = (j.aspects ?? []).find((a) => a.localizedAspectName === 'Brand');
    for (const v of brandAspect?.aspectValues ?? []) {
      const name = v.localizedValue?.trim();
      if (!name || /^(unbranded|unknown|handmade|n\/a|none|generic|no brand|vintage|custom)$/i.test(name)) continue;
      if (!brands.has(name)) brands.set(name, new Set());
      brands.get(name).add(leaf.path);
    }
  } catch (e) {
    console.log('skip', leaf.path, e.message);
  }
  if (i % 50 === 0) console.log(i, '/', leaves.length, 'brands', brands.size);
  await sleep(200);
}

mkdirSync(OUT, { recursive: true });
const list = [...brands].map(([name, cats]) => ({ name, categories: [...cats].slice(0, 6) }));
writeFileSync(join(OUT, 'ebay-brands.json'), JSON.stringify(list));
console.log('eBay brands', list.length, '→ data/sources/ebay-brands.json');
