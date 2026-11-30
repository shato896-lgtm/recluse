// 分析サービスの入口。画面はここだけを呼ぶ。
// サーバーまたは利用者のAPIキーがあれば Gemini（写真の分析と文章の生成）、上限到達・未設定時は端末内画像読み取り×データベース判定へ自動切替。
import type { AnalysisInput, AnalysisResult, Reason } from '../../types';
import { mockAnalysisProvider } from './mockProvider';
import { geminiAnalysisProvider } from './geminiProvider';
import { ruleAnalyze, type ManualInput } from './ruleProvider';
import { normalizeResult } from './normalize';
import { applyAppraisal, appraise } from '../../lib/appraise';
import { SELL_SETTINGS } from '../../data/config';
import { DESTINATIONS } from '../../data/destinations';
import { calcSell } from '../../lib/decision';
import { ensureBrand } from '../../lib/brandDb';
import { analyzePhoto } from '../../lib/vision';
import { pxFromDataUrl } from '../../lib/vision/load';
import { damageTextOf, isSure } from '../../lib/vision/text';

export { fetchServerStatus, GeminiError } from './geminiProvider';

export const FORCE_DEMO = import.meta.env.VITE_ANALYSIS_PROVIDER === 'mock';

/** gemini=AIで判定 / demo=開発用のデモ / manual=端末内画像読み取りとアプリのデータだけで判定 */
export type AiMode = 'gemini' | 'demo' | 'manual';

export const aiMode = (serverAvailable: boolean, hasUserKey = false): AiMode =>
  !FORCE_DEMO && (serverAvailable || hasUserKey) ? 'gemini' : FORCE_DEMO ? 'demo' : 'manual';

/** 同じ写真・同じ理由の判定はAIに送り直さない（無料枠の回数を節約） */
const cache = new Map<string, AnalysisResult>();
function keyOf(input: AnalysisInput): string {
  let h = 0x811c9dc5;
  const s = [input.photos.whole, input.photos.tag, input.photos.damage, input.reason].join('|');
  for (let i = 0; i < s.length; i += 7) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return `${s.length}:${(h >>> 0).toString(36)}`;
}

/**
 * AI（トークン上限・通信不可・未設定）を使わず、端末内の画像解析（色・形・柄・穴やシミ）と
 * 内蔵データベース（7,654ブランド・傷みの辞書・提案カタログ）だけで自動判定する
 */
export async function autoDatabaseAnalyze(input: AnalysisInput): Promise<AnalysisResult> {
  const read = async (url: string | null, closeUp: boolean) => {
    if (!url) return null;
    try {
      return analyzePhoto(await pxFromDataUrl(url), { closeUp });
    } catch {
      return null;
    }
  };
  const [whole, damage] = await Promise.all([read(input.photos.whole, false), read(input.photos.damage, true)]);
  const sureDamages = [
    ...(whole?.defects ?? []).filter(isSure).map((d) => damageTextOf(d, false)),
    ...(damage?.defects ?? []).filter(isSure).map((d) => damageTextOf(d, true)),
  ].filter((t, i, arr) => arr.findIndex((x) => x.split('（')[0] === t.split('（')[0]) === i);

  const manual: ManualInput = {
    category: whole?.category?.id ?? 'その他',
    brand: null,
    model: null,
    material: null,
    size: null,
    color: whole?.colors?.length ? whole.colors.join('×') : null,
    colors: whole?.colors ?? [],
    pattern: whole?.pattern ?? null,
    marks: [],
    damages: sureDamages,
    unused: false,
    underwear: false,
    uniform: false,
    wet: false,
  };
  return ruleAnalyze(manual, input.reason);
}

/** データベース判定モードで「この服について」を修正したとき、おすすめ行き先・理由・相場をすべてデータベースから再計算する */
export function recomputeDatabaseResult(r: AnalysisResult, reason: Reason | null): AnalysisResult {
  if (!reason) return applyAppraisal(r);
  const manual: ManualInput = {
    category: r.item.category,
    brand: r.item.brand,
    model: r.item.model ?? null,
    material: r.item.material,
    size: r.item.size,
    color: r.item.color,
    colors: r.item.colors ?? [],
    pattern: r.item.pattern ?? null,
    marks: r.item.marks ?? [],
    damages: r.condition.damages,
    unused: r.condition.grade === 'A' && r.condition.damages.length === 0,
    underwear: r.collect.underwear,
    uniform: r.collect.uniform,
    wet: r.collect.wet,
  };
  return ruleAnalyze(manual, reason);
}

const ALL_DESTS = ['sell', 'repair', 'remake', 'give', 'collect'] as const;

/**
 * AIサーチ（Gemini の視覚・需要推論）の結果に、データサーチ（7,654ブランドDB・傷み辞書・手数料送料計算・回収条件）を掛け合わせて
 * 明らかな矛盾（送料割れ赤字・衛生対象外・高価値ブランドの売り逃し等）を補正し、最適な提案に仕上げる
 */
function combineAiAndDataSearch(result: AnalysisResult, reason: Reason): AnalysisResult {
  const a = appraise(result);
  const sell = calcSell(result.price, SELL_SETTINGS);
  let rec = result.recommendation;
  let extraReason: string | null = null;

  // 1) 衛生面・重度ダメージのデータガード（下着類や状態Dは売る・譲るから回収・リメイクへ補正）
  if (result.collect.underwear && (rec === 'sell' || rec === 'give')) {
    rec = 'collect';
    extraReason = 'データ照合：下着・靴下・水着類は売る・譲るの対象外になりやすいため回収を優先しました';
  } else if (a.grade === 'D' && (rec === 'sell' || rec === 'give')) {
    rec = reason === 'attached' && !result.collect.dirty ? 'remake' : 'collect';
    extraReason = `データ照合：傷みの辞書で状態Dと判定されたため、${DESTINATIONS[rec].label}に補正しました`;
  }
  // 2) 送料・手数料割れの防止（AIが「売る」を選んでも、データ査定で手取りがほぼ残らない場合は譲る・回収へ補正）
  else if (rec === 'sell' && sell.net < 150) {
    rec = a.grade === 'A' || a.grade === 'B' ? 'give' : 'collect';
    extraReason = `データ照合：相場（${result.price.min.toLocaleString()}〜${result.price.max.toLocaleString()}円）から送料・手数料を引くと手取りが残りにくいため「${DESTINATIONS[rec].label}」を優先しました`;
  }
  // 3) 高価値ブランドの売り逃し防止（AIが譲る・回収を選んでも、7,654ブランドDBで高相場かつ状態良好なら売るへ補正）
  else if ((rec === 'give' || rec === 'collect') && reason !== 'attached' && (a.grade === 'A' || a.grade === 'B') && sell.net >= 2500) {
    rec = 'sell';
    extraReason = `データ照合：${a.brand ? `「${a.brand.name}」の` : ''}査定相場が高く十分な手取りが見込めるため「売る」を優先しました`;
  }

  if (rec === result.recommendation) return result;

  const prevRec = result.recommendation;
  const keptAlts = result.alternatives.filter((x) => x.destination !== rec && x.destination !== prevRec);
  const alternatives = [
    { destination: prevRec, whyNot: extraReason ?? 'データベースの相場・状態基準に照らして次点としました' },
    ...keptAlts,
  ];
  for (const d of ALL_DESTS) {
    if (d !== rec && !alternatives.some((x) => x.destination === d)) {
      alternatives.push({ destination: d, whyNot: 'ほかの行き先のほうが条件に合っています' });
    }
  }
  const reasons = extraReason ? [extraReason, ...result.reasons].slice(0, 3) : result.reasons;
  return { ...result, recommendation: rec, reasons, alternatives: alternatives.slice(0, 4) };
}

export async function analyzeClothing(input: AnalysisInput, mode: AiMode): Promise<AnalysisResult> {
  if (!input.photos.whole) throw new Error('全体の写真が必要です');
  if (mode === 'manual') return autoDatabaseAnalyze(input);
  const key = keyOf(input);
  const hit = mode === 'gemini' ? cache.get(key) : undefined;
  if (hit) return combineAiAndDataSearch(applyAppraisal(hit), input.reason);
  const provider = mode === 'gemini' ? geminiAnalysisProvider : mockAnalysisProvider;
  // 状態と相場は、AIではなくアプリの査定データ（ブランド・傷みの辞書）で決め、AIサーチとデータサーチを統合して最終提案を決める
  const raw = normalizeResult(await provider.analyze(input));
  await ensureBrand(raw.item.brand);
  const result = combineAiAndDataSearch(applyAppraisal(raw), input.reason);
  if (mode === 'gemini') cache.set(key, result);
  return result;
}
