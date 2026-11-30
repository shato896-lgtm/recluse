// 売るかどうかの計算・おすすめの最終決定・回収基準の判定（すべてコード側で行う）。
import type { AnalysisResult, Area, DestinationId, SellSettings } from '../types';
import { COLLECTION_SITES, RULE_LABEL, type CollectionSite } from '../data/collectionSites';

export interface SellCalc {
  median: number;
  fee: number;
  net: number; // 手取り
  minutes: number;
  hourly: number; // 時給換算
  worthIt: boolean;
}

export function calcSell(price: AnalysisResult['price'], s: SellSettings): SellCalc {
  const median = Math.round((price.min + price.max) / 2);
  const fee = Math.round(median * s.feeRate);
  const net = median - fee - s.shipping;
  const hours = s.listingMinutes / 60;
  const hourly = hours > 0 ? Math.round(net / hours) : 0;
  return { median, fee, net, minutes: s.listingMinutes, hourly, worthIt: hourly >= s.minWage };
}

export interface Decision {
  recommended: DestinationId;
  ranking: DestinationId[]; // おすすめ → 残り
  overrideMessage: string | null;
}

/** AI（またはルール判定）が選んだ行き先をそのまま第1候補として返す */
export function decide(result: AnalysisResult, _s?: SellSettings): Decision {
  const ranking = [result.recommendation, ...result.alternatives.map((a) => a.destination)];
  return { recommended: ranking[0], ranking, overrideMessage: null };
}

export type JudgeState = 'ok' | 'ng' | 'check';

export interface CollectJudge {
  site: CollectionSite;
  state: JudgeState;
  problems: string[];
}

function brandMatches(brand: string, list: string[]) {
  const b = brand.toLowerCase();
  return list.some((x) => b.includes(x.toLowerCase()) || x.toLowerCase().includes(b));
}

/** 回収先ごとに、この服を出せるかを判定する */
export function judgeSite(result: AnalysisResult, site: CollectionSite): CollectJudge {
  const problems: string[] = [];
  let state: JudgeState = 'ok';
  for (const r of site.rules) {
    if (result.collect[r]) problems.push(`${RULE_LABEL[r]}があるため出せません`);
  }
  if (site.brandOnly) {
    if (!result.item.brand) {
      state = 'check';
      problems.push(`${site.org}の製品のみ対象。ブランドを読み取れなかったので確認してください`);
    } else if (!brandMatches(result.item.brand, site.brandOnly)) {
      problems.push(`${site.org}の製品のみ対象です（この服：${result.item.brand}）`);
    }
  }
  if (problems.length && state !== 'check') state = 'ng';
  if (state === 'check' && problems.length > 1) state = 'ng';
  if (state === 'ok' && site.campaign) {
    state = 'check';
    problems.push('キャンペーン期間のみ受付。開催中か公式で確認してください');
  }
  return { site, state, problems };
}

const ORDER: Record<JudgeState, number> = { ok: 0, check: 1, ng: 2 };

/** エリアの自治体 → 宅配 → 店頭 の順に、出せるものを上にして返す */
export function judgeCollection(result: AnalysisResult, area: Area | null): CollectJudge[] {
  const sites = COLLECTION_SITES.filter((s) => {
    if (s.kind !== 'city') return true;
    if (!area) return false;
    return s.pref === area.pref && (!area.city || s.city === area.city);
  });
  const kindOrder = { city: 0, mail: 1, store: 2 } as const;
  return sites
    .map((s) => judgeSite(result, s))
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || kindOrder[a.site.kind] - kindOrder[b.site.kind]);
}
