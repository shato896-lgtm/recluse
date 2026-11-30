// 外部サービス（プロに頼む・売る・寄付する・作品を売る など）。2026-11 調査。
// URL を確認できたものは公式ページ、確信が持てないものは「検索」「地図」で利用者に確かめてもらう。
import { mapsSearch } from './config';

export type ServiceGroup = 'repair' | 'remake' | 'sell' | 'give' | 'learn';

export interface Service {
  id: string;
  group: ServiceGroup;
  name: string;
  desc: string;
  url: string;
  linkLabel: string; // 「公式」「地図で探す」「検索」
  price?: string; // 料金の目安（調べた範囲）
}

const search = (q: string) => 'https://www.google.com/search?q=' + encodeURIComponent(q);

export const SERVICES: Service[] = [
  // ── プロに直してもらう ──
  { id: 'repair-shop', group: 'repair', name: '洋服のお直し店', desc: '裾上げ・丈詰め・ファスナー交換・ウエスト詰めなど。チェーン店は駅ビルや商業施設に多い', url: mapsSearch('洋服 お直し'), linkLabel: '近くの店を地図で探す', price: 'ズボンのファスナー交換 1,200〜1,800円前後が目安' },
  { id: 'kakehagi', group: 'repair', name: 'かけはぎ（虫食い・穴の修理）', desc: '同じ生地の糸で織り込むように穴をふさぐ専門技術。スーツやコートの小さな穴向け', url: mapsSearch('かけはぎ'), linkLabel: '地図で探す' },
  { id: 'stain-pro', group: 'repair', name: 'クリーニング店のシミ抜き', desc: '家で落ちない古いシミや黄ばみは、シミ抜き対応のクリーニング店に相談', url: mapsSearch('シミ抜き クリーニング'), linkLabel: '地図で探す' },
  { id: 'rewear', group: 'repair', name: '京都紋付 REWEAR（黒染め）', desc: '色あせ・シミが目立つ服を深い黒に染め替える郵送サービス。染められる素材が50%以上必要', url: 'https://k-rewear.jp/', linkLabel: '公式', price: 'Tシャツ 2,750円〜／シャツ 4,730円〜／ジャケット 6,600円〜（記事掲載時）' },
  { id: 'reuniqlo-studio', group: 'repair', name: 'RE.UNIQLO STUDIO', desc: '一部のユニクロ店舗で、刺しゅうによる穴直し・シミ隠し、刺し子の補修を受け付け', url: 'https://www.uniqlo.com/jp/ja/special-feature/sustainability/re-uniqlo-studio', linkLabel: '公式', price: '穴直し・シミ隠し 700円〜（記事掲載時）' },
  { id: 'brand-repair', group: 'repair', name: 'アウトドアブランドの修理', desc: 'パタゴニア、ザ・ノース・フェイスなどは自社製品の修理を受け付けている。購入店や公式で確認', url: search('アウトドアウェア 修理 受付 公式'), linkLabel: '検索' },

  // ── リメイクを頼む・作品を売る ──
  { id: 'remake-order', group: 'remake', name: 'リメイクの依頼（着物・思い出の服）', desc: '着物から洋服、子ども服から小物などをオーダーで作り替える工房。施工例・料金・解き代を確認', url: search('洋服 リメイク 依頼 オーダー'), linkLabel: '検索', price: '着物リメイク 1万円〜が目安（工房により異なる）' },
  { id: 'creema', group: 'remake', name: 'Creema（ハンドメイド作品の販売）', desc: 'リメイクした作品を出品・販売できるマーケット', url: 'https://www.creema.jp/', linkLabel: '公式' },
  { id: 'minne', group: 'remake', name: 'minne（ハンドメイド作品の販売）', desc: 'リメイク作品を出品・販売できるマーケット', url: 'https://minne.com/', linkLabel: '公式' },

  // ── 売る ──
  { id: 'mercari', group: 'sell', name: 'メルカリ', desc: '最も利用者が多いフリマアプリ。売り切れ価格で相場を調べられる', url: 'https://jp.mercari.com/', linkLabel: '公式' },
  { id: 'rakuma', group: 'sell', name: 'ラクマ', desc: '楽天のフリマアプリ', url: 'https://fril.jp/', linkLabel: '公式' },
  { id: 'paypay-flea', group: 'sell', name: 'Yahoo!フリマ', desc: 'Yahoo!のフリマアプリ', url: 'https://paypayfleamarket.yahoo.co.jp/', linkLabel: '公式' },
  { id: 'secondstreet', group: 'sell', name: '2nd STREET（店頭・宅配買取）', desc: 'ノーブランドも含め幅広く買取。店頭のほか宅配買取あり', url: 'https://www.2ndstreet.jp/', linkLabel: '公式' },
  { id: 'trefac', group: 'sell', name: 'トレファクスタイル（宅配買取）', desc: 'ノーブランドの古着も1点ずつ査定。まとめて売りたいとき向け', url: search('トレファクスタイル 宅配買取'), linkLabel: '検索' },
  { id: 'ragtag', group: 'sell', name: 'RAGTAG（ブランド古着の買取）', desc: 'デザイナーズ・ブランド古着向け', url: 'https://www.ragtag.jp/', linkLabel: '公式' },
  { id: 'komehyo', group: 'sell', name: 'KOMEHYO（ブランド品の買取）', desc: 'ハイブランドの服・バッグ向け', url: 'https://komehyo.jp/', linkLabel: '公式' },
  { id: 'bookoff', group: 'sell', name: 'BOOKOFF（衣類の買取・引き取り）', desc: '衣類を扱う店舗で1点から。値がつかないものも引き取りあり', url: 'https://www.bookoff.co.jp/', linkLabel: '公式' },

  // ── 譲る・寄付する ──
  { id: 'jmty', group: 'give', name: 'ジモティー', desc: '近くの人に無料・少額で譲れる地域の掲示板。手渡しなら送料なし', url: 'https://jmty.jp/', linkLabel: '公式' },
  { id: 'vaccine', group: 'give', name: '古着deワクチン', desc: '専用キット（有料）で送ると、途上国へのワクチン寄付につながる', url: 'https://furugidevaccine.etsl.jp/', linkLabel: '公式' },
  { id: 'kids-fund', group: 'give', name: 'こども服みらいファンド', desc: '子ども服の査定額を、子どもの貧困解消を目指す基金に寄付する仕組み', url: search('こども服みらいファンド'), linkLabel: '検索' },
  { id: 'uniform-reuse', group: 'give', name: '制服・学用品のリユース', desc: '自治体（例：東京都中央区「りゆぽ〜と」、堺市「Re制服」）や学校・PTAの譲渡会、制服リユース店', url: search('制服 リユース 譲渡'), linkLabel: '地域で検索' },
  { id: 'donation-guide', group: 'give', name: '古着の寄付先を探す', desc: '団体ごとに受け付ける品目・送料・方法が違う。必ず受付条件を確認してから送る', url: 'https://eleminist.com/article/3376', linkLabel: '寄付先の一覧（記事）' },

  // ── 知る ──
  { id: 'env-fashion', group: 'learn', name: '環境省 サステナブルファッション', desc: '衣類の大量廃棄の現状や、国の取り組み・事例集', url: 'https://www.env.go.jp/policy/sustainable_fashion/', linkLabel: '公式' },
];

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id);
export const servicesByGroup = (g: ServiceGroup) => SERVICES.filter((s) => s.group === g);
