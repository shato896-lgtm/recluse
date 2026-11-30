// フリーマーケット・蚤の市・骨董市の開催拠点（2026-11-15 に調査）。
// 定期開催（CURATED）＋ 公開開催実績から整備した会場別日程（GENERATED）。
// 定期開催はルールから次回日を自動計算。個別日程は日付で持つ。開催は天候などで変わるため必ず公式で確認。
import { nextDates, type Schedule } from '../lib/schedule';
import generated from './generated/fleaEvents.json';

export type Exhibit = 'individual' | 'dealer' | 'unknown';

export interface FleaMarket {
  id: string;
  name: string;
  pref: string;
  city: string;
  venue: string;
  lat?: number;
  lng?: number;
  address?: string;
  schedule: Schedule;
  hours?: string;
  scale?: string;
  goods: string; // 主に並ぶもの
  exhibit: Exhibit; // individual=個人で出店できる / dealer=業者中心（買う・見る向け）
  exhibitNote?: string;
  rain?: string;
  url?: string; // 公式または主催者ページ
  sourceUrl?: string; // 調べた掲載元
  contact?: string;
  checkedAt: string;
}

const C = '2026-11-15';

const CURATED: FleaMarket[] = [
  // 東京
  {
    id: 'oi', name: '東京シティ競馬 フリーマーケット（大井競馬場）', pref: '東京都', city: '品川区',
    lat: 35.59198, lng: 139.74223,
    venue: '大井競馬場 第1駐車場', address: '東京都品川区勝島2-1-2',
    schedule: { type: 'irregular', note: '主に土日（開催日は月ごとに公式で発表）' }, hours: '9:00〜14:30（2026年7月の例）',
    scale: '数百ブース', goods: '古着・雑貨・家具など', exhibit: 'individual',
    exhibitNote: '車での出店は指定券制（前月から販売・WEB抽選）', rain: '天候による中止は公式で告知',
    url: 'https://trx.jp/', checkedAt: C,
  },
  {
    id: 'ikesun', name: 'イケ・サンパーク フリーマーケット', pref: '東京都', city: '豊島区',
    lat: 35.72747, lng: 139.72228,
    venue: '東池袋 イケ・サンパーク', schedule: { type: 'dates', dates: ['2026-12-13'] }, hours: '9:00〜15:00',
    goods: '古着・生活雑貨など', exhibit: 'individual', exhibitNote: '出店料2,500円・要予約', rain: '雨天中止',
    url: 'https://www.recycler.org/', sourceUrl: 'https://www.nta.co.jp/kokunai/special/eventinfo/10606626.htm',
    contact: '東京リサイクル運動市民の会', checkedAt: C,
  },
  {
    id: 'kichijoji', name: 'MOTTAINAIフリーマーケット 吉祥寺パルコ', pref: '東京都', city: '武蔵野市',
    lat: 35.70364, lng: 139.57796,
    venue: '吉祥寺パルコ 屋上', schedule: { type: 'dates', dates: ['2026-12-06'] }, hours: '9:30〜14:00',
    goods: '古着・生活雑貨など', exhibit: 'individual', exhibitNote: '出店は主催者に予約',
    url: 'https://www.recycler.org/', contact: '東京リサイクル運動市民の会 03-3384-6666', checkedAt: C,
  },
  {
    id: 'musashimurayama', name: 'むさ村フリーマーケット', pref: '東京都', city: '武蔵村山市',
    lat: 35.74655, lng: 139.38516,
    venue: 'イオンモールむさし村山 つむぐひろば', schedule: { type: 'dates', dates: ['2026-11-21'] }, hours: '10:00〜15:00',
    goods: '古着・生活雑貨など', exhibit: 'individual', exhibitNote: '出店は主催者に予約',
    url: 'https://www.recycler.org/', sourceUrl: 'https://www.walkerplus.com/event/ar0313e580214/data.html',
    contact: '東京リサイクル運動市民の会', checkedAt: C,
  },
  {
    id: 'oedo', name: '大江戸骨董市', pref: '東京都', city: '千代田区ほか',
    venue: '回により会場が異なる（公式で確認）', schedule: { type: 'dates', dates: ['2026-11-23', '2026-12-12', '2026-12-20'] },
    goods: '骨董・古道具・古着・着物など', exhibit: 'dealer', exhibitNote: '業者の出店が中心。買う・見る向け',
    url: 'https://www.antique-market.jp/', sourceUrl: 'https://www.gotokyo.org/jp/spot/ev034/index.html', checkedAt: C,
  },
  {
    id: 'hanazono', name: '花園神社 青空骨董市', pref: '東京都', city: '新宿区',
    lat: 35.69276, lng: 139.70567,
    venue: '花園神社 境内', address: '東京都新宿区新宿5-17-3',
    schedule: { type: 'weekly', weekdays: [0] }, hours: '日の出〜夕方（15時頃から片付け）',
    scale: '約25〜30店', goods: '陶磁器・漆器・古銭・着物の生地など', exhibit: 'dealer',
    exhibitNote: '業者中心。祭礼・悪天候の日は休み', rain: '悪天候時は休み',
    sourceUrl: 'https://tokyocheapo.com/events/hanazono-antique-market-zh_tw/', checkedAt: C,
  },
  {
    id: 'tokyo-nominoichi', name: '東京蚤の市', pref: '東京都', city: '立川市',
    lat: 35.71226, lng: 139.39432,
    venue: '国営昭和記念公園 みどりの文化ゾーン ゆめひろば（2026年秋）',
    schedule: { type: 'irregular', note: '年2回（春・秋）。2026年秋は10/31〜11/3に開催済み' }, hours: '9:30〜16:30（2026年秋）',
    scale: '約300〜350組', goods: '古道具・古着・器・本・クラフト', exhibit: 'dealer', exhibitNote: '入場有料。出店は審査制のショップ・作家中心',
    sourceUrl: 'https://www.timeout.jp/tokyo/ja/things-to-do/tokyo-flea-market', checkedAt: C,
  },
  // 神奈川
  {
    id: 'mm-vintage', name: 'Vintage & Artisan Market in みなとみらい', pref: '神奈川県', city: '横浜市',
    lat: 35.46178, lng: 139.62811,
    venue: '横浜シンフォステージ', address: '横浜市西区みなとみらい5-1-2',
    schedule: { type: 'dates', dates: ['2026-11-21', '2026-11-22', '2026-11-23'] }, hours: '12:00〜17:00',
    goods: '古着・アンティーク雑貨・アクセサリー・ハンドメイド', exhibit: 'dealer', exhibitNote: '出店方法は主催者に確認',
    rain: '雨天決行・荒天中止', url: 'https://minatomirai.vintage-artisan-market.com/', contact: '080-5223-0740',
    sourceUrl: 'https://www.welcome.city.yokohama.jp/eventinfo/ev_detail.php?bid=yw12725', checkedAt: C,
  },
  // 愛知
  {
    id: 'osu', name: '大須観音 骨董市', pref: '愛知県', city: '名古屋市',
    lat: 35.15983, lng: 136.89957,
    venue: '大須観音 境内', address: '名古屋市中区大須2-21-47',
    schedule: { type: 'monthlyDays', days: [18, 28] }, hours: '早朝〜16:00頃', scale: '約60店',
    goods: '骨董・古道具・古着など', exhibit: 'dealer', rain: '雨天でも開催（変更あり）',
    url: 'https://www.osu-kannon.jp/', sourceUrl: 'https://www.nagoya-info.jp/spot/detail/13/', checkedAt: C,
  },
  // 京都
  {
    id: 'toji', name: '東寺 弘法市', pref: '京都府', city: '京都市',
    lat: 34.98063, lng: 135.74772,
    venue: '東寺 境内', address: '京都市南区九条町1',
    schedule: { type: 'monthlyDays', days: [21] }, hours: '7:00〜16:00頃', scale: '約1,000店',
    goods: '骨董・古着・着物・雑貨・植木', exhibit: 'dealer', rain: '雨天決行',
    url: 'https://toji.or.jp/', sourceUrl: 'https://ja.kyoto.travel/event/single.php?event_id=5128', checkedAt: C,
  },
  {
    id: 'kitano', name: '北野天満宮 天神市', pref: '京都府', city: '京都市',
    lat: 35.03048, lng: 135.73492,
    venue: '北野天満宮 境内と周辺', address: '京都市上京区馬喰町',
    schedule: { type: 'monthlyDays', days: [25] }, scale: '約1,000軒',
    goods: '古着の着物・骨董・植木', exhibit: 'dealer',
    url: 'https://kitanotenmangu.or.jp/', sourceUrl: 'https://ja.kyoto.travel/times/morning/article/single.php?id=539', checkedAt: C,
  },
  // 大阪
  {
    id: 'shitennoji', name: '四天王寺 大師会・太子会', pref: '大阪府', city: '大阪市',
    lat: 34.65472, lng: 135.5168,
    venue: '四天王寺 境内', address: '大阪市天王寺区四天王寺1-11-18',
    schedule: { type: 'monthlyDays', days: [21, 22] }, hours: '8:00頃〜', scale: '約300店',
    goods: '骨董・生活雑貨・露店', exhibit: 'dealer',
    url: 'https://www.shitennoji.or.jp/', sourceUrl: 'https://osaka-info.jp/spot/shitennoji/', checkedAt: C,
  },
  {
    id: 'hanazono-park', name: '花園中央公園フリーマーケット', pref: '大阪府', city: '東大阪市',
    lat: 34.6691, lng: 135.62893,
    venue: '花園中央公園', schedule: { type: 'nthWeekday', nth: [3], weekday: 0, months: [1, 3, 5, 7, 9, 11] },
    hours: '10:00〜15:00', goods: '古着・生活雑貨など', exhibit: 'individual', exhibitNote: '出店は管理事務所に確認',
    rain: '雨天中止（小雨決行）・振替なし', contact: '花園中央公園管理事務所 072-960-3426', checkedAt: C,
  },
  // 福岡
  {
    id: 'kokura', name: 'こくらdeフリマ', pref: '福岡県', city: '北九州市',
    lat: 33.88172, lng: 130.87379,
    venue: '勝山公園 大芝生広場', schedule: { type: 'dates', dates: ['2027-03-21'] },
    goods: '古着・生活雑貨など', exhibit: 'individual', exhibitNote: '出店は実行委員会に確認',
    url: 'https://www.city.kitakyushu.lg.jp/kokurakita/vw2100127.html', contact: 'こくらdeフリマ実行委員会 093-772-3223', checkedAt: C,
  },
  {
    id: 'kokura-vintage', name: '北九州グランマーケット & KOKURA FURUGI VINTAGE', pref: '福岡県', city: '北九州市',
    lat: 33.88172, lng: 130.87379,
    venue: '小倉 勝山公園周辺', schedule: { type: 'dates', dates: ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'] },
    goods: '古着・ヴィンテージ・雑貨', exhibit: 'dealer', exhibitNote: '春・秋の年2回開催',
    sourceUrl: 'https://www.crossroadfukuoka.jp/event/11370', checkedAt: C,
  },
  {
    id: 'lohas-fukuoka', name: 'ロハスパーク福岡 @舞鶴公園', pref: '福岡県', city: '福岡市',
    lat: 33.5846, lng: 130.38268,
    venue: '舞鶴公園 三ノ丸広場', schedule: { type: 'dates', dates: ['2026-11-21', '2026-11-22', '2026-11-23'] },
    goods: 'ハンドメイド・アンティーク', exhibit: 'dealer', checkedAt: C,
  },
];

/** 公開開催実績から整備した個別開催データ */
interface GenEvent {
  id: string;
  kind: 'flea' | 'antique';
  name: string;
  pref: string;
  city: string;
  venue: string;
  address: string;
  dates: string[];
  hours: string | null;
  shops: number | null;
  lat: number | null;
  lng: number | null;
}

const norm = (x: string) => x.replace(/[\s・．.。（）()【】「」『』◎★☆⭐︎#＃-]/g, '').toLowerCase();
const CURATED_KEYS = ['弘法市', '天神市', '四天王寺', '大須観音', '花園神社', '大井競馬場', 'イケサンパーク', 'むさ村', '大江戸骨董市', '吉祥寺パルコ', '花園中央公園', 'こくらdeフリマ', '勝山公園大芝生広場'];

const GENERATED: FleaMarket[] = (generated as GenEvent[])
  .filter((e) => !CURATED_KEYS.some((k) => norm(e.name).includes(norm(k))))
  .map((e) => ({
    id: `f${e.id}`,
    name: e.name.replace(/^[.．◎★☆⭐︎\s]+/, '').replace(/[\s　]+/g, ' ').trim(),
    pref: e.pref,
    city: e.city,
    venue: e.venue.replace(/[\s　]+/g, ' ').trim(),
    address: e.address,
    lat: e.lat ?? undefined,
    lng: e.lng ?? undefined,
    schedule: { type: 'dates', dates: e.dates },
    hours: e.hours ?? undefined,
    scale: e.shops ? `約${e.shops}店` : undefined,
    goods: e.kind === 'antique' ? '骨董・古道具・古着など' : '古着・生活雑貨など',
    exhibit: e.kind === 'antique' ? 'dealer' : 'individual',
    exhibitNote: '出店の募集・条件は主催者に確認',
    checkedAt: C,
  }));

export const FLEA_MARKETS: FleaMarket[] = [...CURATED, ...GENERATED];

/** 次の開催が近い順。pref を指定するとその都道府県だけ */
export function upcomingMarkets(pref: string | null, limit = 50, individualOnly = false, from = new Date()) {
  return FLEA_MARKETS.filter((m) => (!pref || m.pref === pref) && (!individualOnly || m.exhibit === 'individual'))
    .map((m) => ({ m, date: nextDates(m.schedule, from, 1)[0] }))
    .filter((x): x is { m: FleaMarket; date: Date } => !!x.date)
    .sort((a, b) => +a.date - +b.date)
    .slice(0, limit);
}

/** フリマ情報を探せる公的・主催者ページ */
export const FLEA_INFO_LINKS = [
  { label: '東京リサイクル運動市民の会（都内のフリマ主催）', url: 'https://www.recycler.org/' },
  { label: 'MOTTAINAI フリーマーケット', url: 'https://www.mottainai.info/jp/event/fleamarket/' },
  { label: '札幌市 フリーマーケットに参加しませんか', url: 'https://www.city.sapporo.jp/seiso/hurima.html' },
];
