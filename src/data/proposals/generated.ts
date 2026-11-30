// アプリのほかのデータから作る提案：
// ・ブランドの公式の修理・下取り・リメイク（appraisal/brandServices.ts）
// ・お店の回収プログラムと宅配回収（collectionSites.ts）
// どちらも各社の公開情報をもとにしている。条件は変わることがあるため、画面ではリンク先で確かめてもらう。
import { BRAND_SERVICES } from '../appraisal/brandServices';
import { COLLECTION_SITES } from '../collectionSites';
import { findBrand } from '../../lib/appraise';

const clean = (s: string) => s.replace(/\|/g, '／').replace(/\n/g, ' ');
const brandTok = (name: string) => name.replace(/ /g, '_');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

export const BRAND_SERVICE_ROWS = { repair: [] as string[], sell: [] as string[], remake: [] as string[] };
for (const [brand, s] of Object.entries(BRAND_SERVICES)) {
  // アプリのブランドデータにあるブランドだけ（照合できないと出せないため）
  if (findBrand(brand)?.name !== brand) continue;
  const b = brandTok(brand);
  const id = slug(brand);
  if (s.repair) BRAND_SERVICE_ROWS.repair.push(`svc-repair-${id}|${clean(brand)}の公式修理に出す|${clean(s.repair)}|b:${b} +x:bad|2|q:${clean(brand)} 修理 公式`);
  // 海外だけの下取り（日本では使えないもの）は id に abroad を付け、並びを後ろにする
  const abroad = s.resale && /アメリカ|米国|海外|イギリス|英国|欧州|ヨーロッパ/.test(s.resale) ? 'abroad-' : '';
  if (s.resale) BRAND_SERVICE_ROWS.sell.push(`svc-resale-${abroad}${id}|${clean(brand)}の公式の下取り・中古を使う${abroad ? '（海外）' : ''}|${clean(s.resale)}|b:${b} !x:bad|1|q:${clean(brand)} 下取り 公式`);
  if (s.remake) BRAND_SERVICE_ROWS.remake.push(`svc-remake-${id}|${clean(brand)}の公式リメイク・アップサイクルを使う|${clean(s.remake)}|b:${b}|2|q:${clean(brand)} リメイク 公式`);
}

/** お店の回収・宅配回収・自治体の回収（自治体は設定した地域が合うときだけ） */
export const SITE_ROWS: string[] = COLLECTION_SITES.filter((s) => s.id !== 'vaccine').map((s) => {
  const not = s.rules.length ? `!f:${s.rules.join(',')}` : '';
  // 自社製品だけの回収は、そのブランドの服のときだけ出す（表記ゆれはブランドの正式名にそろえる）
  const resolved = [...new Set((s.brandOnly ?? []).map((x) => findBrand(x)?.name).filter((x): x is string => !!x))];
  const only = s.brandOnly?.length ? `b:${(resolved.length ? resolved : ['-']).map(brandTok).join(',')}` : '';
  // 自治体の回収は、設定した地域（都道府県・市区町村）が合うときだけ出す
  const area = s.kind === 'city' && s.city ? `a:${brandTok(s.city)}` : '';
  const perk = s.perk ? `。特典：${s.perk}` : '';
  const when = s.campaign ? '（期間限定のキャンペーン）' : '';
  const title = s.kind === 'city' ? `${s.city}の${s.name}に出す` : `${s.name}に出す`;
  return `site-${s.id}|${clean(title)}|${clean(`${s.place}。${s.when}。受け付け：${s.accepts}${perk}${when}`)}|${[only, area, not].filter(Boolean).join(' ')}|1|url:${s.url}`;
});
