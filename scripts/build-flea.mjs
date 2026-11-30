// fetch-flea.mjs で集めた events.json を整形し、住所から座標を付けて src/data/generated/fleaEvents.json に書き出す。
// 使い方: node scripts/build-flea.mjs <events.json のパス>
// 座標は国土地理院の住所検索（キー不要）。
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2];
if (!src) throw new Error('events.json のパスを指定してください');
const raw = JSON.parse(readFileSync(src, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PREF_RE = /^(北海道|東京都|京都府|大阪府|.{2,3}県)/;

function cityOf(address, pref) {
  const rest = address.replace(/〒?\s*\d{3}-?\d{4}\s*/, '').replace(PREF_RE, '').replace(pref, '');
  const m = rest.match(/^(.+?郡.+?[町村]|.+?市.+?区|.+?[市区町村])/);
  return m ? m[1] : '';
}

async function gsi(q) {
  try {
    const r = await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q=' + encodeURIComponent(q));
    const j = await r.json();
    const f = j[0];
    return f ? { lat: +f.geometry.coordinates[1].toFixed(5), lng: +f.geometry.coordinates[0].toFixed(5) } : null;
  } catch {
    return null;
  }
}

const out = [];
const seen = new Set();
for (const e of raw) {
  if (seen.has(e.id)) continue;
  seen.add(e.id);
  const dates = [...new Set(e.dates)].filter((d) => d >= today).sort();
  if (!dates.length || !e.address) continue;
  const pref = e.pref || (e.address.match(PREF_RE) || [])[1] || '';
  // 住所の番地以降のゆれを減らしてから検索
  const addr = e.address.replace(/\s+/g, '').replace(/[（(].*$/, '');
  let ll = await gsi(addr);
  if (!ll) ll = await gsi(addr.replace(/[0-9０-９\-－ー−]+.*$/, ''));
  await sleep(150);
  out.push({
    id: e.id,
    kind: e.cat === 'antique' ? 'antique' : 'flea',
    name: e.name.trim(),
    pref,
    city: cityOf(e.address, pref),
    venue: (e.venue || '').replace(/\s+/g, ' ').trim(),
    address: e.address.trim(),
    dates,
    hours: e.hours,
    shops: e.shops,
    lat: ll?.lat ?? null,
    lng: ll?.lng ?? null,
  });
}
out.sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
writeFileSync(new URL('../src/data/generated/fleaEvents.json', import.meta.url), JSON.stringify(out));
console.log(`events: ${out.length}, with coords: ${out.filter((x) => x.lat).length}`);
