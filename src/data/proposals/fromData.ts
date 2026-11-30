// アプリのほかの知識から作る提案（ブランドごと・商品ごと・フリマ会場ごと）。
// どれも「その服・その地域に当てはまるときだけ」出す。手書きの提案（sell.ts など）より具体的なので、当てはまれば上位に来る。
import type { Proposal } from './index';
import { BRANDS, modelsOf, type Brand, type ModelInfo } from '../../lib/appraise';
import { TIER_MARKET, TIERS } from '../appraisal/tiers';
import { AUTH } from '../appraisal/authenticity';
import { BRAND_ERA_CLUES } from '../appraisal/eras';
import { FLEA_VENUES, venueSearchQuery } from '../fleaVenues';
import { BRAND_SERVICES } from '../appraisal/brandServices';
import { COLLECTION_SITES } from '../collectionSites';
import { findBrand } from '../../lib/appraise';

const yenMult = (m: number) => (m >= 1.05 ? `相場はこのブランドの普通の服のおよそ${Math.round(m * 10) / 10}倍` : '');
const PRINT_GENRE = /^VINTAGE (BAND|MOVIE|ANIME|CHARACTER|ARTIST) TEE|^VINTAGE (SPORTS TEAM|COLLEGE|SKATE|RACING)/;
/** ジャンル（バンドT・米軍もの・着物など）は、日本語の呼び名で見出しに出す */
const GENRE = /^(VINTAGE |U\.S\. MILITARY|EURO MILITARY|FRENCH WORK|SOUVENIR|KIMONO|LOLITA)/;
const shown = (b: Brand) => (GENRE.test(b.name) ? b.aliases.find((x) => /[ぁ-んァ-ヶ一-龠]/.test(x)) ?? b.name : b.name);
let seq = 0;
/** id は重ならないよう通し番号をつける */
const slug = (s: string) => `${s.replace(/\s+/g, '-').slice(0, 40)}-${++seq}`;

function brandProposals(b: Brand): Proposal[] {
  const out: Proposal[] = [];
  const t = TIERS[b.tier];
  const market = TIER_MARKET[b.tier];
  const need = [{ key: 'b', values: [b.name] }];
  const name = shown(b);
  // 着物は着物専門の買取の提案（手書き）があるので、区分の売り先は出さない
  if (market && b.name !== 'KIMONO') {
    out.push({
      id: `brand-sell-${slug(b.name)}`,
      dest: 'sell',
      title: `${name}を${market.channels[0]}で売る`,
      summary: `${name}は「${t.label}」の区分。${market.channels.join('・')}が向いている（例：${market.shops.join('・')}）`,
      need,
      like: [{ key: 'x', values: ['good'] }],
      not: [{ key: 'f', values: ['dirty', 'wet'] }],
      effort: 2,
      links: [{ kind: 'q', value: `${name} 買取` }],
    });
  }
  if (b.risk) {
    const info = AUTH[b.name];
    out.push({
      id: `brand-auth-${slug(b.name)}`,
      dest: 'sell',
      title: `${name}は確認ポイントを確かめてから売る`,
      summary: info?.points?.length
        ? `偽物が${b.risk === 'H' ? '多い' : 'ある'}${name === b.name ? 'ブランド' : 'ジャンル'}。売る前に確かめる：${info.points.slice(0, 2).map((p) => p.text).join("／")}`
        : `偽物が${b.risk === 'H' ? '多い' : 'ある'}${name === b.name ? 'ブランド' : 'ジャンル'}。購入時のレシート・付属品をそろえ、高額なら鑑定のある売り方を選ぶ`,
      need,
      like: [{ key: 'v', values: ['high', 'mid'] }],
      not: [],
      effort: 2,
      links: [{ kind: 'q', value: `${name} 本物 見分け方` }],
    });
  }
  const era = BRAND_ERA_CLUES[b.name];
  if (era?.length) {
    out.push({
      id: `brand-era-${slug(b.name)}`,
      dest: 'sell',
      title: `${name}のタグで年代を確かめてから売る`,
      summary: `古い年代のものは高く売れることがある。見るところ：${era.slice(0, 3).map((c) => c.label).join('／')}`,
      need,
      like: [{ key: 'x', values: ['vintage'] }],
      not: [],
      effort: 1,
      links: [{ kind: 'q', value: `${name} タグ 年代 見分け方` }],
    });
  }
  const top = modelsOf(b).filter((m) => m.mult >= 1.3).sort((x, y) => y.mult - x.mult).slice(0, 4);
  if (top.length >= 2) {
    out.push({
      id: `brand-models-${slug(b.name)}`,
      dest: 'sell',
      title: `${name}の人気${name === b.name ? 'モデル' : 'もの'}か確かめる`,
      summary: `モデルによって相場が大きく違う。高く売れやすいもの：${top.map((m) => m.label).join('・')}。タグの品番やモデル名を確かめてタイトルに書く`,
      need,
      like: [],
      not: [{ key: 'p', values: top.map((m) => m.label) }],
      effort: 1,
      links: [{ kind: 'q', value: `${name} 人気` }],
    });
  }
  return out;
}

function productProposals(b: Brand, m: ModelInfo): Proposal[] {
  const out: Proposal[] = [];
  const need = [{ key: 'b', values: [b.name] }, { key: 'p', values: [m.label] }];
  const facts = [m.years ? `年代：${m.years}` : '', m.code ? `品番：${m.code}` : '', yenMult(m.mult)].filter(Boolean).join('。');
  if (m.mult >= 1.1) {
    out.push({
      id: `product-sell-${slug(`${b.name}-${m.label}`)}`,
      dest: 'sell',
      title: `「${m.label}」として売る`,
      summary: `${m.note ? `${m.note}。` : ''}${facts}${facts ? '。' : ''}タイトルに「${shown(b)} ${m.label}」と${m.code ? '品番を' : '年代やサイズを'}入れると、探している人に見つけてもらいやすい`,
      need,
      like: [{ key: 'x', values: ['good', 'vintage'] }],
      not: [],
      effort: 2,
      links: [{ kind: 'q', value: `${shown(b)} ${m.label} 相場` }],
    });
  }
  // 公式の修理があるブランドの商品は、その商品を公式修理に出す
  const svc = BRAND_SERVICES[b.name];
  if (svc?.repair) {
    out.push({
      id: `product-repair-${slug(`${b.name}-${m.label}`)}`,
      dest: 'repair',
      title: `「${m.label}」を${b.name}の公式修理に出す`,
      summary: `${svc.repair}。${m.label}のような${m.category && m.category !== 'その他' ? m.category : '定番の商品'}は、直して着続ける・直してから売ると価値が保てる`,
      need,
      like: [{ key: 'x', values: ['bad'] }, { key: 'r', values: ['damaged'] }],
      not: [],
      effort: 2,
      links: [{ kind: 'q', value: `${b.name} 修理 公式` }],
    });
  }
  // 自社製品だけを回収しているお店があれば、その商品をそこへ
  for (const site of SITES_BY_BRAND.get(b.name) ?? []) {
    out.push({
      id: `product-collect-${slug(`${site.id}-${m.label}`)}`,
      dest: 'collect',
      title: `「${m.label}」を${site.name}に出す`,
      summary: `${site.name}は${b.name}の服を回収している（${site.place}）。${site.perk ? `特典：${site.perk}。` : ''}受付の条件は公式で確かめる`,
      need,
      like: [{ key: 'x', values: ['bad'] }],
      not: site.rules.length ? [{ key: 'f', values: site.rules }] : [],
      effort: 1,
      links: [{ kind: 'url', value: site.url }],
    });
  }
  // プリントもの（バンドT・映画T・チームものなど）は、思い出として残す方法も
  if (PRINT_GENRE.test(b.name)) {
    out.push({
      id: `product-keep-${slug(`${b.name}-${m.label}`)}`,
      dest: 'remake',
      title: `「${m.label}」のプリントを残す（額装・クッション）`,
      summary: `手放す前に、${m.label}のプリントの部分だけ切り取って額に入れたり、クッションの表にしたりして残せる`,
      need: [...need, { key: 'r', values: ['attached'] }],
      like: [],
      not: [],
      effort: 2,
      links: [{ kind: 'g', value: 'cushion' }],
    });
  }
  // 着物は、種類・産地ごとにリメイクの向き不向きがある
  if (b.name === 'KIMONO') {
    out.push({
      id: `product-kimono-${slug(m.label)}`,
      dest: 'remake',
      title: `「${m.label}」の布を生かして作り替える`,
      summary: `${m.note ? `${m.note}。` : ''}ほどいて洗い、小物・洋服・タペストリーなどに。価値の高い産地物は、作り替える前に専門店で査定を`,
      need,
      like: [{ key: 'r', values: ['attached'] }],
      not: [],
      effort: 3,
      links: [{ kind: 'g', value: 'kimono' }, { kind: 's', value: 'remake-order' }],
    });
  }
  return out;
}

/** 自社製品だけを回収しているお店（ブランドの正式名 → 回収プログラム） */
const SITES_BY_BRAND = new Map<string, (typeof COLLECTION_SITES)[number][]>();
for (const site of COLLECTION_SITES) {
  for (const x of site.brandOnly ?? []) {
    const name = findBrand(x)?.name;
    if (!name) continue;
    const list = SITES_BY_BRAND.get(name) ?? [];
    if (!list.includes(site)) list.push(site);
    SITES_BY_BRAND.set(name, list);
  }
}

function venueProposals(): Proposal[] {
  return FLEA_VENUES.map((v) => {
    const antique = v.kinds.includes('antique') && !v.kinds.includes('flea');
    const ev = v.events[0];
    return {
      id: `venue-${v.id}`,
      dest: 'sell',
      // 会場名が「回により異なる」などのときは、催しの名前で出す
      title: /異なる|公式で確認|未定/.test(v.name) && ev
        ? `${ev.name}（${v.city || v.pref}）に出す`
        : `${v.name}（${v.city || v.pref}）の${antique ? '骨董市・蚤の市' : 'フリーマーケット'}に出す`,
      summary: `${v.recurring ? 'くり返し開かれている会場。' : ''}${ev ? `これまでの開催：${ev.name}。` : ''}出店の受付・開催日は主催者のページで確かめる`,
      need: [{ key: 'a', values: [v.pref] }, ...(antique ? [{ key: 'x', values: ['vintage', 'kimono'] }] : [])],
      like: [{ key: 'a', values: [v.city].filter(Boolean) }, { key: 'x', values: ['kids'] }],
      // 傷み・汚れのある服はフリマでは売れにくい
      not: [{ key: 'x', values: ['bad'] }, { key: 'f', values: ['dirty', 'wet'] }],
      effort: 3,
      links: [{ kind: 'q', value: venueSearchQuery(v) }],
    } satisfies Proposal;
  });
}

/** 知識から作る提案（初めて使うときに作る） */
export function dataProposals(): Proposal[] {
  const out: Proposal[] = [];
  for (const b of BRANDS) {
    if (b.id.startsWith('db:') || b.id.startsWith('user:')) continue;
    out.push(...brandProposals(b));
    for (const m of modelsOf(b)) out.push(...productProposals(b, m));
  }
  out.push(...venueProposals());
  return out;
}
