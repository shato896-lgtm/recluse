// OpenStreetMap（Overpass API）から、衣類の店頭回収を行うチェーンの国内店舗位置を集め、src/data/generated/stores.json に書き出す。
// 使い方: node scripts/fetch-stores.mjs（数分かかる）。データは © OpenStreetMap contributors（ODbL）
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
// 引数にブランドidを渡すと、そのブランドだけ取り直して既存データに上書き統合する（例：node scripts/fetch-stores.mjs aoki tnf）
const ONLY = process.argv.slice(2);
const FILE = new URL('../src/data/generated/stores.json', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BRANDS = [
  { id: 'uniqlo', q: 'nwr["shop"]["name"~"ユニクロ|UNIQLO|ジーユー|^GU$|^GU |PLST",i]', re: /ユニクロ|UNIQLO|ジーユー|^GU\b|PLST/i },
  { id: 'hm', q: 'nwr["shop"]["name"~"H&M|エイチアンドエム",i]', re: /H&M|エイチアンドエム/i },
  { id: 'zara', q: 'nwr["shop"]["name"~"^ZARA|ザラ",i]', re: /ZARA|ザラ/i },
  { id: 'muji', q: 'nwr["shop"]["name"~"無印良品|MUJI",i]', re: /無印良品|MUJI/i },
  { id: 'aeon', q: 'nwr["shop"~"supermarket|department_store|mall"]["name"~"^イオン|^AEON|^イオンモール|^イオンスタイル",i]', re: /^(イオン|AEON)/i },
  { id: 'takashimaya', q: 'nwr["shop"]["name"~"高島屋"]', re: /高島屋/ },
  { id: 'aoyama', q: 'nwr["shop"]["name"~"洋服の青山"]', re: /洋服の青山/ },
  { id: 'aoki', q: 'nwr["shop"]["name"~"^AOKI|^アオキ|ORIHICA|オリヒカ",i]', re: /AOKI|アオキ|ORIHICA|オリヒカ/i },
  { id: 'tnf', q: 'nwr["shop"]["name"~"NORTH FACE|ノース.?フェイス|HELLY HANSEN|ヘリーハンセン",i]', re: /NORTH FACE|ノース.?フェイス|HELLY HANSEN|ヘリーハンセン/i },
  { id: 'patagonia', q: 'nwr["shop"]["name"~"patagonia|パタゴニア",i]', re: /patagonia|パタゴニア/i },
  { id: 'snowpeak', q: 'nwr["shop"]["name"~"snow ?peak|スノーピーク",i]', re: /snow ?peak|スノーピーク/i },
  { id: 'ships', q: 'nwr["shop"]["name"~"^SHIPS|^シップス",i]', re: /SHIPS|シップス/i },
  { id: 'urban', q: 'nwr["shop"]["name"~"URBAN RESEARCH|アーバンリサーチ",i]', re: /URBAN RESEARCH|アーバンリサーチ/i },
];
const out = ONLY.length && existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')).filter((r) => !ONLY.includes(r[0])) : [];
for (const b of BRANDS.filter((x) => !ONLY.length || ONLY.includes(x.id))) {
  const query = `[out:json][timeout:180];area["ISO3166-1"="JP"][admin_level=2]->.jp;(${b.q}(area.jp););out center tags;`;
  let j = null;
  for (let i = 0; i < 4 && !j; i++) {
    try {
      const r = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'recluse-research/0.1' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (r.ok) j = await r.json();
      else await sleep(30000);
    } catch {
      await sleep(30000);
    }
  }
  let n = 0;
  for (const el of j?.elements ?? []) {
    const name = el.tags?.name || '';
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || !b.re.test(name)) continue;
    out.push([b.id, +lat.toFixed(5), +lng.toFixed(5), name.slice(0, 40)]);
    n++;
  }
  process.stderr.write(`${b.id}: ${n}${j ? '' : ' (FAILED)'}\n`);
  await sleep(15000);
}
writeFileSync(FILE, JSON.stringify(out));
process.stderr.write(`total ${out.length}\n`);
