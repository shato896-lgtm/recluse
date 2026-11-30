// 写真の読み取りテスト（描いた服・1,500回）。AIは使わない。画像は作ってその場で読むだけで、保存しない。
//   A：品番の分かる商品（Levi's 501・ヌプシなど）… 服の形と色を描き、傷みを足し、品番を文字で入れて
//      「商品を当てる・種類・色・傷み・提案の上位3件」を確かめる（ブランドあり／品番だけ）。アップの写真の毛玉も
//   B：カラーリングの分かる商品（Starter のジャケット・チームのユニフォーム）… その配色で描き、ブランドだけ入れて
//      写真の色から商品の候補を出せるか（候補の何番目に出るか）を確かめる
// 使い方：esbuild で束ねて node で実行。結果は data/test-results/vision-synth.json（文字だけ）
import { writeFileSync, mkdirSync } from 'node:fs';
import { BRANDS, modelsOf, type Brand, type ModelInfo } from '../../src/lib/appraise';
import { colorScore } from '../../src/lib/look';
import { closeUpOf, inject, render, rng, type InjectId } from './vision-synth';
import { defectHit, runPipeline } from './vision-pipeline';
import type { ColorId, GarmentCategory, PatternId, Reason } from '../../src/types';

const r = rng(20261118);
const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
const GARMENT: GarmentCategory[] = ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート'];

// 品番のある服（靴・サングラス・帽子などを除く）
const coded: { b: Brand; m: ModelInfo; cat: GarmentCategory }[] = [];
// カラーリングのある服
const colored: { b: Brand; m: ModelInfo; cat: GarmentCategory }[] = [];
for (const b of BRANDS)
  for (const m of modelsOf(b)) {
    if (m.code && GARMENT.includes(m.category as GarmentCategory)) coded.push({ b, m, cat: m.category as GarmentCategory });
    if (m.colors?.length && (b.name === 'Starter' || b.name === 'VINTAGE SPORTS TEAM')) colored.push({ b, m, cat: b.name === 'Starter' ? 'ジャケット' : 'Tシャツ' });
  }

/** ブランドらしい色（描く色） */
function colorFor(b: Brand, cat: GarmentCategory): ColorId[] {
  const n = b.name;
  if (/Levi|Lee|Wrangler/.test(n)) return [pick(['紺', '青', '紺', '黒'] as const)];
  if (/NORTH FACE/.test(n)) return [pick(['黒', '赤', '紺', '黄', 'カーキ'] as const)];
  if (/Patagonia/.test(n)) return [pick(['紺', '緑', 'ベージュ', '赤'] as const)];
  if (/SCHOTT/.test(n)) return [cat === 'コート' ? '紺' : '黒'];
  if (/Carhartt/.test(n)) return [pick(cat === 'Tシャツ' ? (['白', '黒', 'グレー', '紺'] as const) : (['茶', '黒', 'ベージュ'] as const))];
  if (/Dickies/.test(n)) return [pick(['ベージュ', '黒', '紺', 'グレー'] as const)];
  return [pick(['白', '紺', '黒', '緑', 'グレー'] as const)];
}

const REASONS: Reason[] = ['damaged', 'size', 'taste', 'attached'];
interface Row {
  part: string;
  kind: string;
  truth: { brand: string; product: string; code?: string; category: GarmentCategory; colors: ColorId[]; pattern: PatternId | null; defect: string | null; brandGiven?: boolean };
  got: Record<string, unknown>;
  ok: Record<string, boolean | number | null>;
}
const rows: Row[] = [];
const t0 = Date.now();

// ---------------- A：品番（650回）＋ アップの毛玉（100回）
const DEF: (InjectId | null)[] = [null, 'hole', 'stain', null, 'fade', 'tear', null, 'yellow'];
for (let k = 0; k < 650; k++) {
  const { b, m, cat } = coded[k % coded.length];
  const colors = colorFor(b, cat);
  let defect = DEF[k % DEF.length];
  if (defect === 'yellow' && colors[0] !== '白') defect = null;
  const sc = render(r, cat, colors, '無地');
  const inj = defect ? inject(r, sc, defect) : null;
  const px = inj ? inj.px : sc.px;
  const brandGiven = k % 2 === 0;
  const code = m.code!.split(' / ')[0];
  const reason = defect ? 'damaged' : pick(REASONS);
  const out = runPipeline(px, { brand: brandGiven ? b.name : null, model: code, reason });
  const dh = defect ? defectHit(out.vision, defect, inj!.inj.box) : null;
  const fp = !defect ? out.vision.defects.filter((d) => d.conf >= 0.5).map((d) => d.id) : [];
  const top3Defect = defect && dh?.hit ? out.top3.some((t) => t.defects.some((x) => (defect === 'tear' ? ['tear', 'hole'] : defect === 'yellow' ? ['yellow', 'stain'] : [defect]).includes(x)) || t.dest === 'repair') : null;
  rows.push({
    part: 'A', kind: '品番', truth: { brand: b.name, product: m.label, code, category: cat, colors, pattern: '無地', defect, brandGiven },
    got: { brand: out.brand, product: out.model, category: out.vision.category?.id ?? null, colors: out.vision.colors, pattern: out.vision.pattern, defects: out.vision.defects.map((d) => `${d.id}:${d.conf.toFixed(2)}`), grade: out.grade, center: out.center, top3: out.top3.map((t) => `${t.dest}:${t.id}`), ms: out.vision.ms },
    ok: {
      product: out.model === m.label,
      brand: out.brand === b.name,
      category: out.vision.category?.id === cat,
      color: out.vision.colors[0] === colors[0],
      defect: dh ? dh.hit : null,
      defectPlace: dh ? dh.place : null,
      falseAlarm: !defect ? fp.length > 0 : null,
      top3Defect,
      top3Product: !defect && out.model === m.label ? out.top3.some((t) => /^(product|brand)-/.test(t.id)) : null,
    },
  });
}
for (let k = 0; k < 100; k++) {
  const { b, m, cat } = coded[(k * 7) % coded.length];
  const colors = colorFor(b, cat);
  const pills = k % 2 === 0;
  const sc = render(r, cat === 'パンツ' ? 'ニット' : cat, colors, '無地');
  const cu = closeUpOf(r, sc, pills);
  const out = runPipeline(sc.px, { brand: b.name, model: m.code!.split(' / ')[0], reason: 'damaged', damagePx: cu });
  const dh = pills ? defectHit(out.damage, 'pill', null) : null;
  rows.push({
    part: 'A', kind: 'アップ（毛玉）', truth: { brand: b.name, product: m.label, category: cat, colors, pattern: '無地', defect: pills ? 'pill' : null },
    got: { damageDefects: out.damage?.defects.map((d) => `${d.id}:${d.conf.toFixed(2)}`), top3: out.top3.map((t) => `${t.dest}:${t.id}`) },
    ok: { defect: dh ? dh.hit : null, falseAlarm: !pills ? (out.damage?.defects.filter((d) => d.conf >= 0.5).length ?? 0) > 0 : null, top3Defect: pills && dh?.hit ? out.top3.some((t) => t.defects.includes('pill') || t.dest === 'repair') : null },
  });
}

// ---------------- B：カラーリング（750回）
for (let k = 0; k < 750; k++) {
  const { b, m, cat } = colored[Math.floor(r() * colored.length)];
  const colors = (m.colors ?? []).slice(0, 3) as ColorId[];
  const pattern: PatternId = colors.length >= 2 ? '切り替え' : '無地';
  const sc = render(r, cat, colors, pattern);
  const out = runPipeline(sc.px, { brand: b.name, model: null, reason: pick(REASONS) });
  const rank = out.colorRank(m.label);
  // 色だけでは同じ配色の商品が多い（チームの赤・白など）。本当の商品と同じくらい色が合う商品が何件あるか
  const mine = colorScore(out.vision.colors, colors);
  const tie = modelsOf(b).filter((x) => x.colors?.length && colorScore(out.vision.colors, x.colors) >= mine - 1e-9).length;
  rows.push({
    part: 'B', kind: 'カラーリング', truth: { brand: b.name, product: m.label, category: cat, colors, pattern, defect: null },
    got: { colors: out.vision.colors, pattern: out.vision.pattern, category: out.vision.category?.id ?? null, rank, top3: out.top3.map((t) => `${t.dest}:${t.id}`) },
    ok: {
      color: out.vision.colors[0] === colors[0],
      colorsAll: colors.every((c) => out.vision.colors.includes(c)),
      category: out.vision.category?.id === cat,
      top1: rank === 1,
      top5: rank >= 1 && rank <= 5,
      top10: rank >= 1 && rank <= 10,
      inGroup: mine >= 0.55,
      tie,
      falseAlarm: out.vision.defects.filter((d) => d.conf >= 0.5).length > 0,
    },
  });
}

// ---------------- まとめ
const rate = (xs: Row[], k: string) => {
  const v = xs.map((x) => x.ok[k]).filter((x) => x !== null && x !== undefined);
  const yes = v.filter(Boolean).length;
  return v.length ? `${((yes / v.length) * 100).toFixed(1)}% (${yes}/${v.length})` : '-';
};
const A = rows.filter((x) => x.part === 'A' && x.kind === '品番');
const AU = rows.filter((x) => x.kind === 'アップ（毛玉）');
const B = rows.filter((x) => x.part === 'B');
const lines: string[] = [];
lines.push(`total ${rows.length} runs, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
lines.push(`A 品番 ${A.length}: 商品 ${rate(A, 'product')} / ブランドあり ${rate(A.filter((x) => x.truth.brandGiven), 'product')} / 品番だけ ${rate(A.filter((x) => !x.truth.brandGiven), 'product')}`);
lines.push(`  ブランド ${rate(A, 'brand')} / 種類（形から） ${rate(A, 'category')} / 主な色 ${rate(A, 'color')}`);
for (const d of ['hole', 'tear', 'stain', 'fade', 'yellow']) {
  const xs = A.filter((x) => x.truth.defect === d);
  lines.push(`  傷み ${d} ${xs.length}: 見つけた ${rate(xs, 'defect')} / 場所も合う ${rate(xs, 'defectPlace')} / 提案の上位3件に直し方 ${rate(xs, 'top3Defect')}`);
}
lines.push(`  傷みなし ${A.filter((x) => !x.truth.defect).length}: 誤って傷みあり ${rate(A, 'falseAlarm')} / 上位3件に商品・ブランドの提案 ${rate(A, 'top3Product')}`);
for (const c of GARMENT) {
  const xs = A.filter((x) => x.truth.category === c);
  if (xs.length) lines.push(`  種類 ${c} ${xs.length}: ${rate(xs, 'category')}`);
}
lines.push(`A アップ ${AU.length}: 毛玉を見つけた ${rate(AU, 'defect')} / 毛玉なしで誤検出 ${rate(AU, 'falseAlarm')} / 上位3件に直し方 ${rate(AU, 'top3Defect')}`);
const ties = B.filter((x) => x.ok.inGroup).map((x) => Number(x.ok.tie)).sort((p, q) => p - q);
lines.push(`B カラーリング ${B.length}: 主な色 ${rate(B, 'color')} / 色がすべて ${rate(B, 'colorsAll')} / 本当の商品が「色が合う候補」に入る ${rate(B, 'inGroup')}（同じくらい色が合う商品の数の中央値 ${ties[Math.floor(ties.length / 2)] ?? '-'}件）`);
lines.push(`  画面に出す候補5件の中に入る ${rate(B, 'top5')} / 1位 ${rate(B, 'top1')} / 誤って傷みあり ${rate(B, 'falseAlarm')}`);
for (const bn of ['Starter', 'VINTAGE SPORTS TEAM']) {
  const xs = B.filter((x) => x.truth.brand === bn);
  const t = xs.filter((x) => x.ok.inGroup).map((x) => Number(x.ok.tie)).sort((p, q) => p - q);
  lines.push(`  ${bn} ${xs.length}: 色が合う候補に入る ${rate(xs, 'inGroup')}・同じくらい合う商品の中央値 ${t[Math.floor(t.length / 2)] ?? '-'}件・5件の中 ${rate(xs, 'top5')}`);
}
console.log(lines.join('\n'));
mkdirSync('data/test-results', { recursive: true });
writeFileSync('data/test-results/vision-synth.json', JSON.stringify({ summary: lines, rows }, null, 1));
