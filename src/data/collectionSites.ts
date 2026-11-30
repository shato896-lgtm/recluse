// 衣類の回収先データ（2026-11-15 に調査）。
// - source: 'official' = 自治体・企業の公式ページの記載から / 'secondary' = ニュース・まとめ記事から（公式で要確認）
// - 条件は変わることがあるため、画面では必ず公式ページへのリンクと確認日を出す。
// - Gemini にはこの一覧だけを渡し、回収先を作り出させない。
import type { CollectTraits } from '../types';
import type { Schedule } from '../lib/schedule';
import type { GeoPoint } from '../lib/geo';

export type CollectRule = Exclude<keyof CollectTraits, 'material'>;

export const RULE_LABEL: Record<CollectRule, string> = {
  dirty: '汚れ・臭い',
  wet: '濡れ・湿り',
  torn: '破れ・穴',
  padded: 'ダウン・中綿入り',
  leather: '革・合皮',
  underwear: '下着・靴下・水着',
  uniform: '制服・作業着',
  synthetic: 'フリース・ジャージ等の合成繊維',
  knit: 'ニット',
};

export type CollectionKind = 'store' | 'mail' | 'city';

export interface CollectionSite {
  id: string;
  kind: CollectionKind;
  name: string;
  org: string;
  pref?: string; // kind === 'city' のとき
  city?: string;
  place: string;
  when: string; // 受付日時・頻度
  accepts: string;
  rejects: string;
  rules: CollectRule[]; // 出せない条件（AIの判定と照合する）
  brandOnly?: string[]; // 自社製品のみの場合のブランド名（表記ゆれ含む）
  perk?: string; // 特典
  campaign?: boolean; // キャンペーン期間のみ
  schedule?: Schedule; // 定期開催なら次回日を計算
  url: string;
  extraUrls?: { label: string; url: string }[];
  mapQuery?: string; // Googleマップ検索語（近くの店舗を探す）
  points?: GeoPoint[]; // 持ち込み拠点の位置（地図に表示）
  source: 'official' | 'secondary';
  checkedAt: string;
}

const C = '2026-11-15';

export const COLLECTION_SITES: CollectionSite[] = [
  // ─────────── 全国の店頭回収 ───────────
  {
    id: 'hm', kind: 'store', name: 'H&M 店頭の衣類回収', org: 'H&M',
    place: '全国のH&M店舗', when: '常設（営業時間内）',
    accepts: 'ブランド・状態を問わず衣類、シーツ・カーテン・タオルなどの布製品',
    rejects: '皮革製品、靴、アクセサリー', rules: ['leather'],
    perk: '1袋ごとに次回使えるクーポン（H&Mメンバー登録が必要）',
    url: 'https://www2.hm.com/ja_jp/sustainability-at-hm/our-work/close-the-loop.html',
    mapQuery: 'H&M', source: 'secondary', checkedAt: C,
  },
  {
    id: 'zara', kind: 'store', name: 'ZARA 衣類回収プログラム', org: 'ZARA',
    place: '全国のZARA店舗の回収コンテナ', when: '常設',
    accepts: 'ブランドを問わない衣類、家庭用の布製品、靴、アクセサリー（状態が良くなくても可）',
    rejects: '記載なし（店頭で確認）', rules: [],
    url: 'https://www.zara.com/jp/ja/sustainability-clothing-collection-mkt4892.html',
    mapQuery: 'ZARA', source: 'secondary', checkedAt: C,
  },
  {
    id: 'aeon', kind: 'store', name: 'イオン 衣料品の常設回収', org: 'イオングループ',
    place: '全国約700か所（イオン・イオンモール・イオンタウン・フジ等）', when: '2026年3月から常設',
    accepts: '衣料品、ベルト・腕時計・ゲームソフト・フィギュアなどの雑貨',
    rejects: '店舗で異なる。例：さいたま市のイオンモールでは肌着・靴下・水着・着物・靴・制服、破れ・シミ・毛玉の多いものは不可',
    rules: ['underwear', 'uniform', 'torn', 'dirty'],
    url: 'https://aeontohoku.co.jp/company/uploads/News/news_20260305_1.pdf',
    extraUrls: [{ label: 'さいたま市の案内', url: 'https://www.city.saitama.lg.jp/006/014/008/003/014/006/p124053.html' }],
    mapQuery: 'イオン', source: 'official', checkedAt: C,
  },
  {
    id: 'takashimaya', kind: 'store', name: '高島屋 Depart de Loop', org: '高島屋',
    place: '高島屋各店', when: '2024年5月から常時回収',
    accepts: '衣料品（デニム・カシミヤ・ビジネススーツ含む）。コスメ・羽毛ふとんも常設回収',
    rejects: '店頭で確認', rules: [],
    perk: 'キャンペーン期間はお買物券などの特典あり',
    url: 'https://www.takashimaya.co.jp/store/special/depart_de_loop/',
    mapQuery: '高島屋', source: 'official', checkedAt: C,
  },
  {
    id: 'uniqlo', kind: 'store', name: 'RE.UNIQLO 服の回収', org: 'ユニクロ・GU',
    place: '全国のユニクロ店舗の回収ボックス', when: '常設',
    accepts: 'ユニクロ・GU・PLSTで販売した衣類', rejects: '他社製品',
    rules: [], brandOnly: ['UNIQLO', 'ユニクロ', 'GU', 'ジーユー', 'PLST', 'プラステ'],
    perk: 'ダウン商品の回収時に500円デジタルクーポン（実施時）',
    url: 'https://www.uniqlo.com/jp/ja/contents/sustainability/planet/clothes_recycling/re-uniqlo/',
    mapQuery: 'ユニクロ', source: 'official', checkedAt: C,
  },
  {
    id: 'muji', kind: 'store', name: '無印良品 衣料品の回収', org: '無印良品',
    place: '対象の無印良品店舗（店舗により対象が異なる）', when: '常設（ReMUJI WEEKなど期間施策あり）',
    accepts: '無印良品で販売した衣料品全般', rejects: '下着・靴下・靴・バッグ・帽子などの服飾雑貨、他社製品',
    rules: ['underwear'], brandOnly: ['無印良品', 'MUJI'],
    perk: 'MUJI GOOD PROGRAMで10ポイント（1日1回）',
    url: 'https://www.muji.com/jp/ja/special-feature/other/recycle/',
    mapQuery: '無印良品', source: 'official', checkedAt: C,
  },
  {
    id: 'tnf', kind: 'store', name: 'THE NORTH FACE / HELLY HANSEN 古着回収', org: 'ゴールドウイン',
    place: 'THE NORTH FACE・HELLY HANSENの一部店舗', when: '常設（2015年から）',
    accepts: 'ブランドを問わない古着', rejects: '下着、靴、靴下、帽子、手袋',
    rules: ['underwear'], perk: '1回につき500円分のクーポン',
    url: 'https://www.goldwin.co.jp/store/blog/i/?article_id=844332',
    mapQuery: 'THE NORTH FACE', source: 'secondary', checkedAt: C,
  },
  {
    id: 'snowpeak', kind: 'store', name: 'スノーピーク リサイクル回収', org: 'スノーピーク',
    place: 'スノーピーク直営店', when: '記載なし（店頭で確認）',
    accepts: 'ブランドを問わない衣料品、テント、タープ、シュラフ', rejects: '靴、カバン、アクセサリー',
    rules: [], perk: 'オリジナルステッカー',
    url: 'https://www.snowpeak.co.jp/sp/recycle/', mapQuery: 'スノーピーク 直営店', source: 'secondary', checkedAt: C,
  },
  {
    id: 'aoyama', kind: 'store', name: '洋服の青山 ウエアシフト', org: '洋服の青山',
    place: '全国の洋服の青山の回収ボックス', when: '常設（2023年10月から）',
    accepts: '古着（他社製品も可）', rejects: '店頭で確認', rules: [], perk: 'クーポン券',
    url: 'https://www.y-aoyama.jp/service/recycle.html', mapQuery: '洋服の青山', source: 'secondary', checkedAt: C,
  },
  {
    id: 'ships', kind: 'store', name: 'SHIPS 古着回収ボックス（BRING）', org: 'SHIPS',
    place: '全国のSHIPS（KIDS店舗を除く）', when: '常設（2022年11月から）',
    accepts: '繊維製品の古着', rejects: '靴・バッグなど繊維以外',
    rules: ['leather'], url: 'https://www.shipsltd.co.jp/news/detail.aspx?news=info221130',
    mapQuery: 'SHIPS', source: 'secondary', checkedAt: C,
  },
  {
    id: 'urban', kind: 'store', name: 'アーバンリサーチ commpost 回収', org: 'アーバンリサーチ',
    place: '全国のアーバンリサーチ店舗', when: '常設',
    accepts: '自社の「commpost」製品', rejects: '対象製品以外',
    rules: [], brandOnly: ['URBAN RESEARCH', 'アーバンリサーチ', 'commpost'],
    url: 'https://www.urban-research.co.jp/special/commpost/collection/', mapQuery: 'アーバンリサーチ', source: 'secondary', checkedAt: C,
  },
  {
    id: 'onward', kind: 'store', name: 'オンワード グリーンキャンペーン', org: 'オンワード樫山',
    place: '全国の百貨店内のオンワード樫山店舗', when: '常設（365日受付）',
    accepts: 'オンワード樫山の衣料品（1回10点まで）', rejects: '他社製品',
    rules: [], brandOnly: ['ONWARD', 'オンワード', '組曲', '23区', 'ICB', 'J.PRESS', 'any SiS', '自由区', 'GOTAIRIKU', '五大陸'],
    perk: 'オンワードグリーンポイント500ポイント',
    url: 'https://www.onward.co.jp/green_campaign/information/', mapQuery: 'オンワード 百貨店', source: 'secondary', checkedAt: C,
  },
  {
    id: 'patagonia', kind: 'store', name: 'パタゴニア 製品回収', org: 'パタゴニア',
    place: '全国のパタゴニア店舗（郵送も可・送料自己負担）', when: '常設',
    accepts: 'パタゴニア製品', rejects: '他社製品', rules: [], brandOnly: ['patagonia', 'パタゴニア'],
    url: 'https://cs.patagonia.jp/s/article/000002251', mapQuery: 'パタゴニア', source: 'secondary', checkedAt: C,
  },
  {
    id: 'ecoff', kind: 'store', name: '大丸・松坂屋 ECOFF', org: '大丸・松坂屋',
    place: '各地の大丸・松坂屋', when: 'キャンペーン期間のみ', campaign: true,
    accepts: '不要な衣料品、靴、バッグ', rejects: 'キャンペーンごとに確認', rules: [],
    perk: '500円分クーポンなど（実施時）',
    url: 'https://dmdepart.jp/ecoff/campaign/', mapQuery: '大丸 松坂屋', source: 'secondary', checkedAt: C,
  },
  {
    id: 'world', kind: 'store', name: 'ワールド エコロモ キャンペーン', org: 'ワールド',
    place: 'ワールドの対象店舗（オンライン回収の回もあり）', when: '半年に1回ほどの期間限定', campaign: true,
    accepts: '婦人・紳士・子ども服（他社製品も可の回あり）、1人9点まで', rejects: '回ごとに確認', rules: [],
    url: 'https://eleminist.com/article/4195', source: 'secondary', checkedAt: C,
  },
  {
    id: 'aoki', kind: 'store', name: 'AOKI・ORIHICA 衣類の回収・下取り', org: 'AOKI',
    place: 'AOKI・ORIHICA の店舗（回収BOX「OKAERIエコBOX」を順次設置）', when: '常設（下取りは通年。期間限定キャンペーンあり）',
    accepts: 'スーツ・ワイシャツなどの衣類（ORIHICAの下取りは他社製品も可）', rejects: '店頭で確認', rules: [],
    perk: '下取り1点ごとに割引チケット（ORIHICA）',
    url: 'https://ir.aoki-hd.co.jp/ja/news/topics/topics20241023aoori/main/0/link/aoki20241023_okaeriecobox.pdf',
    mapQuery: 'AOKI', source: 'official', checkedAt: C,
  },
  {
    id: 'keio', kind: 'store', name: '京王線 古着回収ボックス（FASHION X）', org: '京王電鉄',
    place: '下北沢・明大前など京王線・井の頭線の一部の駅、京王プラザホテル', when: '設置場所の利用時間内',
    accepts: '洗濯した衣類（紙袋・ビニール袋に入れて）', rejects: '靴、下着、寝具、敷物、事業者の作業着',
    rules: ['underwear', 'uniform', 'dirty'],
    url: 'https://www.timeout.jp/tokyo/ja/news/reuse-recycling-and-upcycling-used-clothings-at-keio-line-inokashira-line-050724',
    points: [{ label: '下北沢駅', lat: 35.66127, lng: 139.66692 }, { label: '明大前駅', lat: 35.66838, lng: 139.65089 }, { label: '京王プラザホテル', lat: 35.68983, lng: 139.69441 }],
    source: 'secondary', checkedAt: C,
  },
  {
    id: 'shimamura', kind: 'store', name: 'しまむらグループ 衣料品回収', org: 'しまむら',
    place: 'しまむらグループの店舗（離島など一部を除く）', when: '期間限定（2026年は4/6〜4/19に全店で実施。年数回）', campaign: true,
    accepts: '衣料品全般（他社製品も可。洗濯してポケットを確認）', rejects: '下着・靴下・靴、バッグ・帽子などの服飾雑貨、寝具、革製品、濡れ・著しい汚れ',
    rules: ['underwear', 'leather', 'wet', 'dirty'],
    url: 'https://animeanime.jp/release/prtimes/20260406/280360.html', mapQuery: 'しまむら', source: 'secondary', checkedAt: C,
  },
  {
    id: 'bookoff', kind: 'store', name: 'BOOKOFF 衣類の引き取り', org: 'ブックオフ',
    place: '衣類を扱うBOOKOFF店舗', when: '店舗の営業時間',
    accepts: 'ブランドを問わない衣類（1点から。値がつかないものも引き取り）', rejects: '店舗で確認', rules: [],
    url: 'https://bookoffgroup.co.jp/en/sustainability/top-en/environment/', mapQuery: 'ブックオフ 衣類', source: 'secondary', checkedAt: C,
  },
  {
    id: 'wacoal', kind: 'store', name: 'ワコール ブラリサイクル', org: 'ワコール',
    place: '百貨店・量販店・直営店など約700店舗、ワコールウェブストア（郵送・通年）', when: '店頭は2026年10月1日〜2027年3月31日', campaign: true,
    accepts: 'ブラジャーのみ（他社製も可。洗濯して袋に入れ封をする）', rejects: 'ブラジャー以外', rules: [],
    url: 'https://www.wacoal.jp/news/newsrelease/files/9eaac813122e5e1788bafcf5ec85a963_3.pdf', mapQuery: 'ワコール', source: 'official', checkedAt: C,
  },
  {
    id: 'passto', kind: 'store', name: 'PASSTO 回収ボックス', org: 'ECOMMIT',
    place: '商業施設・郵便局・マンションなど全国1,000か所以上', when: '常設（設置場所の営業時間内）',
    accepts: '衣類、ファッション雑貨（キャップ・ベルト・バックパック等）、ホビー用品など',
    rejects: '著しく汚れているもの、カビ・臭いがひどいもの、衛生上問題のある下着類', rules: ['dirty', 'underwear'],
    url: 'https://passto.jp/', extraUrls: [{ label: 'ボックス設置場所の地図', url: 'https://passto.jp/box#map' }],
    source: 'official', checkedAt: C,
  },

  // ─────────── 宅配（全国どこからでも） ───────────
  {
    id: 'passto-mail', kind: 'mail', name: '宅配PASSTO', org: 'ECOMMIT',
    place: '自宅から発送（LINEで集荷依頼）', when: '随時',
    accepts: '100種類以上（衣類・バッグ・帽子・アクセサリー・おもちゃ等）',
    rejects: '著しい汚れ、カビ・ひどい臭い、衛生上問題のある下着類', rules: ['dirty', 'underwear'],
    url: 'https://passto.jp/', source: 'official', checkedAt: C,
  },
  {
    id: 'vaccine', kind: 'mail', name: '古着deワクチン', org: '日本リユースシステム',
    place: '専用回収キット（有料）で発送', when: '随時',
    accepts: '衣類、靴、バッグ、アクセサリーなど', rejects: '公式サイトで確認', rules: [],
    perk: '回収1口ごとに途上国へワクチンを寄付',
    url: 'https://furugidevaccine.etsl.jp/', source: 'secondary', checkedAt: C,
  },
  {
    id: 'furugibaton', kind: 'mail', name: 'アーバンリサーチ 古着バトン', org: 'アーバンリサーチ',
    place: 'オンラインで回収キットを購入して発送', when: '随時',
    accepts: '古着全般', rejects: 'ベビー服、下着など', rules: ['underwear'],
    url: 'https://www.urban-research.co.jp/special/furugibaton/', source: 'secondary', checkedAt: C,
  },

  // ─────────── 自治体 ───────────
  {
    id: 'sapporo', kind: 'city', pref: '北海道', city: '札幌市', name: '古着の無料回収', org: '札幌市',
    place: '各清掃事務所（中央を除く）、処理場管理事務所、地区リサイクルセンター（北・厚別・南・西）',
    when: '各施設の利用時間内に持ち込み（郵送・引き取りなし）',
    accepts: '洗濯済みでタンスにしまえる状態の衣類（ワイシャツ・背広・セーター・ズボン・コート・ジャンパー・革製の衣類・ネクタイ等）',
    rejects: 'ひどい汚れ、濡れ、臭い、破れや穴、シーツ・タオル等、下着・靴下、会社の制服、マジックでの記名',
    rules: ['dirty', 'wet', 'torn', 'underwear', 'uniform'],
    url: 'https://www.city.sapporo.jp/seiso/gomi/genryo/furugi.html',
    extraUrls: [{ label: '衣類を回収する店舗・団体', url: 'https://www.city.sapporo.jp/seiso/furugi_minkan.html' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'sendai', kind: 'city', pref: '宮城県', city: '仙台市', name: '紙類・布類の拠点回収', org: '仙台市',
    place: '集団資源回収、公共施設の資源回収庫、リユース品回収ボックス「R-LOOP」、葛岡・今泉リサイクルプラザ、宮城野・太白・泉環境事業所',
    when: '施設の開館日・開庁日',
    accepts: '洗濯して乾いた古着・古布（透明な袋に入れる）', rejects: '濡れたもの、汚れたもの。布団は粗大ごみ',
    rules: ['wet', 'dirty'],
    url: 'https://www.city.sendai.jp/haiki-shido/kurashi/machi/genryo/gomi/shokai/annai.html',
    points: [{ label: '葛岡リサイクルプラザ', lat: 38.27525, lng: 140.81242 }, { label: '今泉リサイクルプラザ', lat: 38.20338, lng: 140.92608 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'saitama', kind: 'city', pref: '埼玉県', city: 'さいたま市', name: '資源物2類（繊維）の収集', org: 'さいたま市',
    place: '決められた収集所', when: '週1回・当日朝8時30分まで（雨の日は次週に回すか濡れないよう透明袋で）',
    accepts: '古着、古布、タオル、タオルケット、毛布、カーテン、スーツ、コート、セーターなど',
    rejects: '布団・クッション・ぬいぐるみ、羽毛・わた入り、ひどい汚れ、穴が開いて再使用できないもの',
    rules: ['dirty', 'wet', 'torn', 'padded'],
    url: 'https://www.city.saitama.lg.jp/001/006/010/003/p001910.html',
    source: 'official', checkedAt: C,
  },
  {
    id: 'chiba', kind: 'city', pref: '千葉県', city: '千葉市', name: '資源物（古紙・布類）の収集', org: '千葉市',
    place: '地域のごみステーション（集団回収があればそちらを優先）', when: '週1回・朝8時まで。雨天・雨天予報時は出せない',
    accepts: 'まだ着られる、洗濯済みで清潔な衣類（透明な袋で）',
    rejects: '綿・羽毛入り、革類、下着・水着、制服・作業着・運動着、手作りの衣類、フリース、かばん・靴下・手袋、汚れたもの',
    rules: ['dirty', 'wet', 'padded', 'leather', 'underwear', 'uniform', 'synthetic'],
    url: 'https://www.city.chiba.jp/kankyo/junkan/shushugyomu/koshi-nunorui.html',
    source: 'official', checkedAt: C,
  },
  {
    id: 'shinjuku', kind: 'city', pref: '東京都', city: '新宿区', name: '洋服ポスト', org: '新宿区',
    place: '新宿リサイクル活動センター（高田馬場4-10-2）、西早稲田リサイクル活動センター（西早稲田3-19-5）',
    when: '毎月第3土曜日 13:00〜15:00（変更・中止あり）',
    accepts: '衣類（背広・セーター・着物も可）、毛布・シーツ・タオル、左右そろった靴、ぬいぐるみ、ベルト・バッグ・帽子',
    rejects: '泥や油で汚れた衣類、布団・枕・座布団、カーペット、生地、雑貨・おもちゃ',
    rules: ['dirty'], schedule: { type: 'nthWeekday', nth: [3], weekday: 6 },
    url: 'https://www.city.shinjuku.lg.jp/kankyo/gomi01_000001_00027.html', points: [{ label: '新宿リサイクル活動センター', lat: 35.71286, lng: 139.70285 }, { label: '西早稲田リサイクル活動センター', lat: 35.7109, lng: 139.7123 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'setagaya', kind: 'city', pref: '東京都', city: '世田谷区', name: '地区ごとの古着・古布回収', org: '世田谷区',
    place: '各地区・町会の会場（常設の拠点はなし）', when: '地区ごとに年数回（地区の案内・せたがやコール 03-5432-3333 で確認）',
    accepts: '洗濯済みの衣類全般（下着・着物・ダウン含む）、タオル・シーツ・毛布・カーテン、左右そろった靴、バッグ',
    rejects: '泥・油の汚れ、濡れたもの、布団・枕などの綿入り製品、雨がっぱ・長靴・傘、生地',
    rules: ['dirty', 'wet'],
    url: 'https://www.city.setagaya.lg.jp/01052/19832.html', source: 'official', checkedAt: C,
  },
  {
    id: 'suginami-box', kind: 'city', pref: '東京都', city: '杉並区', name: '区役所 衣類回収ボックス', org: '杉並区',
    place: '杉並区役所1階（中杉通り側）', when: '平日 8:30〜17:00',
    accepts: '洗濯してたたんだ衣類、タオル、帽子、子供服、バッグなど（中身の見える袋で）',
    rejects: '汚れ・濡れ・破れのある衣類、制服',
    rules: ['dirty', 'wet', 'torn', 'uniform'],
    url: 'https://www.city.suginami.tokyo.jp/s104/732.html', points: [{ label: '杉並区役所 1階', lat: 35.69962, lng: 139.63619 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'suginami', kind: 'city', pref: '東京都', city: '杉並区', name: '衣類の拠点回収', org: '杉並区',
    place: '区役所西棟7階、各地域区民センター、宮前図書館など区立施設',
    when: '毎月第2土曜日 10:00〜12:00（雨天中止）',
    accepts: 'ワイシャツ・ズボン・スカートなど布地の洋服、スーツ、ネクタイ、着物、帯',
    rejects: '汚れ・濡れ・破れのある衣類、制服、タオル、カーペット、毛布、はぎれ',
    rules: ['dirty', 'wet', 'torn', 'uniform'], schedule: { type: 'nthWeekday', nth: [2], weekday: 6 },
    url: 'https://www.city.suginami.tokyo.jp/s104/732.html', points: [{ label: '杉並区役所 西棟7階', lat: 35.69962, lng: 139.63619 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'nerima', kind: 'city', pref: '東京都', city: '練馬区', name: '古着・古布の拠点回収', org: '練馬区',
    place: '区役所本庁舎入口前、豊玉・春日町・大泉・関町リサイクルセンター、石神井清掃事務所など',
    when: '毎週土曜日 9:00〜12:00（雨天でも回収、12/29〜1/3除く）。資源循環センターは毎週日曜',
    accepts: '衣類・布類（ジーンズ、カーテン、下着、靴下も可）。透明・半透明の袋で',
    rejects: '汚れた物、毛布（粗大ごみ）、電熱式防寒服などバッテリーを使う衣類',
    rules: ['dirty'], schedule: { type: 'weekly', weekdays: [6] },
    url: 'https://www.city.nerima.tokyo.jp/kurashi/gomi/wakekata/kohukaisyu220603.html', points: [{ label: '練馬区役所 本庁舎入口前', lat: 35.73571, lng: 139.65167 }, { label: '石神井清掃事務所', lat: 35.73096, lng: 139.59031 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'ota', kind: 'city', pref: '東京都', city: '大田区', name: '古着回収ボックス', org: '大田区',
    place: '区内各所の回収ボックス（民間事業者と連携。設置場所は区の一覧PDF）', when: '設置場所により異なる',
    accepts: '再使用できる衣類、タオル、ネクタイ、スーツ（上下セット）、帽子・スカーフ・マフラー、着物・帯',
    rejects: '汚れ・破れ・シミ・穴・ほつれのある衣類、靴・靴下・下着、生地、寝具、敷物、事業者の古着（作業着等）',
    rules: ['dirty', 'torn', 'underwear', 'uniform'],
    url: 'https://www.city.ota.tokyo.jp/seikatsu/gomi/shigentogomi/furugikaisyuubox.html', source: 'official', checkedAt: C,
  },
  {
    id: 'yokohama', kind: 'city', pref: '神奈川県', city: '横浜市', name: '古布の回収', org: '横浜市',
    place: '資源集団回収または集積所（青いステッカーで日程確認）、地区センター等の資源回収ボックス',
    when: '地域の回収日（雨の日は出さない）',
    accepts: '洗濯して乾いた衣類・布（透明・半透明の袋、紙袋不可）',
    rejects: 'カーペット・マットレス・ふとん、汚れや破れのあるもの（燃やすごみへ）',
    rules: ['dirty', 'wet', 'torn'],
    url: 'https://www.city.yokohama.lg.jp/kurashi/sumai-kurashi/gomi-recycle/gomi/kaishu/das13.html', source: 'official', checkedAt: C,
  },
  {
    id: 'kawasaki', kind: 'city', pref: '神奈川県', city: '川崎市', name: '古着類の回収', org: '川崎市',
    place: '資源集団回収、幸区役所 ごみ相談窓口、橘リサイクルコミュニティセンター（随時）',
    when: '幸区役所は毎月第2・第4土曜日',
    accepts: '洗濯して乾いた清潔な古着（透明・半透明の袋）', rejects: '汚れ・破れのあるもの、濡れているもの',
    rules: ['dirty', 'wet', 'torn'], schedule: { type: 'nthWeekday', nth: [2, 4], weekday: 6 },
    url: 'https://www.city.kawasaki.jp/kurashi/category/24-1-23-1-1-6-7-0-0-0.html', points: [{ label: '幸区役所 ごみ相談窓口', lat: 35.54338, lng: 139.68781 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'nagoya', kind: 'city', pref: '愛知県', city: '名古屋市', name: '衣類・布類のリユース・リサイクル', org: '名古屋市',
    place: '集団資源回収、リサイクルステーション、古紙リサイクルセンター、衣類回収ボックス',
    when: '各拠点の受付日時',
    accepts: '衣類ならどんなものでも（シミ・破れ・ボタン取れも可）、肌着・毛布・カーテン・タオル',
    rejects: '布団・座布団・枕・クッションなど綿入り製品、じゅうたん・カーペット・マット。濡れたもの',
    rules: ['wet'],
    url: 'https://www.city.nagoya.jp/kurashi/gomi/1012351/1012389/1012390.html',
    extraUrls: [{ label: 'リサイクルステーション一覧', url: 'https://circular.city.nagoya.jp/recycle/station/' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'kyoto', kind: 'city', pref: '京都府', city: '京都市', name: 'エコまちステーションの古着類回収', org: '京都市',
    place: '区役所・支所のエコまちステーション、上京リサイクルステーションなど',
    when: '各拠点の受付日時',
    accepts: 'シャツ、セーター、デニム、子ども服、帽子、タオル、シーツ、ふとんカバー',
    rejects: 'ふとん・枕・カーテン、靴・スリッパ、カッパ、汚れ・濡れたもの（拠点により革製品・ダウン不可）',
    rules: ['dirty', 'wet'],
    url: 'https://www.city.kyoto.lg.jp/kankyo/page/0000189253.html', source: 'official', checkedAt: C,
  },
  {
    id: 'osaka', kind: 'city', pref: '大阪府', city: '大阪市', name: '古紙・衣類の分別収集', org: '大阪市',
    place: 'ふだんのごみ出し場所（資源集団回収があればそちらへ）', when: '週1回',
    accepts: '衣類全般（ジャケット、シャツ、セーター、着物など）。洗濯・乾燥して中身の見える袋で',
    rejects: 'カーテン・シーツ・タオルなど衣類以外の布', rules: ['dirty', 'wet'],
    url: 'https://www.city.osaka.lg.jp/kankyo/page/0000384412.html', source: 'official', checkedAt: C,
  },
  {
    id: 'osaka-kids', kind: 'city', pref: '大阪府', city: '大阪市', name: 'マタニティ・ベビー・子ども服の拠点回収', org: '大阪市',
    place: '環境事業センターなど', when: '各拠点の受付日時',
    accepts: '汚れがなく再使用できるマタニティウェア・ベビー服・子ども服（洗濯済み、1点から）',
    rejects: '汚れ・傷みがあるもの', rules: ['dirty', 'torn'],
    url: 'https://www.city.osaka.lg.jp/kankyo/page/0000009050.html', source: 'official', checkedAt: C,
  },
  {
    id: 'kobe', kind: 'city', pref: '兵庫県', city: '神戸市', name: '古着・古布の回収拠点', org: '神戸市',
    place: 'リサイクル工房あづま（中央区吾妻通4丁目）、リサイクル工房ほくしん（北区藤原台北町）、古紙回収業者の拠点など',
    when: 'あづま 10:00〜17:00（水・木休）／ほくしん 10:00〜16:00（火・水・金休）',
    accepts: '一般衣類、ニット、肌着・下着、着物・浴衣、カーテン（遮光不可）、シーツ、タオルケット',
    rejects: '企業の制服・学生服・作業服、綿入り和服、ストッキング・タイツ、毛布・布団・クッション、汚れ（洗濯後のシミは可）、濡れたもの',
    rules: ['dirty', 'wet', 'uniform'],
    url: 'https://www.city.kobe.lg.jp/documents/3575/iruiitiran.pdf',
    extraUrls: [{ label: '資源集団回収の出し方', url: 'https://www.city.kobe.lg.jp/a25748/kurashi/recycle/gomi/dashikata/shudankaishu/katudoujouhou/dasikata.html' }],
    points: [{ label: 'リサイクル工房あづま（吾妻通4丁目付近）', lat: 34.6983, lng: 135.20496 }, { label: 'リサイクル工房ほくしん（藤原台北町付近）', lat: 34.82541, lng: 135.2225 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'hiroshima', kind: 'city', pref: '広島県', city: '広島市', name: '西部リサイクルプラザ（衣類の受け入れ）', org: '広島市',
    place: '西部リサイクルプラザ シルバーリサイクルショップ', when: '施設の営業時間（082-501-2600）',
    accepts: '洗濯・クリーニング済みで破れや汚れのない衣服（和服も可）',
    rejects: '下着・寝間着・靴下、靴・バッグ・ベルト、肌襦袢・草履',
    rules: ['dirty', 'torn', 'underwear'],
    url: 'https://www.city.hiroshima.lg.jp/soshiki/98/14437.html',
    extraUrls: [{ label: '区ごとの店頭回収', url: 'https://www.city.hiroshima.lg.jp/living/gomi-kankyo/1021285/1026108/1026109/1013274.html' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'fukuoka', kind: 'city', pref: '福岡県', city: '福岡市', name: '古着の資源物回収ボックス', org: '福岡市',
    place: '城南区役所、博多市民センター、南市民センター、中央体育館、まもるーむ福岡',
    when: '公共施設は毎日 9:00〜17:00（12/29〜1/3休）、まもるーむ福岡は 10:00〜17:00（月・火休）',
    accepts: 'スーツ、シャツ、Tシャツ、作業服、デニム、綿パンツ、50cm以下に切ったシーツ・タオル',
    rejects: 'ポリウレタン・レーヨン・シルク・ニット等の素材、ダウン等の中綿、着物・毛布など厚手、フリース・ジャージ、革・合皮、下着・靴下、汚れ・臭い・濡れ',
    rules: ['dirty', 'wet', 'padded', 'leather', 'underwear', 'synthetic', 'knit'],
    url: 'https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/furugikaishu_001.html',
    extraUrls: [{ label: '地域の回収拠点検索', url: 'https://kateigomi-bunbetsu.city.fukuoka.lg.jp/centers/index' }],
    points: [{ label: '城南区役所', lat: 33.57566, lng: 130.36993 }, { label: '博多市民センター', lat: 33.5824, lng: 130.43372 }, { label: '南市民センター', lat: 33.56473, lng: 130.42372 }, { label: '中央体育館', lat: 33.58633, lng: 130.38912 }, { label: 'まもるーむ福岡', lat: 33.59487, lng: 130.36435 }],
    source: 'official', checkedAt: C,
  },
  // ─────────── 自治体（追加：2026-11-15 調査） ───────────
  {
    id: 'minato', kind: 'city', pref: '東京都', city: '港区', name: '古着の拠点回収', org: '港区',
    place: '区有施設など18か所の回収ボックス（みなとリサイクル清掃事務所 ほか）', when: '各施設の開館時間',
    accepts: '洗濯した衣類全般、左右そろった靴、タオル、バッグ、ネクタイ、帽子（再び身につけられるもの）',
    rejects: '泥や油の汚れ、濡れたもの、片方だけの靴・靴下、ハイヒール・ロングブーツ、ランドセル、ゴルフバッグ',
    rules: ['dirty', 'wet'],
    url: 'https://www.city.minato.tokyo.jp/unei/hurugi.html',
    extraUrls: [{ label: '回収できる品目表（PDF）', url: 'https://www.city.minato.tokyo.jp/documents/22695/hurugi.pdf' }],
    points: [{ label: 'みなとリサイクル清掃事務所', lat: 35.63251, lng: 139.75137 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'shibuya', kind: 'city', pref: '東京都', city: '渋谷区', name: '衣類のリサイクルボックス', org: '渋谷区',
    place: '渋谷区清掃事務所、本町リサイクルセンター、恵比寿社会教育館、中央図書館 など', when: '各施設の開館時間（上原社会教育館は時間を問わず）',
    accepts: '洗濯済みの古着、セーター、スーツ、着物・帯、左右そろった靴、シミや破損のないぬいぐるみ、ベルト、帽子',
    rejects: '投入口（40×48cm）に入らないもの、シミや破損のあるもの', rules: ['dirty', 'torn'],
    url: 'https://www.city.shibuya.tokyo.jp/kurashi/gomi/recycle/hurugi_box.html',
    points: [{ label: '渋谷区立中央図書館', lat: 35.67241, lng: 139.70618 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'shinagawa', kind: 'city', pref: '東京都', city: '品川区', name: '古着・古布の拠点回収', org: '品川区',
    place: '区内の小学校・地域センターなど約30か所（スタッフに手渡し）', when: '毎月第2・第4土曜日 10:00〜12:00（警報時は中止あり）',
    accepts: '洋服全般、タオル、シーツ・毛布、布団カバー、ダウンジャケット、ネクタイ、着物・帯、浴衣',
    rejects: '靴・靴下・ストッキング、水着・下着、綿や羽毛入り（キルティング含む）、制服・学生服、カーテン、はぎれ、革製品',
    rules: ['underwear', 'uniform', 'leather', 'dirty'], schedule: { type: 'nthWeekday', nth: [2, 4], weekday: 6 },
    url: 'https://www.city.shinagawa.tokyo.jp/PC/kankyo/kankyo-gomi/gomi-recycle/20190628135320.html', source: 'official', checkedAt: C,
  },
  {
    id: 'meguro', kind: 'city', pref: '東京都', city: '目黒区', name: 'めぐろ衣類回収プロジェクト', org: '目黒区',
    place: '総合庁舎本館6階、清掃事業所などの回収ボックス、目黒区エコプラザ、巡回回収', when: '施設ごとの受付時間（エコプラザは月〜土 9:00〜17:00）',
    accepts: '洗濯済みで破れや汚れがなく、人に譲れる衣類（中身の見えるビニール袋。1日45L袋4袋まで）',
    rejects: '破れ・汚れのあるもの、紙袋・段ボールでの持ち込み', rules: ['dirty', 'torn'],
    url: 'https://www.city.meguro.tokyo.jp/recycle/kurashi/gomi/iruikaisyuu.html',
    points: [{ label: '目黒区総合庁舎', lat: 35.64108, lng: 139.69838 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'nakano', kind: 'city', pref: '東京都', city: '中野区', name: '古着・古布の集団回収／リサイクル展示室', org: '中野区',
    place: '町会・自治会の集団回収集積場所、リサイクル展示室（松が丘1-6-3）', when: '地域ごとの回収日の朝8時まで（雨の日は回収なし）',
    accepts: '洗濯して乾かした古着・古布（ビニール袋に入れて）', rejects: '濡れたもの、事業所から出たもの', rules: ['wet', 'dirty'],
    url: 'https://www.city.tokyo-nakano.lg.jp/kurashi/gomi/dashikata/koshi-furugi.html',
    points: [{ label: 'リサイクル展示室', lat: 35.71778, lng: 139.66977 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'itabashi', kind: 'city', pref: '東京都', city: '板橋区', name: '古布・古着・毛布の拠点回収', org: '板橋区',
    place: '区内17か所の施設、板橋区リサイクルプラザ（舟渡4-16-6、45L袋3袋以上はこちら）', when: '各施設の受付時間',
    accepts: '洗濯した古布・古着、リユースできる毛布（ビニール袋で）', rejects: '汚れがひどいもの、洗濯していないもの', rules: ['dirty'],
    url: 'https://www.city.itabashi.tokyo.jp/tetsuduki/gomi/kyoten/1001892.html',
    extraUrls: [{ label: '回収場所一覧', url: 'https://www.city.itabashi.tokyo.jp/tetsuduki/gomi/kyoten/1031276.html' }],
    points: [{ label: '板橋区リサイクルプラザ', lat: 35.79565, lng: 139.67607 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'edogawa', kind: 'city', pref: '東京都', city: '江戸川区', name: '古着・古布リサイクル回収', org: '江戸川区',
    place: '葛西清掃事務所・小松川清掃分室（常設）、コミュニティ会館・公園などの巡回回収', when: '常設は施設の受付時間、巡回は曜日ごとの一覧で確認',
    accepts: '古着、デニム、スーツ、着物・帯、セーター、シーツ、タオル、カーテン、毛布、かばん、靴（透明・半透明の袋で）',
    rejects: '破れ・汚れのあるもの、ゴム製のもの、濡れたもの、紙袋での持ち込み', rules: ['dirty', 'torn', 'wet'],
    url: 'https://www.city.edogawa.tokyo.jp/e025/kurashi/gomi_recycle/gomigenryo/furugi/idoukaisyu.html',
    points: [{ label: '葛西清掃事務所', lat: 35.64741, lng: 139.85994 }, { label: '小松川清掃分室', lat: 35.70234, lng: 139.84859 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'adachi', kind: 'city', pref: '東京都', city: '足立区', name: '布類の集団回収', org: '足立区',
    place: '町会・自治会などの集団回収（区の資源買取市での古布買取は2026年5月に終了）', when: '各団体の回収日',
    accepts: '古着・古布（回収業者により異なる）', rejects: 'カーテン、反物、布団、クッション。回収に出せない衣類は燃やすごみ', rules: ['dirty', 'wet'],
    url: 'https://www.city.adachi.tokyo.jp/gomi/kurashi/kankyo/gomi-shudankaishu.html', source: 'official', checkedAt: C,
  },
  {
    id: 'sagamihara', kind: 'city', pref: '神奈川県', city: '相模原市', name: '資源（布類）の収集', org: '相模原市',
    place: '集積所（週1回の資源の日）', when: '週1回。雨の日は出さない',
    accepts: '古着などの布類（中の見えるビニール袋で）', rejects: '制服・柔道着、綿入りのもの、ペットに使ったもの、汚れがひどいもの・破れたもの',
    rules: ['dirty', 'wet', 'torn', 'uniform', 'padded'],
    url: 'https://www.city.sagamihara.kanagawa.jp/kurashi/1026489/recycle/1026493/katei/1008304.html', source: 'official', checkedAt: C,
  },
  {
    id: 'niigata', kind: 'city', pref: '新潟県', city: '新潟市', name: '古布・古着の拠点回収', org: '新潟市',
    place: '各区の拠点回収場所の無人倉庫（亀田一般廃棄物処理場、新津クリーンセンター、鎧潟クリーンセンター など）', when: '拠点ごとの利用時間',
    accepts: '洗濯して乾かした衣類、毛布、カーテン（ひもで縛るか透明・半透明の袋で）',
    rejects: '汚れ・破れのあるもの、布団・座布団、じゅうたん、スリッパ、電気毛布、パンツ・靴下', rules: ['dirty', 'torn', 'underwear', 'wet'],
    url: 'https://www.city.niigata.lg.jp/kurashi/gomi/recycle/kofutop.html',
    points: [{ label: '鎧潟クリーンセンター', lat: 37.76671, lng: 138.93411 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'shizuoka', kind: 'city', pref: '静岡県', city: '静岡市', name: '古布の店頭・地域回収', org: '静岡市',
    place: '自治会・町内会の古布回収、資源回収実施店（スーパー・ドラッグストア）、古紙回収業者', when: '各回収先の受付日時',
    accepts: '古着・古布（回収先ごとに品目が異なる）', rejects: '回収先ごとに確認。回収に出せない古着は可燃ごみ', rules: ['dirty', 'wet'],
    url: 'https://www.city.shizuoka.lg.jp/gomi/hinmoku/03488.html',
    extraUrls: [{ label: '資源回収実施店舗一覧（PDF）', url: 'https://www.city.shizuoka.lg.jp/documents/774/sigenkaishuujissitenpoitiran.pdf' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'hamamatsu', kind: 'city', pref: '静岡県', city: '浜松市', name: '資源物回収拠点（古着）', org: '浜松市',
    place: '区役所・行政センター・協働センター、西部清掃工場、浜北清掃センターなど。市役所本館1階にPASSTO', when: '施設ごとの受付時間',
    accepts: '洗って乾かし、たたんで透明の袋に入れた古着',
    rejects: '汚れ・臭いのあるもの、濡れたもの、布団・枕・カーテン・カーペット・座布団・毛布、着物・帯', rules: ['dirty', 'wet'],
    url: 'https://www.city.hamamatsu.shizuoka.jp/ippai/gomi/recycle/shigenbutukaisyuu.html',
    points: [{ label: '浜松市役所（PASSTO）', lat: 34.71091, lng: 137.72633 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'sakai', kind: 'city', pref: '大阪府', city: '堺市', name: '紙類・布類のリサイクル／リユース回収', org: '堺市',
    place: '集団回収、区別の古紙・古着回収拠点、PASSTO回収ボックス（洋服の青山・イズミヤ・高島屋泉北店・イオンモール堺北花田 など）', when: '各拠点の受付時間',
    accepts: '洗濯して乾かした古着・古布（シーツ・タオル・カーテンも可、透明・半透明の袋で）', rejects: '拠点ごとに確認（制服・肌着・着物が対象外の店舗あり）',
    rules: ['dirty', 'wet'],
    url: 'https://www.city.sakai.lg.jp/kurashi/gomi/gomi_recy/recycle/kosi-kaisyu/17887020230704195422923.html',
    extraUrls: [{ label: 'PASSTO 設置店舗', url: 'https://www.city.sakai.lg.jp/kurashi/gomi/gomi_recy/recycle/passto.html' }],
    points: [{ label: 'イオンモール堺北花田（PASSTO）', lat: 34.5846, lng: 135.5149 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'okayama', kind: 'city', pref: '岡山県', city: '岡山市', name: '古布の収集・拠点回収', org: '岡山市',
    place: '資源化物ステーション（月2回）、当新田・東部・西部の資源回収所、民間協力資源回収拠点', when: 'ステーションは収集日の朝8時まで。回収所は平日の日中',
    accepts: '古布（着物も可。透明・半透明の袋で）', rejects: '泥・油・ペンキの汚れ、破れた小物類、汚れたタオル。布団・電気毛布・カーペットは粗大ごみ', rules: ['dirty', 'torn'],
    url: 'https://www.city.okayama.jp/kurashi/0000005233.html',
    extraUrls: [{ label: '拠点回収（市有施設）', url: 'https://www.city.okayama.jp/kurashi/0000004973.html' }],
    points: [{ label: '当新田環境センター', lat: 34.62327, lng: 133.89266 }, { label: '東部リサイクルプラザ', lat: 34.64712, lng: 134.05131 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'kitakyushu', kind: 'city', pref: '福岡県', city: '北九州市', name: '古着のリサイクル（拠点回収）', org: '北九州市',
    place: '環境ミュージアム（八幡東区東田）、エコタウンセンター（若松区向洋町）、市民センターの地域回収、クリーニング店など', when: '各拠点の受付時間',
    accepts: '洗濯した古着全般（スーツ、シャツ、Tシャツ、デニム、作業服、ソックス など）',
    rejects: 'ニット・セーター、ジャージ、ダウン・中綿、革製品、雨衣、タオル、毛布、着物、はぎれ、汚れがひどいもの、濡れたもの',
    rules: ['dirty', 'wet', 'knit', 'padded', 'leather', 'synthetic'],
    url: 'https://www.city.kitakyushu.lg.jp/contents/01100041.html',
    extraUrls: [{ label: '回収ボックス設置場所', url: 'https://www.city.kitakyushu.lg.jp/contents/00800208.html' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'kumamoto', kind: 'city', pref: '熊本県', city: '熊本市', name: '古着類の資源物収集・拠点回収', org: '熊本市',
    place: '資源物の日（月2回）、公民館・区役所・交流センターの回収ボックス', when: '施設の利用時間内（拠点により曜日指定あり）',
    accepts: '古着類', rejects: '事業所から出たもの', rules: ['dirty', 'wet'],
    url: 'https://www.city.kumamoto.jp/hpKiji/pub/detail.aspx?c_id=5&class_id=168&class_set_id=2&id=1400',
    points: [{ label: '北区役所', lat: 32.90281, lng: 130.69473 }, { label: '東区役所', lat: 32.78052, lng: 130.76809 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'utsunomiya', kind: 'city', pref: '栃木県', city: '宇都宮市', name: '布類の収集・持ち込み', org: '宇都宮市',
    place: '資源物の日のごみステーション、持ち込み先：エスケーシー（長岡町413-1）', when: '資源物の日（雨の日は出さない）',
    accepts: '洗ってたたんだ布類（透明・半透明のポリ袋で）', rejects: '皮革製品、わた・羽毛入り、汚れや破れのひどい衣類（焼却ごみ）',
    rules: ['dirty', 'wet', 'torn', 'leather', 'padded'],
    url: 'https://www.city.utsunomiya.lg.jp/kurashi/gomi/kateigomi/dashikata/1004953.html',
    points: [{ label: 'エスケーシー（持ち込み先）', lat: 36.5946, lng: 139.8748 }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'matsuyama', kind: 'city', pref: '愛媛県', city: '松山市', name: '古着の回収ボックス（障がい者による再資源化事業）', org: '松山市',
    place: 'ダイキ・フジ各店、まつやまRe・再来館、えひめこどもの城、えひめエコ・ハウス、公民館 など', when: '各施設の営業時間',
    accepts: '洋服、スーツ、スカート、下着、両方そろった靴下（ビニール袋に入れて口を縛る）',
    rejects: '濡れたもの、汚れたもの、ひどく破れたもの、布団・毛布・カーペット・タオル・シーツ、はぎれ、毛糸玉', rules: ['wet', 'dirty', 'torn'],
    url: 'https://www.city.matsuyama.ehime.jp/kurashi/fukushi/shogai/sonota/furugi_haishokuyu.html', source: 'official', checkedAt: C,
  },
  {
    id: 'takamatsu', kind: 'city', pref: '香川県', city: '高松市', name: '紙・布の収集（衣類）', org: '高松市',
    place: 'ごみステーション（月2回）', when: '収集日の朝8時まで',
    accepts: 'そのまま古着として着られる衣類（洋服・和服・下着・シーツ・タオル・毛布、乳白色・半透明袋で）', rejects: '汚れた衣類（燃やせるごみ）',
    rules: ['dirty'],
    url: 'https://www.city.takamatsu.kagawa.jp/kurashi/kurashi/gomi/dashikata/bunbetsu/paper.html', source: 'official', checkedAt: C,
  },
  {
    id: 'oita', kind: 'city', pref: '大分県', city: '大分市', name: '古紙・布類の収集／大分エコライフプラザ', org: '大分市',
    place: 'ごみステーション（古紙・布類の日）、大分エコライフプラザ（福宗環境センター内）', when: '収集日／施設の開館時間',
    accepts: 'ほつれ・汚れのない、洗濯した衣類（45L以内の透明・半透明袋で）',
    rejects: 'ファスナー破損・ボタン取れ・落ちないシミ、綿・羽毛入り、作業着、学生服、下着、布団', rules: ['dirty', 'torn', 'padded', 'uniform', 'underwear'],
    url: 'https://www.city.oita.oita.jp/o143/kurashi/gomi/1335254228961.html',
    extraUrls: [{ label: '大分エコライフプラザの古着引き受け', url: 'https://www.city.oita.oita.jp/o143/kurashi/gomi/1190264868241.html' }],
    source: 'official', checkedAt: C,
  },
  {
    id: 'kagoshima', kind: 'city', pref: '鹿児島県', city: '鹿児島市', name: '衣類（資源物）の収集', org: '鹿児島市',
    place: 'ごみステーション（透明袋、45Lまで）', when: '地域ごとの収集日（雨の日は控える）',
    accepts: 'そのまま再使用できる衣類', rejects: '極端な汚れ・破れのあるもの、下着、合羽（もやせるごみ）', rules: ['dirty', 'torn', 'underwear', 'wet'],
    url: 'https://www.city.kagoshima.lg.jp/shigenseisaku/gomi/kate/dashikata/wakekata/koshi.html', source: 'official', checkedAt: C,
  },
  {
    id: 'naha', kind: 'city', pref: '沖縄県', city: '那覇市', name: '紙・布の収集／エコマール那覇', org: '那覇市',
    place: '週1回の「紙・布」の日の決められた場所、持ち込み：エコマール那覇 リサイクル棟', when: '収集日の朝8時30分まで',
    accepts: '状態の良い衣類', rejects: '汚れた衣類、下着、靴下（もやすごみ）', rules: ['dirty', 'underwear'],
    url: 'https://www.city.naha.okinawa.jp/kurasitetuduki/gomi-recycling/1001934/1001935.html', source: 'official', checkedAt: C,
  },
];

export const CITY_AREAS: { pref: string; cities: string[] }[] = (() => {
  const map = new Map<string, Set<string>>();
  for (const s of COLLECTION_SITES) {
    if (s.kind !== 'city' || !s.pref || !s.city) continue;
    if (!map.has(s.pref)) map.set(s.pref, new Set());
    map.get(s.pref)!.add(s.city);
  }
  return [...map].map(([pref, cities]) => ({ pref, cities: [...cities] }));
})();
