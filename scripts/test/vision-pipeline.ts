// 写真の読み取りテストで、アプリの「AIを使わずに判定する」と同じ流れを通す。
//   写真 → 読み取り（色・柄・種類・傷み） → 入力（ブランド・品番は文字で） → ルールの判定 → 査定 → 見た目の候補 → 提案の上位3件
import { analyzePhoto, type VisionResult } from '../../src/lib/vision/analyze';
import type { Px } from '../../src/lib/vision/image';
import { ruleAnalyze, type ManualInput } from '../../src/services/analysis/ruleProvider';
import { appraise } from '../../src/lib/appraise';
import { lookAt } from '../../src/lib/look';
import { decide } from '../../src/lib/decision';
import { SELL_SETTINGS } from '../../src/data/config';
import { pickVaried, rankProposals } from '../../src/lib/proposals';
import { DEFECTS } from '../../src/data/appraisal/conditions';
import { damageTextOf, isSure } from '../../src/lib/vision/text';
import type { GarmentCategory, Reason } from '../../src/types';

const defectLabel = (id: string) => DEFECTS.find((d) => d.id === id)?.label ?? id;

export interface PipelineOut {
  vision: VisionResult;
  damage: VisionResult | null;
  brand: string | null;
  model: string | null;
  colorRank: (label: string) => number;
  grade: string;
  center: number;
  top3: { id: string; dest: string; title: string; defects: string[] }[];
}

export function runPipeline(px: Px, o: { brand: string | null; model: string | null; reason: Reason; damagePx?: Px | null; category?: GarmentCategory }): PipelineOut {
  const vision = analyzePhoto(px);
  const damage = o.damagePx ? analyzePhoto(o.damagePx, { closeUp: true }) : null;
  const sure = [...vision.defects.filter(isSure).map((d) => damageTextOf(d, false)), ...(damage?.defects ?? []).filter(isSure).map((d) => damageTextOf(d, true))];
  const damages = sure.filter((t, i, a) => a.findIndex((x) => x.split('（')[0] === t.split('（')[0]) === i);
  const input: ManualInput = {
    category: o.category ?? vision.category?.id ?? 'その他',
    brand: o.brand,
    model: o.model,
    material: null,
    size: null,
    color: null,
    colors: vision.colors,
    pattern: vision.pattern,
    marks: [],
    damages,
    unused: false,
    underwear: false,
    uniform: false,
    wet: false,
  };
  const result = ruleAnalyze(input, o.reason);
  const a = appraise(result);
  const look = lookAt(result, a.brand, a.model);
  const d = decide(result, SELL_SETTINGS);
  const ranked = rankProposals(result, a, o.reason, d.ranking, defectLabel, null);
  const top = pickVaried(ranked, 3, 1);
  return {
    vision,
    damage,
    brand: a.brand?.name ?? null,
    model: a.model?.label ?? null,
    colorRank: (label: string) => look.candidates.findIndex((c) => c.model.label === label) + 1,
    grade: a.grade,
    center: a.center,
    top3: top.map((r) => ({ id: r.p.id, dest: r.p.dest, title: r.p.title, defects: [...r.p.need, ...r.p.like].filter((c) => c.key === 'd').flatMap((c) => c.values) })),
  };
}

/** 見つけた傷みが、足した傷みと合うか（場所も重なるか） */
export function defectHit(v: VisionResult | null, id: string, box: [number, number, number, number] | null, min = 0.5): { hit: boolean; place: boolean; as: string | null } {
  if (!v) return { hit: false, place: false, as: null };
  const fam: Record<string, string[]> = { hole: ['hole', 'tear'], tear: ['tear', 'hole'], stain: ['stain'], fade: ['fade'], yellow: ['yellow'], pill: ['pill'] };
  const ok = v.defects.filter((d) => d.conf >= min && fam[id]?.includes(d.id));
  const pad = 0.04;
  const near = (b: [number, number, number, number]) => !box || (b[0] - pad < box[0] + box[2] && box[0] - pad < b[0] + b[2] && b[1] - pad < box[1] + box[3] && box[1] - pad < b[1] + b[3]);
  const placed = ok.filter((d) => near(d.box));
  return { hit: ok.length > 0, place: placed.length > 0, as: v.defects.filter((d) => d.conf >= min).map((d) => d.id).join(',') || null };
}
