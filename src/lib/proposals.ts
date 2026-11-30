// 服ごとに合う提案を選ぶ。写真の判定結果とアプリの査定（ブランド・状態・相場・年代）から服の特徴を出し、
// 提案カタログ（data/proposals）の条件と照らし合わせて点数をつける。AI は使わない。
import { allProposals, type Cond, type Proposal } from '../data/proposals';
import { DESTINATIONS } from '../data/destinations';
import { DEFECTS } from '../data/appraisal/conditions';
import type { Appraisal } from './appraise';
import type { AnalysisResult, Area, DestinationId, Reason } from '../types';

const has = (text: string, re: RegExp) => re.test(text);

/** 服の特徴（key:value の集まり） */
export function traitsOf(result: AnalysisResult, a: Appraisal, reason: Reason | null, area: Area | null = null, now = new Date()): Map<string, Set<string>> {
  const t = new Map<string, Set<string>>();
  const add = (k: string, v: string) => (t.get(k) ?? t.set(k, new Set()).get(k)!).add(v);
  const { item, collect } = result;
  add('c', item.category);
  if (reason) add('r', reason);
  add('g', a.grade);
  for (const h of a.condition.hits) if (h.defect) add('d', h.defect.id);

  const mat = [item.material, collect.material, item.model].filter(Boolean).join(' ').toLowerCase();
  if (has(mat, /綿|コットン|cotton/)) add('m', '綿');
  if (has(mat, /ウール|wool|カシミ|アンゴラ|モヘア|アルパカ|ラム/)) add('m', 'ウール');
  if (has(mat, /ポリエステル|ナイロン|アクリル|ポリウレタン|polyester|nylon|acryl/) || collect.synthetic) add('m', '化繊');
  if (has(mat, /デニム|denim|ジーンズ|ジーパン/) || a.brand?.tier === 'denim') add('m', 'デニム');
  if (has(mat, /麻|リネン|ラミー|linen/)) add('m', '麻');
  if (has(mat, /絹|シルク|silk/)) add('m', '絹');
  if (has(mat, /革|レザー|leather|スエード|合皮/) || collect.leather) add('m', '革');
  if (has(mat, /ダウン|中綿|down|フェザー/) || collect.padded) add('m', 'ダウン');
  if (has(mat, /フリース|fleece|ボア/)) add('m', 'フリース');

  for (const k of ['padded', 'leather', 'knit', 'synthetic', 'uniform', 'underwear', 'dirty', 'wet', 'torn'] as const) if (collect[k]) add('f', k);
  if (a.brand) {
    add('t', a.brand.tier);
    add('b', a.brand.name);
    add('x', 'branded');
  } else add('x', 'nobrand');

  const c = a.center;
  add('v', c >= 8000 ? 'high' : c >= 2500 ? 'mid' : c >= 1000 ? 'low' : 'verylow');
  if (c < 2500) add('v', 'low'); // 「安め」は low でまとめて当たるように
  if (!a.store.ng && a.store.max > 100) add('x', 'storeok');

  const size = (item.size ?? '').toLowerCase();
  if (a.brand?.tier === 'kids' || a.brand?.tier === 'kidsfast' || /^(50|60|70|80|90|95|100|110|120|130|140|150|160)(cm)?$/.test(size.trim()) || /キッズ|ベビー|kids|子ども|子供/.test(size + (item.model ?? ''))) add('x', 'kids');
  const genre = a.brand?.name ?? '';
  if ((a.era.from && a.era.from < 2000) || /^VINTAGE|MILITARY|SOUVENIR/.test(genre) || result.tags?.stitch === 'single' || /USA製|ヴィンテージ|ビンテージ|vintage/i.test(item.model ?? '')) add('x', 'vintage');
  if (genre === 'KIMONO') add('x', 'kimono');
  if (/TEE$|SPORTS TEAM|COLLEGE/.test(genre) || item.pattern === '写真・イラスト') add('x', 'print');
  if (a.grade === 'A' && a.condition.hits.length === 0) add('x', 'unused');
  if (a.condition.hits.length === 0) add('x', 'nodamage');
  add('x', a.grade === 'A' || a.grade === 'B' ? 'good' : 'bad');
  const colors = item.colors ?? [];
  if (colors[0] === '白' || colors[0] === 'ベージュ' || colors[0] === '水色' || colors[0] === 'ピンク' || colors[0] === '黄') add('x', 'light');
  if (colors[0] === '黒' || colors[0] === '紺') add('x', 'dark');
  if (a.model) add('p', a.model.label);
  if (area?.city) add('a', area.city);
  if (area?.pref) add('a', area.pref);
  const m = now.getMonth() + 1;
  add('x', m >= 9 || m <= 2 ? 'cold' : 'warm');
  return t;
}

const hit = (t: Map<string, Set<string>>, c: Cond) => {
  const s = t.get(c.key);
  return !!s && c.values.some((v) => s.has(v));
};

/** 条件の重み（具体的な条件ほど重い）。候補が多い条件は少し軽くする */
const W: Record<string, number> = { p: 12, b: 10, a: 4, d: 7, t: 6, r: 5, m: 5, f: 5, x: 3, c: 3, v: 3, g: 2 };
const X_STRONG = new Set(['kimono', 'kids', 'vintage', 'print', 'unused']);
function weight(c: Cond): number {
  const w = c.key === 'x' && c.values.some((v) => X_STRONG.has(v)) ? 7 : W[c.key] ?? 3;
  return w / (1 + 0.15 * (c.values.length - 1));
}
/** 重い傷み（傷みの辞書で D の区分） */
const SEVERE = new Set(DEFECTS.filter((d) => d.grade === 'D').map((d) => d.id));
/** 服の見た目や価値を変える・下げる「直す」の提案（相場が高い服では後ろに） */
const ALTERS = new Set([
  'embroider-design', 'stencil', 'dye-home', 'dye-black', 'dye-indigo', 'shoulder-pad', 'roomwear', 'workwear', 'sportswear', 'camp-wear',
  'kids-play', 'uniform-to-home', 'rain-day', 'travel-wear', 'oversize', 'layer-small',
]);
const REASON_BOOST: Record<string, Partial<Record<DestinationId, number>>> = {
  damaged: { repair: 2, remake: 1 },
  size: { repair: 2, give: 1 },
  taste: { sell: 1, give: 1, remake: 1 },
  attached: { repair: 2, remake: 2, sell: -3, collect: -4 },
};

/** 条件の言葉を、利用者向けの「合う理由」にする */
const REASON_LABEL: Record<string, string> = { size: 'サイズが合わない', damaged: '傷んだ', taste: '好みが変わった', attached: '思い入れがある' };
const MAT_LABEL: Record<string, string> = { 綿: '綿', ウール: 'ウール', 化繊: '化学繊維', デニム: 'デニム', 麻: '麻', 絹: 'シルク', 革: '革', ダウン: 'ダウン・中綿', フリース: 'フリース' };
const FLAG_LABEL: Record<string, string> = { padded: 'ダウン・中綿', leather: '革', knit: 'ニット', synthetic: '化学繊維', uniform: '制服・作業着', underwear: '下着類', dirty: '汚れ', wet: '濡れ', torn: '破れ' };
const X_LABEL: Record<string, string> = {
  kids: '子ども服', vintage: '古いもの（ヴィンテージ）', kimono: '着物', print: 'プリント・チームもの', branded: 'ブランドが分かる', nobrand: 'ノーブランド',
  unused: '新品に近い', good: '状態が良い', bad: '傷みがある', light: '明るい色', dark: '濃い色', cold: '寒い季節', warm: '暖かい季節', storeok: '店頭で値段がつく', nodamage: '傷みなし',
};
const V_LABEL: Record<string, string> = { high: '相場が高め', mid: '相場がそこそこ', low: '相場が安め', verylow: 'ほぼ値段がつかない' };
const TIER_LABEL: Record<string, string> = {
  luxury: 'ラグジュアリー', designer: 'デザイナーズ', street: 'ストリート', outdoor: 'アウトドア', sports: 'スポーツ', golf: 'ゴルフ', trad: 'アメカジ・トラッド', denim: 'デニム',
  work: 'ワーク', select: 'セレクト', dept: '百貨店ブランド', casual: 'カジュアル', suit: 'スーツ', fast: 'ファストファッション', kids: '子ども服', kidsfast: '子ども服',
};

function label(c: Cond, t: Map<string, Set<string>>, defectLabel: (id: string) => string): string | null {
  const v = c.values.find((x) => t.get(c.key)?.has(x));
  if (!v) return null;
  switch (c.key) {
    case 'c': return v;
    case 'r': return REASON_LABEL[v] ?? null;
    case 'g': return `状態${v}`;
    case 'd': return defectLabel(v);
    case 'm': return MAT_LABEL[v] ?? v;
    case 'f': return FLAG_LABEL[v] ?? null;
    case 'x': return X_LABEL[v] ?? null;
    case 'v': return V_LABEL[v] ?? null;
    case 't': return TIER_LABEL[v] ?? null;
    case 'b': return v;
    case 'a': return `${v}にお住まい`;
    case 'p': return v;
    default: return null;
  }
}

export interface RankedProposal {
  p: Proposal;
  score: number;
  /** 合う理由（短い言葉） */
  why: string[];
}

/** すべての提案から、この服に合うものを点数の順に並べる */
export function rankProposals(
  result: AnalysisResult,
  a: Appraisal,
  reason: Reason | null,
  ranking: DestinationId[],
  defectLabel: (id: string) => string,
  area: Area | null = null,
): RankedProposal[] {
  const t = traitsOf(result, a, reason, area);
  const prior = (d: DestinationId) => [6, 4, 2.5, 1.5, 1][ranking.indexOf(d)] ?? 0;
  const high = a.center >= 8000 && reason !== 'attached';
  const veryLow = t.get('v')?.has('verylow');
  const unclean = t.get('f')?.has('dirty') || t.get('f')?.has('wet') || t.get('d')?.has('mold');
  const out: RankedProposal[] = [];
  for (const p of allProposals()) {
    if (p.not.some((c) => hit(t, c))) continue;
    if (!p.need.every((c) => hit(t, c))) continue;
    const likes = p.like.filter((c) => hit(t, c));
    // 条件が具体的なほど（ブランド名・傷み・着物などに当てはまるほど）その服に向いた提案とみなす
    let score = 10 + p.need.reduce((s, c) => s + weight(c), 0) + likes.reduce((s, c) => s + weight(c) * 0.5, 0) + prior(p.dest);
    // 重い傷み（穴・破れ・カビなど）に合う提案を、軽い傷みの提案より前に
    for (const c of [...p.need, ...likes]) if (c.key === 'd' && c.values.some((v) => t.get('d')?.has(v) && SEVERE.has(v))) score += 2.5;
    const needs = (k: string, v: string[]) => p.need.some((c) => c.key === k && c.values.some((x) => v.includes(x)));
    // フリマ・骨董市の会場（地域に合わせて出す）
    const venue = p.id.startsWith('venue-');
    // 相場が高い服は、切る・染める・作業着にするなど価値を下げる提案を後ろに、売る提案を前に
    if (high) {
      if (venue) score -= 12; // 高い服はフリマより、査定のある売り方へ
      else if (p.dest === 'remake' || ALTERS.has(p.id)) score -= 10;
      else if (p.dest === 'collect') score -= 10;
      else if (p.dest === 'give') score -= 8;
      else if (p.dest === 'sell') score += 4;
    }
    // ほぼ値段がつかない服は、まとめ売り・量り売り以外の「売る」を後ろに
    if (veryLow && p.dest === 'sell' && !venue && !needs('v', ['verylow', 'low'])) score -= 5;
    // 汚れ・濡れ・カビがある服は、売る・譲るを後ろに（それ用の提案は除く）
    if (unclean && (p.dest === 'sell' || p.dest === 'give') && !needs('f', ['dirty', 'wet'])) score -= 12;
    // 海外でしか使えない公式の下取りは後ろに
    if (p.id.startsWith('svc-resale-abroad-')) score -= 8;
    // 手放す理由に合う行き先を少し前に
    score += REASON_BOOST[reason ?? '']?.[p.dest] ?? 0;
    const why = [...p.need, ...likes]
      .map((c) => label(c, t, defectLabel))
      .filter((x): x is string => !!x)
      .filter((x, i, arr) => arr.indexOf(x) === i)
      .slice(0, 3);
    out.push({ p, score, why });
  }
  out.sort((x, y) => y.score - x.score || x.p.effort - y.p.effort);
  // 会場は同じ地域にたくさんあるので、上位に出すのは2か所まで（残りは後ろにまとめる）
  let venues = 0;
  const head: RankedProposal[] = [];
  const tail: RankedProposal[] = [];
  for (const r of out) (r.p.id.startsWith('venue-') && ++venues > 2 ? tail : head).push(r);
  return [...head, ...tail];
}

/** 上位から、行き先が偏らないように選ぶ（同じ行き先は最初は perDest 件まで） */
export function pickVaried(list: RankedProposal[], n: number, perDest = 3): RankedProposal[] {
  const picked: RankedProposal[] = [];
  const count = new Map<DestinationId, number>();
  for (const r of list) {
    if (picked.length >= n) break;
    if ((count.get(r.p.dest) ?? 0) >= perDest) continue;
    picked.push(r);
    count.set(r.p.dest, (count.get(r.p.dest) ?? 0) + 1);
  }
  for (const r of list) {
    if (picked.length >= n) break;
    if (!picked.includes(r)) picked.push(r);
  }
  return picked;
}

export const destLabel = (d: DestinationId) => DESTINATIONS[d].label;
