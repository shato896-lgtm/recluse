// 提案のカタログ（売る・直す・リメイク・譲る・回収の下にある、具体的な提案）。
// 1行 = 'id|タイトル|説明|合う条件|手間|リンク'
//   合う条件：空白区切り。
//     key:a,b   … 必須（a か b のどれかに当てはまること）
//     +key:a,b  … 当てはまれば加点（理由として表示）
//     !key:a,b  … 当てはまれば出さない
//   key：c=種類 r=手放す理由(size/damaged/taste/attached) g=状態(A〜D) d=傷み（conditions.ts の id）
//        m=素材(綿/ウール/化繊/デニム/麻/絹/革/ダウン/フリース) t=ブランドの区分(tiers.ts) b=ブランド名
//        （空白を含むブランド名は _ で書く。例：U.S._MILITARY）
//        f=回収基準の特徴(padded/leather/knit/synthetic/uniform/underwear/dirty/wet/torn)
//        a=地域（設定した都道府県・市区町村。空白は _） p=判定したモデル・商品名
//        v=相場(high/mid/low/verylow) x=そのほか(kids/vintage/kimono/print/branded/nobrand/unused/good/bad/light/dark/cold/warm/storeok/nodamage)
//   手間：1=手軽（〜15分） 2=ふつう（〜1時間） 3=手間がかかる・プロに頼む
//   リンク：g:記事のid / s:外部サービスのid / q:検索語 / map:地図の検索語 / url:公式ページ（カンマ区切りで複数）
import type { DestinationId } from '../../types';
import { SELL } from './sell';
import { REPAIR } from './repair';
import { REMAKE } from './remake';
import { GIVE } from './give';
import { COLLECT } from './collect';
import { COLLECT2, GIVE2, MORE3, MORE4, REMAKE2, REPAIR2, SELL2 } from './more';
import { BRAND_SERVICE_ROWS, SITE_ROWS } from './generated';
import { GUIDES, type GuideKind } from '../guides';
import { defectsIn } from '../../lib/appraise';
import { dataProposals } from './fromData';

export interface Cond {
  key: string;
  values: string[];
}

export interface Proposal {
  id: string;
  dest: DestinationId;
  title: string;
  summary: string;
  need: Cond[];
  like: Cond[];
  not: Cond[];
  effort: 1 | 2 | 3;
  links: { kind: 'g' | 's' | 'q' | 'map' | 'url'; value: string }[];
}

function parseConds(text: string) {
  const need: Cond[] = [];
  const like: Cond[] = [];
  const not: Cond[] = [];
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    const head = tok[0];
    const body = head === '+' || head === '!' ? tok.slice(1) : tok;
    const i = body.indexOf(':');
    if (i < 0) continue;
    // ブランド名などの空白は _ で書く（条件の区切りが空白のため）
    const c = { key: body.slice(0, i), values: body.slice(i + 1).split(',').filter(Boolean).map((v) => v.replace(/_/g, ' ')) };
    (head === '+' ? like : head === '!' ? not : need).push(c);
  }
  return { need, like, not };
}

function parse(dest: DestinationId, rows: string[]): Proposal[] {
  return rows.map((row) => {
    const [id, title, summary, conds = '', effort = '2', links = ''] = row.split('|');
    return {
      id,
      dest,
      title,
      summary,
      ...parseConds(conds),
      effort: (Number(effort) || 2) as 1 | 2 | 3,
      links: links
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const j = l.indexOf(':');
          return { kind: l.slice(0, j) as 'g' | 's' | 'q' | 'map' | 'url', value: l.slice(j + 1) };
        }),
    };
  });
}

const WRITTEN: Proposal[] = [
  ...parse('sell', [...SELL, ...SELL2, ...MORE3.sell, ...MORE4.sell, ...BRAND_SERVICE_ROWS.sell]),
  ...parse('repair', [...REPAIR, ...REPAIR2, ...MORE3.repair, ...MORE4.repair, ...BRAND_SERVICE_ROWS.repair]),
  ...parse('remake', [...REMAKE, ...REMAKE2, ...MORE3.remake, ...BRAND_SERVICE_ROWS.remake]),
  ...parse('give', [...GIVE, ...GIVE2, ...MORE3.give, ...MORE4.give]),
  ...parse('collect', [...COLLECT, ...COLLECT2, ...MORE4.collect, ...SITE_ROWS]),
];

/** 記事（guides）のうち、まだどの提案からもつながっていない方法を、そのまま提案にする */
const GUIDE_DEST: Partial<Record<GuideKind, DestinationId>> = { repair: 'repair', care: 'repair', remake: 'remake', sell: 'sell', give: 'give' };
const linked = new Set(WRITTEN.flatMap((p) => p.links.filter((l) => l.kind === 'g').map((l) => l.value)));
const FROM_GUIDES: Proposal[] = GUIDES.filter((g) => GUIDE_DEST[g.kind] && !linked.has(g.id)).map((g) => {
  const defects = [...new Set(g.solves.flatMap((x) => defectsIn(x).map((d) => d.id)))];
  return {
    id: `guide-${g.id}`,
    dest: GUIDE_DEST[g.kind]!,
    title: g.title,
    summary: g.summary,
    need: g.categories === 'all' ? [] : [{ key: 'c', values: g.categories }],
    like: defects.length ? [{ key: 'd', values: defects }] : [],
    not: [],
    effort: g.difficulty === '高' ? 3 : g.difficulty === '中' ? 2 : 1,
    links: [{ kind: 'g', value: g.id }],
  };
});

/** 手書きの提案（記事から作ったものを含む） */
export const PROPOSALS: Proposal[] = [...WRITTEN, ...FROM_GUIDES];

let ALL: Proposal[] | null = null;
/** すべての提案（手書き＋ブランド・商品・フリマ会場の知識から作ったもの）。初めて使うときに作る */
export function allProposals(): Proposal[] {
  return (ALL ??= [...PROPOSALS, ...dataProposals()]);
}
export const proposalCount = () => allProposals().length;
