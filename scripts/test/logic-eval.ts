// アプリの判定（AI の読み取りを受けたあとの部分）を、大量のテストケースで確かめる。AI は使わない。
// AI が書きそうな読み取り結果を、アプリのデータから作り、ブランド照合・偽物にありがちな表記・モデル・色・ロゴの手がかり・
// ジャンルの推定・真贋の確認ポイント・提案を検査する。画像は使わない。
//   esbuild で束ねて node で実行（開発サーバーが動いていること：ブランドのデータベース照合に使う）
import { writeFileSync, mkdirSync } from 'node:fs';
import { BRANDS, appraise, findBrand, modelsOf, norm, registerBrand, type Brand } from '../../src/lib/appraise';
import { colorCandidates, findCues, lookAt } from '../../src/lib/look';
import { rankProposals } from '../../src/lib/proposals';
import { VISUAL_CUES } from '../../src/data/appraisal/visual';
import { DEFECTS } from '../../src/data/appraisal/conditions';
import { AUTH } from '../../src/data/appraisal/authenticity';
import type { AnalysisResult } from '../../src/types';
import * as AP from '../../src/lib/appraise';

const BASE = 'http://localhost:5173';
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const shuffle = <T,>(a: T[]) => a.map((x) => [rnd(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1]);

const mk = (o: { brand?: string | null; model?: string | null; category?: string; colors?: string[]; marks?: string[]; damages?: string[]; grade?: string; tags?: Partial<AnalysisResult['tags']>; collect?: Partial<AnalysisResult['collect']>; material?: string | null }): AnalysisResult =>
  ({
    item: { category: o.category ?? 'その他', color: null, brand: o.brand ?? null, material: o.material ?? null, size: null, model: o.model ?? null, colors: o.colors ?? [], pattern: null, marks: o.marks ?? [] },
    tags: { jpLabel: null, holder: null, madeIn: null, codes: [], text: [], care: null, stitch: null, ...o.tags },
    condition: { grade: o.grade ?? 'B', damages: o.damages ?? [] },
    price: { min: 0, max: 0, basis: '' }, recommendation: 'sell', reasons: [],
    alternatives: (['repair', 'remake', 'give', 'collect'] as const).map((d) => ({ destination: d, whyNot: '' })), repair: null, remake: [],
    collect: { dirty: false, wet: false, torn: false, padded: false, leather: false, underwear: false, uniform: false, synthetic: false, knit: false, material: null, ...o.collect },
  }) as AnalysisResult;

/** アプリの ensureBrand と同じ順で照合する（内蔵 → データベース） */
const cache = new Map<string, { brand: Brand | null; how: string }>();
async function resolve(text: string | null): Promise<{ brand: Brand | null; how: string }> {
  if (!text) return { brand: null, how: 'none' };
  const local = findBrand(text);
  if (local) return { brand: local, how: 'local' };
  const k = norm(text);
  if (cache.has(k)) return cache.get(k)!;
  const r = await fetch(`${BASE}/api/brands/match?text=${encodeURIComponent(text)}`).then((x) => x.json()).catch(() => null);
  const d = r?.brand;
  const brand: Brand | null = d ? { id: `db:${d.id}`, name: d.name, aliases: d.aliases ?? [], tier: d.tier, p: d.p, r: d.r, risk: d.risk ?? '', origin: '', outer: !!d.outer } : null;
  const v = { brand, how: r?.how ?? 'none' };
  cache.set(k, v);
  if (brand) registerBrand(brand, [text]);
  if (brand && r?.how === 'fuzzy' && d.curated) AP.markSpelling(text, brand.name);
  if (brand && r?.how === 'exact' && (d.links ?? 0) >= 2) AP.markGenuine(text);
  return v;
}
const spellingOf = (text: string | null, b: Brand | null): string | null => AP.spellingNote(text, b)?.official ?? null;

interface Case { group: string; input: string; expect: string; got: string; pass: boolean }
const cases: Case[] = [];
const add = (group: string, input: string, expect: string, got: string, pass: boolean) => cases.push({ group, input, expect, got, pass });

const curated = BRANDS.filter((b) => !b.id.startsWith('db:'));
const named = curated.filter((b) => b.name.length >= 4 && !/^VINTAGE|MILITARY|KIMONO|GENRE|JEWELRY|FASHION|SOUVENIR|RACING|SKATE/.test(b.name));

// ---------------- 1. ブランド表記の読み取り（本物の表記は正しく照合し、「表記違い」の警告は出さない）
for (const b of shuffle(named).slice(0, 160)) {
  const r = await resolve(b.name);
  add('1 ブランド：正式な表記', b.name, b.name, r.brand?.name ?? '-', r.brand?.name === b.name && !spellingOf(b.name, r.brand));
}
for (const b of shuffle(named.filter((x) => x.aliases.some((a) => /[ァ-ヿ]/.test(a)))).slice(0, 110)) {
  const al = b.aliases.find((a) => /[ァ-ヿ]/.test(a))!;
  const r = await resolve(al);
  add('1 ブランド：カタカナ表記', al, b.name, r.brand?.name ?? '-', r.brand?.name === b.name);
}
for (const b of shuffle(named).slice(0, 90)) {
  const v = rnd() < 0.5 ? b.name.toLowerCase() : b.name.toUpperCase().replace(/\s+/g, '');
  const r = await resolve(v);
  add('1 ブランド：大文字小文字・空白なし', v, b.name, r.brand?.name ?? '-', r.brand?.name === b.name);
}
// 1文字の読み間違い（タグの文字がかすれて読み違えた想定）：ブランドを当てるか、「表記違い」を知らせる
const typo = (s: string) => {
  const i = 1 + Math.floor(rnd() * (s.length - 2));
  const k = rnd();
  if (k < 0.33) return s.slice(0, i) + s.slice(i + 1);
  if (k < 0.66) return s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
  return s.slice(0, i) + s[i] + s.slice(i);
};
for (const b of shuffle(named.filter((x) => /^[A-Za-z]{6,}$/.test(x.name.replace(/\s/g, '')))).slice(0, 100)) {
  const v = typo(b.name);
  if (norm(v) === norm(b.name)) continue;
  const r = await resolve(v);
  const sp = spellingOf(v, r.brand);
  add('1 ブランド：1文字の読み間違い', v, `${b.name} か表記違いの警告`, `${r.brand?.name ?? '-'}${sp ? `（表記違い→${sp}）` : ''}`, r.brand?.name === b.name || sp === b.name);
}

// ---------------- 2. 偽物・パロディ品によくある表記：本物と断定しない（ブランドなし、または「表記違い」の警告）
const FAKES: [string, string][] = [
  ['Abidas', 'adidas'], ['Adibas', 'adidas'], ['Adidos', 'adidas'], ['Addidas', 'adidas'], ['Adldas', 'adidas'], ['Abcids', 'adidas'], ['Nkie', 'NIKE'], ['Nlke', 'NIKE'], ['Nikee', 'NIKE'], ['Mike', 'NIKE'],
  ['Guccl', 'GUCCI'], ['Gucchi', 'GUCCI'], ['Guci', 'GUCCI'], ['Channel', 'CHANEL'], ['Chanell', 'CHANEL'], ['Louis Vuiton', 'LOUIS VUITTON'], ['Luis Vuitton', 'LOUIS VUITTON'], ['Louis Vitton', 'LOUIS VUITTON'],
  ['Supereme', 'Supreme'], ['Supremo', 'Supreme'], ['Suprem', 'Supreme'], ['The North Faca', 'THE NORTH FACE'], ['The Nouth Face', 'THE NORTH FACE'], ['North Fase', 'THE NORTH FACE'], ['Prado', 'PRADA'], ['Pradda', 'PRADA'],
  ['Dolce & Banana', 'DOLCE&GABBANA'], ['Calvin Klain', 'CK CALVIN KLEIN'], ['Tommy Hilfinger', 'TOMMY HILFIGER'], ['Ralph Loren', 'POLO RALPH LAUREN'], ['Versase', 'VERSACE'], ['Fendy', 'FENDI'], ['Balenciaca', 'BALENCIAGA'],
  ['Monclear', 'MONCLER'], ['Canada Gooze', 'CANADA GOOSE'], ['Stone Islend', 'STONE ISLAND'], ['Hermez', 'HERMES'], ['Burbery', 'BURBERRY'], ['Pumma', 'PUMA'], ['Rebook', 'Reebok'], ['Converce', 'CONVERSE'],
  ['Lacost', 'LACOSTE'], ['Champoin', 'Champion'], ['Patagona', 'Patagonia'], ['Arcteryks', "ARC'TERYX"], ['Off-Whiet', 'OFF-WHITE'], ['Diorr', 'DIOR'], ['Givenchi', 'GIVENCHY'], ['Valentimo', 'VALENTINO'],
];
for (const [fake, real] of FAKES) {
  const r = await resolve(fake);
  const sp = spellingOf(fake, r.brand);
  // 合格：ブランドとして扱わない、または「正式な表記と違う」と知らせる（読み違いの可能性も含めて）
  const pass = !r.brand || !!sp;
  add('2 偽物によくある表記', fake, `${real} と断定しない`, `${r.brand?.name ?? 'ブランドなし'}${sp ? `（表記違い→${sp}）` : ''}`, pass);
  // さらに、似ているブランド名を知らせられるか
  add('2 偽物によくある表記：似たブランドを知らせる', fake, real, sp ?? '-', sp === real);
}

// ---------------- 3. モデル名・カラーリング
const withModels = curated.filter((b) => modelsOf(b).length >= 8);
for (const b of shuffle(withModels).slice(0, 60)) {
  for (const m of shuffle(modelsOf(b).filter((x) => x.label.length >= 4)).slice(0, 4)) {
    const a = appraise(mk({ brand: b.name, model: m.label }));
    add('3 モデル名（そのまま）', `${b.name} / ${m.label}`, m.label, a.model?.label ?? '-', a.model?.label === m.label || !!a.model?.keys.some((k) => m.keys.includes(k)));
    if (m.aliases?.length) {
      const al = m.aliases[0];
      const a2 = appraise(mk({ brand: b.name, model: `${al} 古着` }));
      add('3 モデル名（別名＋余計な言葉）', `${b.name} / ${al} 古着`, m.label, a2.model?.label ?? '-', !!a2.model && a2.model.keys.some((k) => m.keys.includes(k) || k === norm(al)));
    }
  }
}
for (const b of curated.filter((x) => modelsOf(x).filter((m) => m.colors?.length).length >= 5)) {
  for (const m of shuffle(modelsOf(b).filter((x) => x.colors?.length && x.colors[0] !== 'マルチ')).slice(0, 14)) {
    const c = colorCandidates(b, m.colors!, null, 10);
    const top = c.filter((x) => x.score >= c[0].score - 0.001).map((x) => x.model.label);
    const base = (l: string) => l.replace(/\s*(19|20)\d{2}\b.*$/, '').trim();
    add('3 カラーリング（色だけで候補10件に出るか）', `${b.name} ${m.colors!.join('×')}`, m.label, c.slice(0, 3).map((x) => x.model.label).join(' / '), top.includes(m.label) || c.slice(0, 10).some((x) => x.model === m || (base(x.model.label) === base(m.label) && x.model.colors!.join() === m.colors!.join())));
  }
}

// ---------------- 4. ロゴ・マークの手がかり（ブランドが読めないときの候補）
for (const row of VISUAL_CUES) {
  const [head, keys] = row.split('|');
  const brand = head.split('>')[0];
  for (const k of keys.split('/').filter(Boolean).slice(0, 2)) {
    const text = rnd() < 0.5 ? `胸に${k}がある` : `左袖の${k}`;
    const hits = findCues([text]);
    const r = appraise(mk({ marks: [text] }));
    const look = lookAt(mk({ marks: [text] }), null, r.model);
    add('4 ロゴ・マークからブランド候補', text, brand, look.brandCandidates.map((h) => h.brand.name).join(' / ') || '-', hits.some((h) => h.brand.name === findBrand(brand)?.name));
  }
}

// ---------------- 5. ブランドが読めない古着・ジャンルもの（モデルやプリントの言葉からジャンルを推定できるか）
const GENRES = ['VINTAGE BAND TEE', 'VINTAGE MOVIE TEE', 'VINTAGE ANIME TEE', 'VINTAGE CHARACTER TEE', 'VINTAGE SPORTS TEAM', 'U.S. MILITARY', 'KIMONO', 'VINTAGE HAWAIIAN', 'SOUVENIR JACKET'];
for (const g of GENRES) {
  const b = findBrand(g)!;
  for (const m of shuffle(modelsOf(b).filter((x) => x.label.length >= 4)).slice(0, 20)) {
    const text = m.label;
    const a = appraise(mk({ brand: null, model: text }));
    add('5 ブランドなし：ジャンルの推定', text, g, a.brand?.name ?? '-', a.brand?.name === b.name);
  }
}

// ---------------- 6. 偽物が多いブランド：確認ポイントが出るか・本物と言わないか
const risky = curated.filter((b) => b.risk === 'H' || b.risk === 'M');
for (const b of risky) {
  const a = appraise(mk({ brand: b.name, category: 'ジャケット', tags: { jpLabel: false, madeIn: 'MADE IN CHINA', codes: [] } }));
  add('6 偽物が多いブランド：確認ポイント', b.name, '確認ポイントあり', `risk ${a.auth.risk} / 項目 ${a.auth.checks.length} / 専用 ${AUTH[b.name] ? 'あり' : 'なし'}`, a.auth.risk !== '' && a.auth.checks.length > 0);
}

// ---------------- 7. 提案：状態や相場とちぐはぐな提案が上位に来ないか
const lab = (id: string) => DEFECTS.find((d) => d.id === id)?.label ?? id;
for (const b of shuffle(curated.filter((x) => x.tier === 'luxury' || x.tier === 'designer')).slice(0, 60)) {
  const r = mk({ brand: b.name, category: pick(['ジャケット', 'コート', 'シャツ', 'ニット']) as string, grade: 'A' });
  const a = appraise(r);
  const top = rankProposals(r, a, 'taste', ['sell', 'repair', 'remake', 'give', 'collect'], lab).slice(0, 5);
  const bad = top.filter((p) => p.p.dest === 'remake' || p.p.dest === 'collect');
  add('7 提案：高い服の上位に切る・回収が来ない', b.name, '上位5件に remake/collect なし', bad.map((p) => p.p.id).join(',') || 'なし', a.center < 8000 || bad.length === 0);
}
for (const cat of ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート', 'その他']) {
  for (let i = 0; i < 6; i++) {
    const r = mk({ category: cat, damages: ['全体の汚れ', 'カビ'], collect: { dirty: true } });
    const a = appraise(r);
    const top = rankProposals(r, a, 'damaged', ['collect', 'remake', 'repair', 'give', 'sell'], lab).slice(0, 5);
    const bad = top.filter((p) => p.p.dest === 'sell' || p.p.dest === 'give');
    add('7 提案：汚れ・カビの服の上位に売る・譲るが来ない', cat, 'なし', bad.map((p) => p.p.id).join(',') || 'なし', bad.length === 0);
  }
}

// ---------------- 集計
const groups = [...new Set(cases.map((c) => c.group))];
const lines = groups.map((g) => {
  const cs = cases.filter((c) => c.group === g);
  const ok = cs.filter((c) => c.pass).length;
  return { group: g, total: cs.length, pass: ok, rate: Math.round((ok / cs.length) * 1000) / 10 };
});
mkdirSync('data/test-results', { recursive: true });
writeFileSync(process.argv[2] ?? 'data/test-results/logic-eval.json', JSON.stringify({ at: new Date().toISOString(), total: cases.length, summary: lines, failures: cases.filter((c) => !c.pass) }, null, 1));
console.log('total', cases.length, 'pass', cases.filter((c) => c.pass).length);
for (const l of lines) console.log(`${l.rate.toString().padStart(5)}%  ${l.pass}/${l.total}  ${l.group}`);
