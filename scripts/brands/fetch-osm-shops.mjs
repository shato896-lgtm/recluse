// OpenStreetMap にある日本の服・靴の店の名前を集める（個人のブランド・セレクトショップなど、Wikipedia に無いものを補う）。
// 結果: data/sources/osm-shops-jp.json（© OpenStreetMap contributors, ODbL）
//   node scripts/brands/fetch-osm-shops.mjs   （途中まで取れていれば続きから）
// 古着店・リサイクル店（shop=second_hand）は「売る場所」でありブランドではないので入れない。
// 公開の Overpass サーバーは混みやすいので、日本を1度四方の小さな区画に分け、複数のサーバーを順に使う。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'data', 'sources');
const FILE = join(OUT, 'osm-shops-jp.json');
const STATE = join(OUT, 'osm-shops-state.json');
const UA = 'RECLUSE-brand-db/1.0 (open data import)';
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

// 日本の陸地をおおう1度四方の区画（海だけの区画はほぼ空なのですぐ返る）
const TILES = [];
for (let lat = 24; lat < 46; lat++) for (let lon = 122; lon < 146; lon++) {
  if (lat < 30 && lon > 132) continue; // 南の海
  if (lat >= 41 && lon < 139) continue; // 北の日本海
  if (lat < 33 && lon < 127) continue;
  TILES.push([lat, lon, lat + 1, lon + 1]);
}

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { done: [] };
const done = new Set(state.done);
const all = new Map((existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []).map((x) => [x.name.toLowerCase(), { ...x, shops: new Set(x.shops), clothes: new Set(x.clothes) }]));
const save = () => {
  writeFileSync(FILE, JSON.stringify([...all.values()].map((x) => ({ ...x, shops: [...x.shops], clothes: [...x.clothes] }))));
  writeFileSync(STATE, JSON.stringify({ done: [...done] }));
};

let ep = 0;
for (const [i, t] of TILES.entries()) {
  const id = t.join(',');
  if (done.has(id)) continue;
  const q = `[out:json][timeout:60];nwr["shop"~"^(clothes|boutique|fashion|shoes|fashion_accessories)$"]["name"](${t.join(',')});out tags;`;
  for (let attempt = 0; attempt < ENDPOINTS.length * 2; attempt++) {
    const url = ENDPOINTS[ep % ENDPOINTS.length];
    try {
      const r = await fetch(url, { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json();
      for (const el of j.elements ?? []) {
        const tg = el.tags ?? {};
        const name = (tg.brand || tg.name || '').trim();
        if (!name) continue;
        const key = name.toLowerCase();
        const cur = all.get(key) ?? { name, en: tg['brand:en'] ?? tg['name:en'] ?? null, ja: tg['brand:ja'] ?? tg['name:ja'] ?? null, wikidata: tg['brand:wikidata'] ?? null, shops: new Set(), clothes: new Set(), count: 0 };
        cur.count++;
        cur.shops.add(tg.shop);
        if (tg.clothes) for (const c of tg.clothes.split(';')) cur.clothes.add(c);
        all.set(key, cur);
      }
      done.add(id);
      break;
    } catch (err) {
      ep++; // 次のサーバーへ
      await sleep(4000);
    }
  }
  if (i % 20 === 0) {
    console.log('tiles', done.size, '/', TILES.length, 'names', all.size);
    save();
  }
  await sleep(1200);
}
save();
console.log('done osm shops', all.size, 'tiles', done.size, '/', TILES.length);
