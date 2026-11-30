// AI の出力をアプリの前提に合わせて整え、欠けた項目を安全な値で埋める（どのプロバイダでも通す）。
import { CATEGORIES, type AnalysisResult, type CollectTraits, type ColorId, type DestinationId } from '../../types';
import { colorsIn, toColorId, toPatternId } from '../../data/appraisal/visual';

const ALL: DestinationId[] = ['sell', 'repair', 'remake', 'give', 'collect'];
const GRADES = ['A', 'B', 'C', 'D'] as const;
const DIFFS = ['低', '中', '高'] as const;

const s = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []);
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const diff = (v: unknown) => (DIFFS.includes(v as (typeof DIFFS)[number]) ? (v as (typeof DIFFS)[number]) : '中');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeResult(raw: any): AnalysisResult {
  const r = raw ?? {};
  const rec: DestinationId = ALL.includes(r.recommendation) ? r.recommendation : 'give';
  const pmin = Math.max(0, Math.round(num(r.price?.min)));
  const pmax = Math.max(0, Math.round(num(r.price?.max)));

  const seen = new Set<DestinationId>([rec]);
  const alts: AnalysisResult['alternatives'] = [];
  for (const a of Array.isArray(r.alternatives) ? r.alternatives : []) {
    if (ALL.includes(a?.destination) && !seen.has(a.destination)) {
      seen.add(a.destination);
      alts.push({ destination: a.destination, whyNot: s(a.whyNot) ?? '' });
    }
  }
  for (const d of ALL) if (!seen.has(d)) alts.push({ destination: d, whyNot: '' });

  const c = r.collect ?? {};
  const collect: CollectTraits = {
    dirty: !!c.dirty, wet: !!c.wet, torn: !!c.torn, padded: !!c.padded, leather: !!c.leather,
    underwear: !!c.underwear, uniform: !!c.uniform, synthetic: !!c.synthetic, knit: !!c.knit,
    material: s(c.material) ?? s(r.item?.material),
  };

  // 色は決まった名前にそろえる（無ければ自由に書かれた色の文から拾う）
  let colors = [...new Set(arr(r.item?.colors).map(toColorId).filter((c): c is ColorId => !!c))].slice(0, 4);
  if (!colors.length) colors = colorsIn(s(r.item?.color)).slice(0, 4);
  const color = s(r.item?.color) ?? (colors.length ? colors.filter((c) => c !== 'マルチ').join('×') || 'マルチ' : null);

  const searchSummary = s(r.aiSearch?.summary) ?? s(r.searchSummary);
  const searchQueries = arr(r.aiSearch?.queries).slice(0, 5);
  const searchSources = (Array.isArray(r.aiSearch?.sources) ? r.aiSearch.sources : [])
    .filter((x: any) => typeof x?.url === 'string' && /^https?:\/\//i.test(x.url))
    .slice(0, 5)
    .map((x: any) => ({ title: s(x.title) ?? x.url, url: x.url as string }));
  const aiSearch = searchSummary || searchQueries.length || searchSources.length
    ? { summary: searchSummary ?? '', queries: searchQueries, sources: searchSources }
    : undefined;

  return {
    item: {
      category: CATEGORIES.includes(r.item?.category) ? r.item.category : 'その他',
      color,
      brand: s(r.item?.brand),
      material: s(r.item?.material),
      size: s(r.item?.size),
      model: s(r.item?.model),
      colors,
      pattern: toPatternId(r.item?.pattern),
      marks: arr(r.item?.marks).slice(0, 8),
    },
    tags: {
      jpLabel: typeof r.tags?.jpLabel === 'boolean' ? r.tags.jpLabel : null,
      holder: s(r.tags?.holder),
      madeIn: s(r.tags?.madeIn),
      codes: arr(r.tags?.codes).slice(0, 5),
      text: arr(r.tags?.text).slice(0, 25),
      care: ['new_jis', 'old_jis', 'symbols', 'text', 'none'].includes(r.tags?.care) ? r.tags.care : null,
      stitch: r.tags?.stitch === 'single' || r.tags?.stitch === 'double' ? r.tags.stitch : null,
    },
    condition: {
      grade: GRADES.includes(r.condition?.grade) ? r.condition.grade : 'C',
      damages: arr(r.condition?.damages),
    },
    price: { min: Math.min(pmin, pmax), max: Math.max(pmin, pmax), basis: s(r.price?.basis) ?? '' },
    recommendation: rec,
    reasons: arr(r.reasons).slice(0, 3),
    alternatives: alts,
    repair: r.repair && Array.isArray(r.repair.steps)
      ? { steps: arr(r.repair.steps), difficulty: diff(r.repair.difficulty), minutes: Math.round(num(r.repair.minutes, 30)), tools: arr(r.repair.tools) }
      : null,
    remake: (Array.isArray(r.remake) ? r.remake : []).slice(0, 2).map((p: any) => ({
      title: s(p?.title) ?? 'リメイク案',
      work: s(p?.work) ?? '',
      difficulty: diff(p?.difficulty),
      minutes: Math.round(num(p?.minutes, 60)),
      tools: arr(p?.tools),
    })),
    collect,
    ...(aiSearch ? { aiSearch } : {}),
  };
}
