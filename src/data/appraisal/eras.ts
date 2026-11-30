// 年代識別の知識。AIがタグから書き写した文字・洗濯表示の種類・縫い方と照らし合わせ、
// 「いつごろ作られたか」の手がかりをアプリが出す（断定はしない）。
// 出典：FTC の洗濯表示ルール（1971年）・RN番号制度（1959年〜）、消費者庁の洗濯表示の変更（2016年12月）、
// 古着店・コレクターの公開ガイド（年は資料によって数年ずれるため「目安」）。

export interface EraClue {
  id: string;
  label: string;
  /** タグの文字・モデル名などに対する正規表現（大文字小文字は区別しない） */
  re?: RegExp;
  /** 洗濯表示の種類・縫い方など、AIが読んだ項目との一致 */
  care?: Array<'new_jis' | 'old_jis' | 'symbols' | 'text' | 'none'>;
  stitch?: 'single' | 'double';
  /** これより後（西暦） */
  from?: number;
  /** これより前（西暦） */
  to?: number;
  note: string;
  /** 強い手がかりか（国名の変更など、ほぼ確実なもの） */
  strong?: boolean;
}

/** どのブランドにも使える手がかり */
export const GENERAL_ERA_CLUES: EraClue[] = [
  { id: 'jis-new', label: '新しい洗濯表示（JIS L 0001）', care: ['new_jis'], from: 2016, strong: true, note: '日本の洗濯表示は2016年12月に国際規格に合わせた記号へ変わった。四角い枠・数字の入った桶の記号なら2016年12月以降' },
  { id: 'jis-old', label: '古い洗濯表示（旧JIS）', care: ['old_jis'], to: 2017, strong: true, note: '「中性」「弱」などの文字が入った桶、手洗いのイラストなど。2016年11月までの日本の表示（在庫品は少しあとまで）' },
  { id: 'no-care', label: '洗濯表示が無い（アメリカ製など）', care: ['none'], to: 1972, note: 'アメリカでは1971年の規則で洗濯表示が必要になった。タグが切られていないのに洗濯表示が無ければ1970年代初め以前の可能性' },
  { id: 'text-care', label: '洗濯方法が文字だけ（英語）', care: ['text'], from: 1971, to: 1998, note: 'アメリカで記号だけの表示が認められたのは1990年代後半。文字だけなら1970〜90年代の目安' },
  { id: 'rn', label: 'RN番号がある', re: /\bRN\s?#?\s?\d{4,6}\b/i, from: 1959, note: 'アメリカの登録番号（RN）は1959年から。番号でメーカーを調べられる（FTCのデータベース）。番号だけでは年代は決まらない' },
  { id: 'wpl', label: 'WPL番号がある', re: /\bWPL\s?#?\s?\d{3,5}\b/i, from: 1941, to: 1960, strong: true, note: 'ウール製品の登録番号（WPL）は1941〜1959年ごろ。RN番号に切り替わる前の古いもの' },
  { id: 'union', label: 'ユニオンタグ（ILGWU・ACWA など）', re: /ILGWU|I\.L\.G\.W\.U|AMALGAMATED|ACWA|UNION\s?MADE|UNITED GARMENT WORKERS/i, to: 1996, note: 'アメリカの労働組合のタグ。ILGWU は1995年に合併して消えた。デザインで年代を絞れる' },
  { id: 'single', label: 'シングルステッチ（袖・裾が1本縫い）', stitch: 'single', to: 1997, note: 'Tシャツ・スウェットの袖や裾が1本の縫い目なら、主に1990年代半ばまで' },
  { id: 'fiftyfifty', label: '綿50%・ポリエステル50%', re: /50\s?%?\s?(COTTON|綿)\s?\/?\s?50\s?%?\s?(POLY|ポリ)|50\/50/i, from: 1970, to: 1995, note: '綿とポリエステル半々の薄手Tシャツは1970〜80年代に多い（目安）' },
  { id: 'west-germany', label: '「West Germany」の表記', re: /WEST\s?GERMANY|W\.\s?GERMANY|西ドイツ/i, to: 1991, strong: true, note: '西ドイツ表記は1990年の統一まで' },
  { id: 'ussr', label: '「USSR」の表記', re: /\bU\.?S\.?S\.?R\b|SOVIET|ソ連/i, to: 1992, strong: true, note: 'ソ連は1991年まで' },
  { id: 'yugoslavia', label: '「Yugoslavia」の表記', re: /YUGOSLAVIA|ユーゴ/i, to: 1993, strong: true, note: 'ユーゴスラビア表記は1990年代初めまで' },
  { id: 'czechoslovakia', label: '「Czechoslovakia」の表記', re: /CZECHOSLOVAKIA|チェコスロバキア/i, to: 1993, strong: true, note: 'チェコスロバキアは1992年まで' },
  { id: 'burma', label: '「Burma」の表記', re: /\bBURMA\b|ビルマ/i, to: 1990, note: 'ミャンマーへの改名（1989年）より前の可能性' },
  { id: 'url', label: 'タグにウェブサイトのURL', re: /www\.|https?:\/\/|\.com\b/i, from: 1996, note: 'タグにURLが入るのは1990年代後半以降' },
  { id: 'talon', label: 'TALON のファスナー', re: /\bTALON\b/i, to: 1990, note: 'TALON 製のファスナーは1930〜80年代の古着に多い（目安）' },
  { id: 'made-usa', label: 'アメリカ製', re: /MADE\s?IN\s?(THE\s)?U\.?S\.?A|アメリカ製|米国製/i, note: 'アメリカのブランドの服は1990年代以降ほとんどが海外生産に。アメリカ製は古いものの手がかり（ブランドによる）' },
];

/** ブランドごとの手がかり（ブランドの表示名 → 手がかり） */
export const BRAND_ERA_CLUES: Record<string, EraClue[]> = {
  "Levi's": [
    { id: 'levis-bige', label: 'BIG E（赤タブの E が大文字）', re: /BIG\s?E\b|ビッグ\s?E/i, to: 1971, strong: true, note: '赤タブの表記が「LEVI\'S」（大文字のE）なら1971年ごろまで' },
    { id: 'levis-smalle', label: 'small e（Levi\'s）', re: /SMALL\s?E|スモール\s?E/i, from: 1971, note: '1971年ごろから' },
    { id: 'levis-xx', label: '「XX」の表記', re: /\b50[16]XX\b|ギャラ入り|XX\s?(DENIM|パッチ)/i, to: 1967, note: 'パッチの「XX」は1960年代まで' },
    { id: 'levis-selvedge', label: '赤耳（セルビッジ）', re: /赤耳|SELVEDGE|SELVAGE/i, to: 1986, note: '501の赤耳は1980年代半ばまで（復刻を除く）' },
    { id: 'levis-555', label: 'ボタン裏の 555', re: /\b555\b|バレンシア|VALENCIA/i, from: 1990, to: 2002, note: 'サンフランシスコ・バレンシア工場の復刻（1990年代）' },
    { id: 'levis-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A|アメリカ製/i, to: 2004, note: 'アメリカの工場は2003年ごろまで' },
    { id: 'levis-lvc', label: 'LVC（復刻ライン）', re: /\bLVC\b|VINTAGE CLOTHING/i, from: 1996, note: '公式の復刻。年代物ではない' },
  ],
  Champion: [
    { id: 'champ-runner', label: 'ランタグ（走る人）', re: /RUNNING\s?MAN|ランタグ|ランニングマン/i, from: 1930, to: 1970, note: '1930〜60年代のタグ' },
    { id: 'champ-tri', label: 'トリコタグ（3色）', re: /トリコ|TRI-?COLOR|TRICOLOR/i, from: 1970, to: 1990, note: '1970〜80年代' },
    { id: 'champ-bar', label: 'バータグ（青と金の2本線）', re: /バータグ|BAR\s?TAG/i, from: 1980, to: 1995, note: '1980年代〜1990年代前半（資料により前後）' },
    { id: 'champ-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 2000, note: '1990年代に海外生産へ。アメリカ製は古いものの手がかり' },
  ],
  Carhartt: [
    { id: 'carhartt-heart', label: 'ハートのロゴ・UNION MADE', re: /HEART|ハート|UNION\s?MADE/i, from: 1940, to: 1972, note: 'ハートの中のロゴは1970年ごろまで（資料により前後）' },
    { id: 'carhartt-usa', label: 'アメリカ製（ユニオンタグ付き）', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 2005, note: 'アメリカ製は2000年代前半まで多い' },
  ],
  Patagonia: [
    { id: 'pata-ventura', label: '「Ventura, CA」入りの初期ロゴ', re: /VENTURA|雪なし|白タグ|デカタグ/i, from: 1973, to: 1986, note: '1970年代〜80年代初めの初期タグ' },
    { id: 'pata-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 2000, note: '1990年代半ば〜後半に海外生産へ（資料により前後）' },
    { id: 'pata-sty', label: 'STY番号（スタイル番号）', re: /STY\s?\d{4,5}/i, from: 1985, note: '1980年代後半から付く。番号で品名と年を調べられる' },
  ],
  'THE NORTH FACE': [
    { id: 'tnf-brown', label: '茶色のタグ', re: /茶タグ|ブラウン\s?(タグ|ラベル)|BROWN\s?(TAG|LABEL)/i, from: 1966, to: 1990, note: '1970〜80年代の古いタグ。現在の「Brown Label」シリーズとは別なので注意' },
    { id: 'tnf-goldwin', label: 'ゴールドウインの表示', re: /ゴールドウイン|GOLDWIN/i, from: 1978, note: '日本ではゴールドウインが1978年から扱う' },
    { id: 'tnf-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 1995, note: '古いアメリカ製は年代物' },
  ],
  NIKE: [
    { id: 'nike-orange', label: 'オレンジのスウッシュのタグ', re: /オレンジ\s?タグ|ORANGE\s?(TAG|SWOOSH)|風車/i, from: 1972, to: 1985, note: '1970年代〜80年代初め（目安）' },
    { id: 'nike-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 1995, note: '' },
  ],
  adidas: [
    { id: 'adi-flags', label: '万国旗タグ', re: /万国旗/i, from: 1970, to: 1990, note: '1970〜80年代' },
    { id: 'adi-descente', label: 'デサント製', re: /デサント|DESCENTE/i, from: 1971, to: 1999, note: '日本のライセンス生産（1970年代〜90年代）' },
    { id: 'adi-west', label: 'West Germany 表記', re: /WEST\s?GERMANY/i, to: 1991, strong: true, note: '' },
  ],
  'STÜSSY': [
    { id: 'stussy-black', label: '黒タグ', re: /黒タグ|BLACK\s?TAG/i, from: 1980, to: 1995, note: 'オールドステューシー。主に80〜90年代' },
    { id: 'stussy-usa', label: 'アメリカ製', re: /MADE\s?IN\s?U\.?S\.?A/i, to: 2000, note: '' },
  ],
  BURBERRY: [
    { id: 'burb-s', label: '「Burberrys」（s つき）', re: /BURBERRYS/i, to: 2000, strong: true, note: '1999年にロゴから s が外れた' },
    { id: 'burb-sanyo', label: '三陽商会の表示', re: /三陽商会|SANYO/i, from: 1970, to: 2016, note: '日本のライセンス生産（2015年まで）' },
  ],
  'Burberrys VINTAGE': [{ id: 'burbs-s', label: '「Burberrys」（s つき）', re: /BURBERRYS/i, to: 2000, strong: true, note: '1999年まで' }],
  'POLO RALPH LAUREN': [
    { id: 'rl-sport', label: 'POLO SPORT', re: /POLO\s?SPORT/i, from: 1993, note: '1993年から' },
    { id: 'rl-country', label: 'POLO COUNTRY', re: /POLO\s?COUNTRY/i, from: 1985, to: 2000, note: '1980年代後半〜90年代' },
    { id: 'rl-impact', label: 'インパクト21の表示', re: /インパクト21|IMPACT\s?21/i, from: 1990, to: 2010, note: '日本のライセンス時代' },
  ],
  RRL: [{ id: 'rrl', label: 'RRL', re: /RRL|DOUBLE\s?RL/i, from: 1993, note: '1993年から' }],
  LACOSTE: [
    { id: 'lacoste-izod', label: 'IZOD LACOSTE', re: /IZOD/i, from: 1952, to: 1994, strong: true, note: 'アメリカのライセンス（1993年まで）' },
    { id: 'lacoste-france', label: 'フランス製', re: /MADE\s?IN\s?FRANCE|フランス製/i, to: 2000, note: '古いフランス製は人気' },
  ],
  Wrangler: [{ id: 'wrangler-bluebell', label: 'Blue Bell の表示', re: /BLUE\s?BELL/i, to: 1987, note: 'Blue Bell 社の時代（1986年ごろまで）' }],
  Hanes: [{ id: 'hanes-beefy', label: 'BEEFY', re: /BEEFY/i, from: 1975, note: '1975年から' }],
  MONCLER: [{ id: 'moncler-asics', label: 'アシックスの表示', re: /アシックス|ASICS/i, from: 1980, to: 2000, note: '日本のライセンス時代（目安）' }],
  Barbour: [
    { id: 'barbour-1', label: 'ワラント（紋章）が1つ', re: /1\s?ワラント|ワンワラント|ONE\s?WARRANT|1\s?CREST/i, to: 1975, note: '古いものほど紋章が少ない（1→2→3）' },
    { id: 'barbour-2', label: 'ワラントが2つ', re: /2\s?ワラント|ツーワラント|TWO\s?WARRANTS?|2\s?CRESTS?/i, from: 1974, to: 1990, note: '1970年代半ば〜80年代（目安）' },
    { id: 'barbour-3', label: 'ワラントが3つ', re: /3\s?ワラント|スリーワラント|THREE\s?WARRANTS?|3\s?CRESTS?/i, from: 1982, note: '1980年代以降（目安）' },
  ],
  'Eddie Bauer': [
    { id: 'eb-black', label: '黒タグ', re: /黒タグ|BLACK\s?TAG/i, from: 1980, to: 1995, note: '1980〜90年代' },
    { id: 'eb-white', label: '白タグ', re: /白タグ|WHITE\s?TAG/i, from: 1970, to: 1985, note: '1970年代〜80年代初め（目安）' },
  ],
  'L.L.Bean': [{ id: 'llbean-script', label: '筆記体のタグ', re: /筆記体/i, from: 1970, to: 1990, note: '1970〜80年代（目安）' }],
  WOOLRICH: [{ id: 'woolrich-white', label: '白タグ', re: /白タグ|WHITE\s?TAG/i, from: 1970, to: 1990, note: '1970〜80年代（目安）' }],
  'Russell Athletic': [{ id: 'russell-gold', label: '金タグ', re: /金タグ|GOLD\s?TAG/i, from: 1980, to: 1995, note: '1980〜90年代（目安）' }],
  'COMME des GARÇONS': [{ id: 'cdg-old', label: '田中オム・古いタグ', re: /田中|アーカイブ|ARCHIVE/i, from: 1980, to: 2000, note: '1980〜90年代' }],
  UNIQLO: [{ id: 'uq-old', label: '古いロゴのタグ', re: /オールドユニクロ|旧ロゴ|OLD\s?UNIQLO/i, from: 1984, to: 2006, note: '赤い四角のロゴ（2006年）より前' }],
};
