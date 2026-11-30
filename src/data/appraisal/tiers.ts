// 査定の基礎データ：ブランド区分・服の種類・季節。
// すべてアプリに組み込んだ推定値（Gemini には渡さない）。数値は「目安」で、実際の売り切れ価格で確かめる前提。
import type { GarmentCategory } from '../../types';

export type TierId =
  | 'luxury' | 'designer' | 'street' | 'outdoor' | 'sports' | 'golf'
  | 'trad' | 'denim' | 'work' | 'select' | 'dept' | 'casual' | 'suit' | 'fast' | 'kids' | 'kidsfast' | 'other';

export interface Tier {
  id: TierId;
  label: string;
  /** 定価の目安（Tシャツ1枚に相当する価格。円） */
  p: number;
  /** フリマでの再販率（状態B・定価に対する割合） */
  r: number;
  /** 店頭買取の目安（フリマ相場に対する割合） */
  store: number;
  desc: string;
  /** 売り方のコツ */
  tip: string;
  /** 服の種類ごとの倍率の上書き */
  cat?: Partial<Record<GarmentCategory, number>>;
}

export const TIERS: Record<TierId, Tier> = {
  luxury: {
    id: 'luxury', label: 'ラグジュアリー', p: 70000, r: 0.35, store: 0.5,
    desc: '海外の高級メゾン。中古でも需要が高く、状態と付属品で価格が大きく変わる',
    tip: '偽物が多いため、購入証明（レシート・ショッパー・ギャランティ）があれば必ず添える。高額なら鑑定士のいる買取店や鑑定付きの売り方も検討',
    cat: { コート: 6 },
  },
  designer: {
    id: 'designer', label: 'デザイナーズ・モード', p: 25000, r: 0.3, store: 0.35,
    desc: '国内外のデザイナーズブランド。シーズン・ラインで人気差が大きい',
    tip: 'シーズン（年・春夏/秋冬）と品番をタグから書くと、探している人に届きやすい。アーカイブ（過去の名作）は高値になることも',
  },
  street: {
    id: 'street', label: 'ストリート', p: 9000, r: 0.45, store: 0.4,
    desc: 'ストリート・スケート系。人気のロゴやコラボは定価を超えることもある',
    tip: '偽物が多いブランドがある。タグ・ロゴの写真を多めに。コラボ名・発売年を書く',
  },
  outdoor: {
    id: 'outdoor', label: 'アウトドア', p: 7000, r: 0.4, store: 0.4,
    desc: 'アウトドア・登山。ダウンやシェルなど機能性の高いアウターは中古でも需要が高い',
    tip: 'モデル名（品番）と、防水・ダウンの状態（ベタつき・羽抜け）を正直に。秋冬前が売りどき',
    cat: { ジャケット: 5, コート: 7 },
  },
  sports: {
    id: 'sports', label: 'スポーツ', p: 4500, r: 0.25, store: 0.2,
    desc: 'スポーツブランド。ジャージやトラックジャケット、古いもの（ヴィンテージ）に人気',
    tip: 'タグの品番を書くと検索されやすい。古いタグのものは「ヴィンテージ」と書き添える',
    cat: { ジャケット: 3.2 },
  },
  golf: {
    id: 'golf', label: 'ゴルフ', p: 10000, r: 0.25, store: 0.25,
    desc: 'ゴルフウェア。人気ブランドは中古の売買が盛ん',
    tip: 'シーズン前（春・秋）に出すと売れやすい。サイズ表記（0〜6など）を正確に',
  },
  trad: {
    id: 'trad', label: 'アメカジ・トラッド', p: 7000, r: 0.25, store: 0.25,
    desc: 'アメリカ・ヨーロッパの定番ブランド。古いタグや定番モデルは古着として評価される',
    tip: 'タグの年代や生産国（USA製など）が価値になることがある。タグをはっきり撮る',
  },
  denim: {
    id: 'denim', label: 'デニム', p: 9000, r: 0.3, store: 0.3,
    desc: 'ジーンズ・デニム。国産のこだわりデニムや古いリーバイスは高値になりやすい',
    tip: 'ウエスト・股下・裾幅の実寸と、色落ちの写真が大切。品番（501など）を書く',
    cat: { パンツ: 2 },
  },
  work: {
    id: 'work', label: 'ワーク', p: 4500, r: 0.3, store: 0.25,
    desc: 'ワークウェア。丈夫なダック地のジャケットや古いもの（USA製）に人気',
    tip: '汚れや色あせも「味」として評価されることがある。状態はありのまま書く',
    cat: { ジャケット: 3.5 },
  },
  select: {
    id: 'select', label: 'セレクトショップ・国内ブランド', p: 7000, r: 0.22, store: 0.25,
    desc: '国内のセレクトショップや人気ブランド。きれいめで状態が良いものが売れやすい',
    tip: '発売から数年以内・状態が良いものは店頭買取もしやすい。季節の少し前に出す',
  },
  dept: {
    id: 'dept', label: '百貨店・きれいめ', p: 9000, r: 0.15, store: 0.15,
    desc: '百貨店・駅ビル系の通勤服など。定価は高めだが中古の値段はつきにくい',
    tip: 'クリーニング済み・シワなしで写真を撮ると印象が良い。スーツは上下セットで',
  },
  casual: {
    id: 'casual', label: 'カジュアル', p: 4000, r: 0.18, store: 0.1,
    desc: '駅ビル・量販店のカジュアルブランド。まとめ売りが向くことも',
    tip: '1着ずつだと手間に見合わないことが多い。同じサイズ・系統でまとめ売り、または譲る・回収も',
  },
  suit: {
    id: 'suit', label: 'スーツ量販店', p: 4000, r: 0.08, store: 0.05,
    desc: 'スーツ量販店のブランド。中古の需要は少ない',
    tip: '売るより、店頭の下取り（割引券）や回収を使うほうが得なことが多い',
    cat: { ジャケット: 5, パンツ: 2.2 },
  },
  fast: {
    id: 'fast', label: 'ファストファッション', p: 1500, r: 0.22, store: 0.03,
    desc: '低価格のブランド。店頭買取ではほぼ値がつかない（重さで買い取る店もある）',
    tip: '人気のコラボ・限定品や新品以外は、売るより譲る・回収が手間に見合いやすい。まとめ売りなら可',
  },
  kids: {
    id: 'kids', label: 'キッズ（人気ブランド）', p: 4000, r: 0.3, store: 0.2,
    desc: '子ども服の人気ブランド。状態が良いものはフリマで売れやすい',
    tip: 'サイズ（80・90・100など）を最初に書く。兄弟・姉妹でそろえる需要もありセット売りが効く',
  },
  kidsfast: {
    id: 'kidsfast', label: 'キッズ（量販）', p: 1200, r: 0.2, store: 0.03,
    desc: '量販の子ども服。単品では値がつきにくい',
    tip: '同じサイズでまとめ売り（10着セットなど）か、譲る・寄付が向く',
  },
  other: {
    id: 'other', label: 'その他（公開データから）', p: 5000, r: 0.2, store: 0.12,
    desc: 'Wikipedia・Wikidata・OpenStreetMap などの公開データにあるブランド。区分を推定できなかったため標準的な値で計算',
    tip: 'データが少ないブランドです。同じブランドの売り切れ価格を必ず確かめてから値段を決める',
  },
};

export const TIER_ORDER: TierId[] = ['luxury', 'designer', 'street', 'outdoor', 'sports', 'golf', 'trad', 'denim', 'work', 'select', 'dept', 'casual', 'suit', 'fast', 'kids', 'kidsfast', 'other'];

/** ブランドが分からないとき */
export const UNKNOWN_BRAND = { p: 2000, r: 0.15, store: 0.05 };

/** 服の種類ごとの倍率（Tシャツ＝1） */
export const CATEGORY_MULT: Record<GarmentCategory, number> = {
  Tシャツ: 1,
  シャツ: 1.7,
  パンツ: 1.8,
  ニット: 2.2,
  ジャケット: 3.8,
  コート: 5,
  その他: 1.6,
};

/** 状態ごとの倍率（B＝1） */
export const GRADE_MULT = { A: 1.35, B: 1, C: 0.55, D: 0.25 } as const;

/** フリマアプリの状態表記との対応 */
export const GRADE_MARKET = {
  A: '新品・未使用／未使用に近い',
  B: '目立った傷や汚れなし',
  C: 'やや傷や汚れあり',
  D: '傷や汚れあり／全体的に状態が悪い',
} as const;

const OUTER: GarmentCategory[] = ['ジャケット', 'コート', 'ニット'];
const LIGHT: GarmentCategory[] = ['Tシャツ', 'シャツ'];

/** 季節の倍率（月は 1〜12） */
export function seasonMult(category: GarmentCategory, month: number): { mult: number; note: string | null } {
  if (OUTER.includes(category)) {
    if (month >= 9 && month <= 12) return { mult: 1.1, note: '秋冬物の売りどき' };
    if (month >= 5 && month <= 8) return { mult: 0.85, note: '夏は秋冬物が売れにくい時期' };
  }
  if (LIGHT.includes(category)) {
    if (month >= 4 && month <= 8) return { mult: 1.1, note: '春夏物の売りどき' };
    if (month === 11 || month === 12 || month <= 2) return { mult: 0.9, note: '冬は薄手の服が売れにくい時期' };
  }
  return { mult: 1, note: null };
}

/** フリマアプリの最低出品価格（多くのアプリで300円） */
export const MIN_LISTING_PRICE = 300;

export const ORIGIN_LABEL: Record<string, string> = {
  JP: '日本', US: 'アメリカ', FR: 'フランス', IT: 'イタリア', UK: 'イギリス', DE: 'ドイツ', ES: 'スペイン', SE: 'スウェーデン',
  DK: 'デンマーク', NO: 'ノルウェー', FI: 'フィンランド', BE: 'ベルギー', NL: 'オランダ', CH: 'スイス', AT: 'オーストリア',
  CA: 'カナダ', AU: 'オーストラリア', NZ: 'ニュージーランド', KR: '韓国', CN: '中国', HK: '香港', TW: '台湾', IE: 'アイルランド',
  PT: 'ポルトガル', GR: 'ギリシャ', IS: 'アイスランド', SG: 'シンガポール', TH: 'タイ', BR: 'ブラジル', IN: 'インド', GE: 'ジョージア',
  PL: 'ポーランド', TR: 'トルコ', IL: 'イスラエル', ZA: '南アフリカ', MX: 'メキシコ', AR: 'アルゼンチン', RU: 'ロシア', UA: 'ウクライナ',
};

/** 区分ごとの「売れやすい場所」（中古市場）。店名は地図で探す検索語 */
export const TIER_MARKET: Record<TierId, { channels: string[]; shops: string[] }> = {
  luxury: { channels: ['ブランド買取店（鑑定士がいる店）', 'フリマアプリ（鑑定サービスつきの出品）', '質屋'], shops: ['コメ兵', 'ブランドオフ', '大黒屋'] },
  designer: { channels: ['デザイナーズ古着の買取店', 'フリマアプリ（ブランド名・シーズンで検索される）'], shops: ['RAGTAG', 'KINDAL', 'モードオフ', 'セカンドストリート'] },
  street: { channels: ['ストリート・スニーカー系の買取店', 'フリマアプリ（発売年・コラボ名を書く）'], shops: ['セカンドストリート', 'トレファクスタイル', 'RAGTAG'] },
  outdoor: { channels: ['アウトドア用品の買取店', 'フリマアプリ（モデル名と品番を書く）'], shops: ['セカンドストリート', 'トレファクスタイル', 'アウトドア 買取'] },
  sports: { channels: ['総合古着店', 'フリマアプリ（ヴィンテージは古着店も）'], shops: ['セカンドストリート', '古着屋'] },
  golf: { channels: ['ゴルフ用品の買取店', 'フリマアプリ'], shops: ['ゴルフパートナー', 'ゴルフ 買取'] },
  trad: { channels: ['古着店（アメカジ・ヴィンテージ）', 'フリマアプリ'], shops: ['古着屋', 'セカンドストリート'] },
  denim: { channels: ['ヴィンテージ古着店・デニム専門店', 'フリマアプリ（実寸・品番・色落ちの写真）'], shops: ['古着屋 デニム 買取', 'ベルベルジン'] },
  work: { channels: ['古着店（ワーク・アメカジ）', 'フリマアプリ'], shops: ['古着屋', 'セカンドストリート'] },
  select: { channels: ['総合古着店', 'フリマアプリ'], shops: ['セカンドストリート', 'トレファクスタイル'] },
  dept: { channels: ['総合古着店', 'フリマアプリ（クリーニング済みで）'], shops: ['セカンドストリート', 'トレジャーファクトリー'] },
  casual: { channels: ['まとめ売り（フリマアプリ）', '総合リユース店'], shops: ['セカンドストリート', 'ブックオフ'] },
  suit: { channels: ['店頭の下取り（割引券）', '総合リユース店'], shops: ['洋服の青山', 'AOKI'] },
  fast: { channels: ['まとめ売り', '回収・寄付（値がつきにくい）'], shops: ['ユニクロ 回収', 'H&M 回収'] },
  kids: { channels: ['子ども服のリサイクル店', 'フリマアプリ（サイズ別のセット売り）'], shops: ['子供服 買取', 'セカンドストリート'] },
  kidsfast: { channels: ['セット売り', '譲る・寄付'], shops: ['子供服 リサイクル'] },
  other: { channels: ['フリマアプリ（ブランド名で売り切れ価格を確認）', '総合古着店'], shops: ['セカンドストリート', '古着屋'] },
};
