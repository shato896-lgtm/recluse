// AIを使わない判定。利用者が入力した内容と、アプリに組み込んだデータ（ブランド・傷みの辞書・記事）だけで
// 行き先・理由・直し方・リメイク案を決める。AIの回数制限に達したときや、AIが使えない環境でも同じ流れで使える。
import { SELL_SETTINGS } from '../../data/config';
import { reasonLabel } from '../../data/destinations';
import { matchGuides } from '../../data/guides';
import { GRADE_MARKET } from '../../data/appraisal/tiers';
import { applyAppraisal, appraise, estimate, findBrand, spellingNote } from '../../lib/appraise';
import { calcSell } from '../../lib/decision';
import type { AnalysisResult, CollectTraits, ColorId, DestinationId, GarmentCategory, PatternId, Reason } from '../../types';
import { colorsIn } from '../../data/appraisal/visual';

export interface ManualInput {
  category: GarmentCategory;
  brand: string | null;
  model: string | null;
  material: string | null;
  size: string | null;
  color: string | null;
  /** 見た目の色（面積の大きい順） */
  colors?: ColorId[];
  pattern?: PatternId | null;
  /** 見えるロゴ・マーク（自由に書いたもの） */
  marks?: string[];
  damages: string[];
  unused: boolean;
  underwear: boolean;
  uniform: boolean;
  wet: boolean;
}

export const MATERIALS = ['綿', 'ポリエステル', 'ウール', 'ナイロン', 'ダウン・中綿', 'レザー・合皮', 'デニム', 'リネン', 'フリース', 'シルク', 'その他'];

/** 家やお直し店で直せる傷み（傷みの辞書の id） */
const REPAIRABLE = new Set(['hole', 'tear', 'fray', 'button', 'zipper', 'snap', 'rib', 'lining', 'moth', 'burn', 'stain', 'yellow', 'sweat', 'collar', 'pill', 'snag', 'draw', 'thin', 'scuff', 'fade', 'downloss']);
/** 直せない・衛生面で次の人に渡しにくい傷み */
const SEVERE = new Set(['mold', 'smell', 'hydrolysis', 'felt', 'peel', 'stiff', 'ink', 'paint']);
const DIRTY = new Set(['stain', 'yellow', 'sweat', 'collar', 'dirt', 'ink', 'oil', 'paint', 'smell', 'mold', 'colortransfer']);
const TORN = new Set(['hole', 'tear', 'moth', 'burn']);

function traits(input: ManualInput, defectIds: Set<string>): CollectTraits {
  const m = input.material ?? '';
  return {
    dirty: [...defectIds].some((id) => DIRTY.has(id)),
    wet: input.wet || defectIds.has('wet'),
    torn: [...defectIds].some((id) => TORN.has(id)),
    padded: /ダウン|中綿/.test(m),
    leather: /レザー|合皮|革/.test(m),
    underwear: input.underwear,
    uniform: input.uniform,
    synthetic: /ポリエステル|ナイロン|フリース/.test(m),
    knit: input.category === 'ニット',
    material: input.material,
  };
}

const yen = (n: number) => `${Math.max(0, Math.round(n)).toLocaleString()}円`;

export function ruleAnalyze(input: ManualInput, reason: Reason): AnalysisResult {
  // 1) 入力から下書きを作り、状態と相場をアプリのデータで決める
  const draft: AnalysisResult = {
    // データにあるブランドなら正式な表記にそろえる
    item: {
      category: input.category,
      color: input.color ?? (input.colors?.length ? input.colors.join('×') : null),
      // データにあるブランドなら正式な表記にそろえる。ただし表記が正式なものと少し違うときは、警告を出せるよう入力のまま残す
      brand: spellingNote(input.brand, findBrand(input.brand)) ? input.brand : findBrand(input.brand)?.name ?? input.brand,
      material: input.material,
      size: input.size,
      model: input.model,
      colors: input.colors?.length ? input.colors : colorsIn(input.color).slice(0, 4),
      pattern: input.pattern ?? null,
      marks: input.marks ?? [],
    },
    tags: { jpLabel: null, holder: null, madeIn: null, codes: [] },
    condition: { grade: input.unused && input.damages.length === 0 ? 'A' : 'B', damages: input.damages },
    price: { min: 0, max: 0, basis: '' },
    recommendation: 'give',
    reasons: [],
    alternatives: [],
    repair: null,
    remake: [],
    collect: traits(input, new Set()),
  };
  const a = appraise(draft);
  const ids = new Set(a.condition.hits.map((h) => h.defect?.id).filter((x): x is string => !!x));
  draft.collect = traits(input, ids);
  const priced = applyAppraisal(draft);
  const grade = a.grade;
  const sell = calcSell(priced.price, SELL_SETTINGS);
  const fixable = a.condition.hits.filter((h) => h.defect && REPAIRABLE.has(h.defect.id));
  const severe = a.condition.hits.filter((h) => h.defect && SEVERE.has(h.defect.id));
  const kids = a.brand?.tier === 'kids' || a.brand?.tier === 'kidsfast';
  const remakeGuides = matchGuides('remake', input.category, input.damages, 2);
  const repairGuide = matchGuides('repair', input.category, input.damages, 1)[0];
  const goodMaterial = /綿|デニム|リネン|ウール|シルク|レザー/.test(input.material ?? '') || input.category === 'Tシャツ' || input.category === 'シャツ';

  // 2) 行き先ごとに点数をつける
  const s: Record<DestinationId, number> = { sell: 1, repair: 0, remake: 1, give: 0, collect: 2 };
  if (sell.worthIt && grade !== 'D' && !severe.length) s.sell = 6 + Math.min(4, sell.hourly / SELL_SETTINGS.minWage);
  else if (sell.worthIt) s.sell = 3;
  // 思い入れがある服は、まず手元に残す方法（直す・リメイク）を優先する
  if (reason === 'attached') s.sell -= 3;
  if (fixable.length) s.repair = (reason === 'damaged' ? 6 : 2) + (a.center >= 3000 ? 2 : 0) + (reason === 'attached' ? 3 : 0);
  if (reason === 'size' && ['パンツ', 'ジャケット', 'コート', 'シャツ'].includes(input.category)) s.repair = Math.max(s.repair, 3.5);
  s.remake = (reason === 'attached' ? 6.5 : reason === 'taste' ? 3 : 1) + (grade === 'C' || grade === 'D' ? 1 : 0) + (goodMaterial ? 1 : 0) - (severe.length ? 3 : 0);
  if ((grade === 'A' || grade === 'B') && !severe.length) s.give = sell.worthIt ? 3 : 5.5;
  else if (grade === 'C' && !severe.length) s.give = 2;
  if (kids) s.give += 1;
  if (grade === 'D' || severe.length) s.collect = 6;
  if (input.underwear) {
    s.sell = 0;
    s.give = 0;
    s.collect = Math.max(s.collect, 5);
  }
  const ranking = (Object.keys(s) as DestinationId[]).sort((x, y) => s[y] - s[x]);
  const rec = ranking[0];

  // 3) 理由（データから組み立てる。最大3つ）
  const brandText = a.brand ? `${a.brand.name}（${a.tier?.label}）` : 'ノーブランド';
  const fixNames = [...new Set(fixable.map((h) => h.defect!.label))].join('・');
  const severeNames = [...new Set(severe.map((h) => h.defect!.label))].join('・');
  const reasons: string[] = [];
  if (rec === 'sell') {
    reasons.push(`${brandText}の相場は${yen(priced.price.min)}〜${yen(priced.price.max)}（状態${grade}：${GRADE_MARKET[grade]}）`);
    reasons.push(`手数料と送料を引いた手取りは約${yen(Math.max(0, sell.net))}が見込めます`);
    if (a.model) reasons.push(`人気のモデル「${a.model.label}」は相場が上がりやすい`);
    else if (a.season.note) reasons.push(`いまは${a.season.note}です`);
  } else if (rec === 'repair') {
    if (fixNames) reasons.push(`${fixNames}は、家やお直し店で直せる傷みです`);
    if (reason === 'size') reasons.push('丈やウエストはお直し店で調整できます');
    if (reason === 'damaged') reasons.push('着なくなった理由が傷みなので、直せばまた着られます');
    const fixed = estimate(a.brand, input.category, 'B');
    if (fixed.center >= 1500) reasons.push(`直せば状態Bで${yen(fixed.min)}〜${yen(fixed.max)}の価値がある服です`);
  } else if (rec === 'remake') {
    if (reason === 'attached') reasons.push('思い入れのある服を、形を変えて手元に残せます');
    if (goodMaterial) reasons.push(`${input.material ?? input.category}は作り替えの材料に向いています`);
    if (remakeGuides.length) reasons.push(`「${remakeGuides[0].title}」など、記事に作り方があります`);
  } else if (rec === 'give') {
    reasons.push(`状態${grade}（${GRADE_MARKET[grade]}）で、まだ十分に着られます`);
    if (sell.net < 600) reasons.push(`売ると送料・手数料を引いた手取りが少なめなため、身近な人や地域へ譲るほうがスムーズです`);
    if (kids) reasons.push('子ども服はサイズアウトが早く、譲る先が見つかりやすい');
  } else {
    if (severeNames) reasons.push(`${severeNames}があり、次の人に渡すのには向きません`);
    else if (grade === 'D') reasons.push(`傷みが大きく（状態D）、売る・譲るには向きません`);
    if (input.underwear) reasons.push('下着・靴下・水着は売る・譲るに向かないため、回収のルールを確認して出します');
    reasons.push('回収に出せば、資源として再利用されます。近くの回収先を地図で探せます');
  }
  if (reasons.length === 0) reasons.push(`着なくなった理由（${reasonLabel(reason)}）と状態${grade}から選びました`);

  // 4) ほかの行き先の「1番にしなかった理由」
  const whyNot: Record<DestinationId, string> = {
    sell: sell.net < 500
      ? '送料と手数料を差し引くと手取りが少なくなりやすいため'
      : grade === 'D' || severe.length
        ? '傷みが大きく、売れにくい状態です'
        : '売ることもできますが、ほかの行き先のほうが合っています',
    repair: fixable.length ? '直すこともできますが、ほかの行き先のほうが手間が少ない' : '直す必要のある傷みが見つかりません',
    remake: severe.length ? '傷みや劣化があり、材料には向きません' : '作り替える手間と道具が必要です',
    give: input.underwear ? '下着類は譲る先が見つかりにくい' : grade === 'C' || grade === 'D' || severe.length ? '傷みがあり、譲り先が見つかりにくい' : sell.worthIt ? '売ればお金になります' : 'ほかの行き先のほうが合っています',
    collect: grade === 'A' || grade === 'B' ? 'まだ着られる状態なので、先にほかの行き先を' : 'ほかの行き先で使える可能性があります',
  };

  return {
    ...priced,
    recommendation: rec,
    reasons: reasons.slice(0, 3),
    alternatives: ranking.slice(1).map((d) => ({ destination: d, whyNot: whyNot[d] })),
    repair: repairGuide
      ? { steps: repairGuide.steps, difficulty: repairGuide.difficulty ?? '中', minutes: repairGuide.minutes ?? 30, tools: repairGuide.tools }
      : null,
    remake: remakeGuides.map((g) => ({ title: g.title, work: g.summary, difficulty: g.difficulty ?? '中', minutes: g.minutes ?? 60, tools: g.tools })),
  };
}

