// ブランドの「修理・下取り・リメイク」の有無（公式のサービス）。内容や受付の条件は国・時期で変わるため、
// 画面では公式で確かめる検索リンクを必ず添える。2026-11 時点の公開情報・報道をもとにした目安。
import type { GarmentCategory } from '../../types';
import type { TierId } from './tiers';

export interface BrandService {
  repair?: string;
  resale?: string;
  remake?: string;
  note?: string;
}

export const BRAND_SERVICES: Record<string, BrandService> = {
  Patagonia: { repair: '直営店・公式で修理を受け付け（Worn Wear）。ファスナー・破れなど', resale: '海外では Worn Wear で中古の下取り・販売', note: '修理を前提に長く着ることを勧めるブランド' },
  'THE NORTH FACE': { repair: '日本の正規品はゴールドウインのリペアセンターで修理（取扱店経由）', resale: 'アメリカでは「Renewed」で修理品・中古を販売' },
  'THE NORTH FACE PURPLE LABEL': { repair: 'ナナミカ・ゴールドウインで修理の相談ができる' },
  "ARC'TERYX": { repair: '公式で修理を受け付け（ファスナー・シームテープなど）', resale: '「ReBird」で中古・修理品・アップサイクル品を扱う', remake: 'ReBird でアップサイクル（作り替え）' },
  'mont-bell': { repair: '直営店で修理を受け付け（自社製品）' },
  NANGA: { repair: '寝袋は永久保証で修理。ウェアは公式で修理の相談' },
  'Snow Peak': { repair: '直営店で製品の修理を相談できる' },
  GOLDWIN: { repair: 'ゴールドウインのリペアセンターで自社ブランドを修理' },
  Barbour: { repair: '正規店で修理とリワックス（オイルの塗り直し）を受け付け', note: 'オイル抜け・破れは直して長く着るのが定番' },
  "Levi's": { repair: '直営店のテーラーショップで裾上げ・リペア・カスタム', resale: 'アメリカでは「SecondHand」で中古を下取り・販売' },
  'Nudie Jeans': { repair: '直営店でジーンズを無料で修理（同ブランド）' },
  UNIQLO: { repair: '「RE.UNIQLO STUDIO」（一部店舗）で修理・リメイク', remake: '刺しゅう・パッチワークなどのリメイク', resale: '服の回収（RE.UNIQLO）' },
  GU: { resale: '店頭で服を回収（ユニクロと同じ取り組み）' },
  'CANADA GOOSE': { repair: '公式で修理を受け付け', resale: '海外で中古の「Generations」' },
  MONCLER: { repair: '直営ブティックで修理の相談' },
  BURBERRY: { repair: 'トレンチコートなどのアフターケア（修理）を正規店で相談' },
  FILSON: { repair: '自社製品の修理を受け付け（海外）' },
  Carhartt: { resale: 'アメリカでは「Carhartt Reworked」で中古を販売' },
  'Carhartt WIP': { note: '修理は街のお直し店・ワーク系リペア店で' },
  'Eileen Fisher': { resale: '「Renew」で回収・再販売' },
  lululemon: { resale: 'アメリカでは「Like New」で下取り' },
  COACH: { repair: '修理を受け付け', resale: '「Coach (Re)Loved」で回収・再販売・リメイク' },
  FJÄLLRÄVEN: { repair: '修理を受け付け（取扱店・公式）' },
  HOUDINI: { repair: '修理を受け付け', resale: '中古・レンタルの取り組み' },
  NORRØNA: { repair: '修理を受け付け' },
  Rab: { repair: '修理を受け付け（海外）' },
  MAMMUT: { repair: '修理を受け付け（取扱店経由）' },
  'HELLY HANSEN': { repair: 'ゴールドウインで修理の相談（日本の正規品）' },
  'Black Diamond': { repair: '取扱店経由で修理の相談' },
  KLÄTTERMUSEN: { repair: '修理を受け付け' },
  HAGLÖFS: { repair: '修理を受け付け（取扱店経由）' },
  'and wander': { repair: '修理の相談を受け付け' },
  'TETON BROS.': { repair: '修理の相談を受け付け' },
  'PEARLY GATES': { repair: '取扱店で修理の相談' },
  '洋服の青山': { resale: 'スーツなどの下取り（割引券）' },
  AOKI: { resale: '衣類の下取り' },
  'THE SUIT COMPANY': { resale: '下取りキャンペーンを行うことがある' },
  'H&M': { resale: '店頭で服を回収（クーポン）' },
  ZARA: { resale: '店頭で服の回収ボックス' },
  'MUJI': { resale: '店頭で衣料品の回収', remake: '回収した服を染め直す「ReMUJI」' },
  'TOMMY HILFIGER': { resale: '海外で中古の取り組み' },
  'RALPH LAUREN PURPLE LABEL': { repair: '直営店で修理の相談' },
  'POLO RALPH LAUREN': { repair: '直営店でお直しの相談' },
  'COMME des GARÇONS': { repair: '直営店でお直しの相談（自社製品）' },
  'ISSEY MIYAKE': { repair: '直営店で修理の相談（プリーツの再加工は不可のことがある）' },
  'Yohji Yamamoto': { repair: '直営店でお直しの相談' },
  'Paul Smith': { repair: '直営店でお直し' },
  'JOHN SMEDLEY': { repair: '取扱店で修理の相談（ニットの穴など）' },
  'SCHOTT': { repair: 'レザーの修理は革専門の修理店へ' },
  "THE REAL McCOY'S": { repair: '直営店で修理の相談（自社製品）' },
  "BUZZ RICKSON'S": { repair: '取扱店で修理の相談' },
  'MOMOTARO JEANS': { repair: '直営店でリペアを受け付け（自社製品）' },
  'PURE BLUE JAPAN': { repair: '直営店でリペアの相談' },
  'SAMURAI JEANS': { repair: '直営店でリペアの相談' },
  FULLCOUNT: { repair: '直営店でリペアの相談' },
  'IRON HEART': { repair: 'リペアを受け付け（自社製品）' },
  KAPITAL: { repair: '直営店でリペアの相談', remake: 'ボロ・パッチワークは同ブランドの得意分野' },
  visvim: { repair: '直営店で修理の相談' },
  'Dr. Martens': { repair: '靴の修理店でソール交換' },
};

/** ブランドに公式のサービスが無くても使える、種類・区分ごとの直し方の案内 */
export function generalRepair(tier: TierId | null, category: GarmentCategory, material: string | null): string[] {
  const out: string[] = [];
  const m = material ?? '';
  if (/ダウン|羽毛|中綿/.test(m) || tier === 'outdoor') out.push('ダウン・アウトドアウェアは、アウトドア用品店のリペア（シームテープ・ファスナー・穴）やダウン専門のクリーニングで直せる');
  if (/デニム|ジーンズ/.test(m) || tier === 'denim' || (category === 'パンツ' && tier === 'work')) out.push('デニムはリペア専門店で、ダーニング（たたき）・裾上げ（チェーンステッチ）・ボタン交換ができる');
  if (/レザー|革|合皮/.test(m)) out.push('レザーは革の修理店で、破れ・スレ・ライニング交換ができる（合皮の劣化は直せない）');
  if (/ウール|カシミヤ|ニット/.test(m) || category === 'ニット') out.push('ニットの穴・虫食いは、かけはぎ専門店か、ダーニングで直せる');
  if (category === 'コート' || category === 'ジャケット') out.push('裏地の交換・袖丈直し・ボタン付けは街のお直し店で');
  if (category === 'パンツ') out.push('裾上げ・ウエスト詰め・股の補強は街のお直し店で');
  if (category === 'シャツ' || category === 'Tシャツ') out.push('ボタン付け・小さな穴は家で直せる。襟の黄ばみはクリーニング店のシミ抜きへ');
  if (tier === 'luxury' || tier === 'designer') out.push('高額品は、まず直営店・正規店で修理の相談を（純正の部品が使える）');
  return out;
}

/** リメイクに向いているか（素材・区分から） */
export function remakeFit(tier: TierId | null, category: GarmentCategory, material: string | null): string | null {
  const m = material ?? '';
  if (/デニム/.test(m) || tier === 'denim') return 'デニムはリメイクの定番素材（バッグ・パッチワーク・ショーツ）';
  if (tier === 'work') return 'ワーク服の丈夫な生地は、バッグやエプロンに作り替えやすい';
  if (/綿|リネン/.test(m) && (category === 'シャツ' || category === 'Tシャツ')) return '綿・麻のシャツやTシャツは、ウエス・エコバッグ・子ども服に作り替えやすい';
  if (/ウール|カシミヤ/.test(m) || category === 'ニット') return 'ウールのニットは、縮絨してミトン・ポーチなどの小物にできる';
  if (tier === 'luxury') return '高額品は形を変えると価値が下がりやすい。リメイクより売る・直すを先に検討';
  return null;
}
