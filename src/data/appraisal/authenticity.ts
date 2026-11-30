// 真贋の「確認ポイント」。アプリは本物・偽物を判定しない。
// 利用者が自分で確かめる項目と、タグから読み取った事実との照合（表示者・製造国）だけを示し、
// 高額なもの・確認できない点があるものは鑑定を勧める。
// 出典：各ブランド公式の偽造品案内（アークテリクス、ストーンアイランド、モンクレール、カナダグース等）、
// 消費者庁「家庭用品品質表示法（繊維製品）」、鑑定・買取各社の公開記事（2026-11 調べ）。

export interface AuthPoint {
  text: string;
  /** 公式の案内に書かれている項目 */
  official?: boolean;
}

export interface AuthInfo {
  points: AuthPoint[];
  /** 日本の正規品の品質表示にある表示者名（の一部） */
  jpHolder?: string[];
  /** 一般に知られる製造国（目安。変わることがある） */
  madeIn?: string[];
  /** 公式の真贋・偽造品の案内 */
  official?: { label: string; url: string };
  /** 偽物が多いと言われるモデル */
  copied?: string[];
  note?: string;
}

/** すべての服に共通の確認ポイント */
export const GENERAL_POINTS: AuthPoint[] = [
  { text: '日本で正規に売られた服には、組成（素材）・洗濯表示・表示者名と住所または電話番号が書かれた品質表示がある（家庭用品品質表示法）。無い・日本語が不自然なら要注意（並行輸入品の場合もある）', official: true },
  { text: 'ブランド名の綴り・ロゴの書体・刺しゅうの細かさ（にじみ・糸のはみ出し）を、公式サイトの写真と比べる' },
  { text: '縫い目の間隔がそろっているか、糸のほつれ・ゆがみ・柄のずれ（チェックの継ぎ目）がないか' },
  { text: 'ボタン・スナップ・ファスナーなどの付属品の刻印と質感（高級ブランドほど作りが良い）' },
  { text: 'タグの品番・シーズン表記を検索し、同じ品番の正規品の色・形と合っているか' },
  { text: '購入した場所（正規店・公式通販・百貨店）と、レシート・ギャランティカード・ショッパーなどの購入証明があるか' },
  { text: '相場より極端に安く買ったもの・出どころが分からないものは、売る前に鑑定を受ける' },
];

export const AUTH_FOOTER =
  'アプリは本物・偽物を判定しません。偽物と知りながら売ると商標法違反になるおそれがあり、フリマアプリの規約でも禁止されています。確認できない点がある高額品は、鑑定士のいる買取店や鑑定サービスで確かめてから売りましょう。';

export const AUTH: Record<string, AuthInfo> = {
  "ARC'TERYX": {
    official: { label: 'アークテリクス公式：偽造品について', url: 'https://arcteryx.com/help/counterfeit' },
    points: [
      { text: 'ロゴの刺しゅうが整っていて、アポストロフィを含めて「Arc’teryx」の綴りが正しい', official: true },
      { text: 'ファスナーは YKK か Vislon の高品質なもので、スライダーは同系色の粉体塗装', official: true },
      { text: 'ラベルはどの製品も同じ位置にあり、ブランド名が刺しゅうされている', official: true },
      { text: 'シームテープが細くしなやかで、丁寧に貼られている', official: true },
    ],
    copied: ['ガンマMX', 'ガンマLT', 'セリウムLT', 'ソリウムAR', 'アトムAR', 'ベータ', 'アルファ'],
    jpHolder: ['アメアスポーツ'],
  },
  'STONE ISLAND': {
    official: { label: 'ストーンアイランド公式：真贋の確認', url: 'https://stoneisland.com/hk/Authenticity' },
    points: [
      { text: '2014年春夏以降の製品は、内側のセキュリティラベルに12桁の認証コード（Certilogo）がある。公式の認証ページで入力するかQRコードを読み取る', official: true },
      { text: '本物のコードを写した偽物もある。認証ページで確認された回数が多すぎないかも見る' },
      { text: 'ボタンにブランドの刻印があるか。腕のバッジ（コンパスのワッペン）の刺しゅうとボタン留めの作り' },
      { text: '製造国は主にイタリアかルーマニア（目安）' },
    ],
    madeIn: ['イタリア', 'ルーマニア', 'ITALY', 'ROMANIA'],
  },
  'STONE ISLAND SHADOW PROJECT': {
    official: { label: 'ストーンアイランド公式：真贋の確認', url: 'https://stoneisland.com/hk/Authenticity' },
    points: [{ text: 'ストーンアイランドと同じく、内側のラベルの認証コード（Certilogo）を公式で確認する', official: true }],
  },
  MONCLER: {
    official: { label: 'モンクレール公式の認証ページ', url: 'https://code.moncler.com' },
    points: [
      { text: '近年の製品はタグにNFCチップとQRコードがあり、公式の認証ページで確かめられる', official: true },
      { text: 'ロゴ型のラベル（山と雄鶏のマーク）に印刷された英数字のコードが、公式の認証ページの情報と一致するか', official: true },
      { text: 'ワッペンの雄鶏の刺しゅう・縁取りが細かく整っているか。ダウンのボリュームとにおい' },
    ],
    copied: ['マヤ', 'モンジュネーブル', 'エルミンヌ', 'クリュニー'],
    jpHolder: ['モンクレール'],
  },
  'MONCLER GRENOBLE': { points: [{ text: 'モンクレールと同じく、タグのNFC・QRコードを公式の認証ページで確認する', official: true }] },
  'MONCLER GENIUS': { points: [{ text: 'モンクレールと同じく、タグのNFC・QRコードを公式の認証ページで確認する', official: true }] },
  'Moncler Enfant': { points: [{ text: 'モンクレールと同じく、タグのNFC・QRコードを公式の認証ページで確認する', official: true }] },
  'CANADA GOOSE': {
    official: { label: 'カナダグース公式：偽造品について', url: 'https://www.canadagoose.com/fr/en/counterfeit.html' },
    points: [
      { text: '肩のアークティックディスク（北極の地図のワッペン）の刺しゅうが細かく、糸の色ムラがない', official: true },
      { text: 'ワッペンのメープルリーフの形が正しい（葉の各部分がきちんとつながっている）', official: true },
      { text: '「Canada」「Arctic」の綴りの誤りは偽物の特徴', official: true },
      { text: '内側のラベル・洗濯表示・認証ラベルの書体と縫い付け' },
    ],
    copied: ['ジャスパー', 'シャトー', 'エクスペディション', 'ウィンダム'],
  },
  'THE NORTH FACE': {
    points: [
      { text: '日本で正規に売られた製品は、品質表示の表示者が「株式会社ゴールドウイン」。品番は N で始まる英数字（例：ND、NP、NY、NT など＋数字）' },
      { text: '海外で買った製品（並行輸入品・韓国のホワイトレーベルなど）は本物でもタグが違う。表示者が違うだけで偽物とは限らない' },
      { text: 'ファスナーは YKK が一般的。ロゴの刺しゅうの文字間・にじみ' },
      { text: '洗濯表示の情報量が多い（偽物は短いことが多いと言われる）' },
      { text: 'バルトロライトジャケットなど日本企画のモデルで、ゴールドウインの表示が無いものは要注意' },
    ],
    jpHolder: ['ゴールドウイン', 'GOLDWIN'],
    copied: ['ヌプシ', 'バルトロライト', 'マウンテンライト', 'マウンテンジャケット', 'デナリ', 'ヒマラヤンパーカ'],
  },
  'THE NORTH FACE PURPLE LABEL': {
    points: [{ text: 'ナナミカが企画・販売するライン。品質表示の表示者・品番（N で始まる）を確認' }],
    jpHolder: ['ナナミカ', 'ゴールドウイン'],
  },
  Patagonia: {
    points: [
      { text: '首の内側のタグに「STY」で始まる品番（スタイル番号）がある。番号を検索して同じ色・形の製品があるか' },
      { text: '日本の正規品の表示者は「パタゴニア・インターナショナル・インク 日本支社」' },
      { text: 'P-6ロゴのワッペン（山の絵）の色の境目・刺しゅうの細かさ' },
    ],
    jpHolder: ['パタゴニア'],
    copied: ['レトロX', 'シンチラ', 'ダウンセーター'],
  },
  Supreme: {
    points: [
      { text: 'ボックスロゴの刺しゅうの密度・文字の間隔・角のライン。にじみや糸のはみ出しがないか' },
      { text: '首のタグの形・書体・縫い付け方、洗濯タグの表記を、同じシーズンの確実な正規品の画像と比べる' },
      { text: 'タグの RN 番号だけでは本物の証明にならない' },
      { text: '発売シーズンと商品名を調べ、その年にその色・柄が出ていたか確かめる' },
    ],
    copied: ['ボックスロゴ', 'Box Logo'],
    note: '偽物が非常に多いブランド。高額品は鑑定サービスの利用を強くすすめます。',
  },
  'COMME des GARÇONS PLAY': {
    points: [
      { text: 'ハートのワッペン（目のあるハート）の形・目の位置・刺しゅうの細かさを公式の写真と比べる' },
      { text: '日本の正規品の表示者は「株式会社コム デ ギャルソン」。多くは日本製' },
    ],
    jpHolder: ['コム デ ギャルソン', 'コムデギャルソン'],
    madeIn: ['日本', 'JAPAN'],
    copied: ['ハートロゴTシャツ', 'ハートロゴカーディガン'],
  },
  'COMME des GARÇONS': { points: [{ text: '品質表示の表示者「株式会社コム デ ギャルソン」と、タグの品番（英字2文字＋数字）・シーズン表記を確認' }], jpHolder: ['コム デ ギャルソン', 'コムデギャルソン'], madeIn: ['日本', 'JAPAN'] },
  'COMME des GARÇONS HOMME PLUS': { points: [{ text: '品質表示の表示者「株式会社コム デ ギャルソン」と、品番・シーズン表記を確認' }], jpHolder: ['コム デ ギャルソン', 'コムデギャルソン'], madeIn: ['日本', 'JAPAN'] },
  'BLACK COMME des GARÇONS': { points: [{ text: '品質表示の表示者「株式会社コム デ ギャルソン」と、ロゴの書体を確認' }], jpHolder: ['コム デ ギャルソン', 'コムデギャルソン'] },
  'Yohji Yamamoto': { points: [{ text: '品質表示の表示者「株式会社ヨウジヤマモト」、タグの品番とシーズン表記を確認。多くは日本製' }], jpHolder: ['ヨウジヤマモト'], madeIn: ['日本', 'JAPAN'] },
  'Yohji Yamamoto POUR HOMME': { points: [{ text: '品質表示の表示者「株式会社ヨウジヤマモト」、品番・シーズン表記を確認' }], jpHolder: ['ヨウジヤマモト'], madeIn: ['日本', 'JAPAN'] },
  'ISSEY MIYAKE': { points: [{ text: '品質表示の表示者「株式会社イッセイ ミヤケ」、品番（英字2文字＋数字）を確認' }], jpHolder: ['イッセイ ミヤケ', 'イッセイミヤケ'], madeIn: ['日本', 'JAPAN'] },
  'PLEATS PLEASE': {
    points: [
      { text: '品質表示の表示者「株式会社イッセイ ミヤケ」、品番（PP で始まる英数字）を確認' },
      { text: 'プリーツの幅・折り目がそろっていて、生地にハリがある（偽物はプリーツが浅く不ぞろいなことがある）' },
    ],
    jpHolder: ['イッセイ ミヤケ', 'イッセイミヤケ'],
    madeIn: ['日本', 'JAPAN'],
  },
  'HOMME PLISSÉ ISSEY MIYAKE': { points: [{ text: '品質表示の表示者「株式会社イッセイ ミヤケ」、品番（HP で始まる英数字）とプリーツの整い方を確認' }], jpHolder: ['イッセイ ミヤケ', 'イッセイミヤケ'], madeIn: ['日本', 'JAPAN'] },
  NIKE: {
    points: [
      { text: 'タグにスタイルコード（英字2文字＋数字4桁−数字3桁。例：DD1391-100）がある。検索して同じ色の製品か確かめる' },
      { text: 'スウッシュの刺しゅう・プリントの形と位置、タグの書体と縫製' },
      { text: '日本の正規品の表示者「ナイキジャパン」' },
    ],
    jpHolder: ['ナイキ'],
    copied: ['エアジョーダン', 'ダンク', 'エアフォース1', 'テックフリース'],
  },
  JORDAN: { points: [{ text: 'タグのスタイルコードを検索し、同じ色・形の製品があるか確かめる' }, { text: 'ジャンプマンのロゴの形（手足のバランス）・刺しゅうの細かさ' }] },
  adidas: {
    points: [
      { text: 'タグに品番（英字2文字＋数字4桁。例：IB1234）がある。検索して同じ製品か確かめる' },
      { text: '3本線・トレフォイル（三つ葉）ロゴの形と刺しゅう' },
    ],
    jpHolder: ['アディダス'],
  },
  'adidas Originals': { points: [{ text: 'タグの品番（英字2文字＋数字4桁）を検索して同じ製品か確かめる' }], jpHolder: ['アディダス'] },
  'LOUIS VUITTON': {
    points: [
      { text: '服の内側のタグに製造番号・品番の表記がある。ロゴ・モノグラムの柄が縫い目で不自然に切れていないか' },
      { text: 'ボタン・ファスナーの刻印（LOUIS VUITTON の文字）の書体と深さ' },
    ],
    note: '服の真贋は鞄より難しく、鑑定士でも判断が分かれることがあります。必ず鑑定を。',
  },
  CHANEL: { points: [{ text: '内側の白いタグの品番・シーズン表記、ボタンのココマーク（CC）の刻印、ツイード生地とブレード（縁取り）の作り' }], note: '高額品のため鑑定士のいる買取店へ。' },
  HERMES: { points: [{ text: 'タグの書体と縫い付け、ボタンの刻印、生地の質。服は流通が少なく偽物も精巧なことがある' }] },
  GUCCI: { points: [{ text: '内側のタグの品番などの英数字の表記と書体。GG柄・ウェブライン（緑赤緑）の色と縫い目での柄合わせ' }] },
  PRADA: {
    official: { label: 'プラダ公式：真贋について', url: 'https://www.prada.com/us/en/info/faqs/authenticity' },
    points: [{ text: '三角プレートのロゴ（PRADA MILANO）の文字と角の作り、タグの書体' }],
  },
  DIOR: { points: [{ text: 'タグの品番・シーズン表記と書体、ロゴの刺しゅう・オブリーク柄の柄合わせ' }] },
  CELINE: { points: [{ text: 'ロゴの書体（2018年以降は「CELINE」、それ以前は「CÉLINE」とアクセント付き）がタグの年代と合っているか' }] },
  'SAINT LAURENT': { points: [{ text: 'ロゴの表記（2012年以降のプレタポルテは「SAINT LAURENT PARIS」が中心）とタグの書体' }] },
  BALENCIAGA: { points: [{ text: 'ロゴの書体と文字間、タグの品番、プリントの質（ひび割れ方・にじみ）' }], copied: ['ロゴパーカ', 'トラックスーツ'] },
  BURBERRY: {
    points: [
      { text: 'チェック柄（ノバチェック）が縫い目・ポケットでそろっているか' },
      { text: '2015年まで日本では三陽商会がライセンス生産（バーバリー ロンドン、ブルーレーベル、ブラックレーベル）。タグの表示者と年代が合っているか' },
      { text: '古いタグの「Burberrys」（sつき）は年代の目安' },
    ],
    jpHolder: ['バーバリー', '三陽商会'],
  },
  'BLUE LABEL CRESTBRIDGE': { points: [{ text: '表示者が「株式会社三陽商会」' }], jpHolder: ['三陽商会'] },
  'BLACK LABEL CRESTBRIDGE': { points: [{ text: '表示者が「株式会社三陽商会」' }], jpHolder: ['三陽商会'] },
  'POLO RALPH LAUREN': {
    points: [
      { text: 'ポロプレーヤー（馬に乗った人）の刺しゅうの細かさ（マレットの形・馬の脚）' },
      { text: '品質表示の表示者と、タグの書体・サイズ表記' },
    ],
    jpHolder: ['ラルフ ローレン', 'ラルフローレン', 'インパクト21'],
    copied: ['ビッグポニー', 'ポロベア'],
  },
  LACOSTE: { points: [{ text: 'ワニの刺しゅうが細かく立体的（歯や爪まで表現）。サイズは数字（2〜7など）表記' }] },
  'A BATHING APE': {
    points: [
      { text: '猿の顔（エイプヘッド）の形・迷彩柄の配置、首タグと洗濯タグの表記を正規品の写真と比べる' },
      { text: 'シャークパーカは、フードのファスナー・刺しゅう（WGM・PONR）の作り' },
    ],
    copied: ['シャークパーカ', 'ベイプスタ', 'カモ柄'],
  },
  'STÜSSY': { points: [{ text: 'ストックロゴの書体と、首タグの年代（黒タグ・白タグ）がデザインと合っているか' }] },
  'OLD STUSSY': { points: [{ text: '黒タグ（80〜90年代）・紺タグなど、タグと生産国（USA製など）の組み合わせが年代と合っているか' }] },
  'FEAR OF GOD ESSENTIALS': { points: [{ text: 'ラバーロゴ・反射ロゴの文字間と貼り付け、首のタグの書体を公式の写真と比べる' }], copied: ['ロゴパーカ', 'スウェットパンツ'] },
  'OFF-WHITE': { points: [{ text: '斜めの矢印・クロスアローのプリントの太さと間隔、タグの書体、結束バンド型のタグ（付属品）' }] },
  'CHROME HEARTS': { points: [{ text: 'プリントの細かさ・タグの書体、購入証明（直営店のレシート）。非常に偽物が多い' }], note: '鑑定を強くすすめます。' },
  'GALLERY DEPT.': { points: [{ text: '手作業のペイント・ダメージ加工の質、タグの書体' }] },
  'SAINT MICHAEL': { points: [{ text: 'ダメージ加工・プリントの質と、タグの書体。高額で偽物が多い' }], note: '鑑定を強くすすめます。' },
  READYMADE: { points: [{ text: 'ヴィンテージ素材の再構築のため1点ずつ違う。タグと付属品（ロゴのテープ）を確認' }], note: '鑑定を強くすすめます。' },
  ENNOY: { points: [{ text: '刺しゅうロゴの書体と位置、タグを正規品と比べる。発売数が少なく偽物が出回る' }] },
  'HUMAN MADE': { points: [{ text: 'ハートのロゴ・プリントの質、首タグ（Dry Alls など）の書体' }] },
  VERDY: { points: [{ text: 'コラボ元（Girls Don’t Cry・Wasted Youth）の表記とプリントの質。抽選・限定品のため偽物が出回る' }] },
  'Champion REVERSE WEAVE': { points: [{ text: 'タグの年代（単色タグ・トリコタグ〈70〜80年代〉・刺しゅうタグ など）と、生地の厚み・脇のリブの有無' }], note: '偽物というより「復刻」との見分けが価格に影響します。' },
  "Levi's BIG E": { points: [{ text: '赤タブの「LEVI’S」の E が大文字（1971年ごろまで）。ボタン裏の刻印・裾のセルビッジ（赤耳）・縫製' }, { text: '復刻（LVC やバレンシア工場製）と区別する。復刻は内タグの年代表記・製造国で分かる' }], note: '偽物というより「復刻」との見分けが価格に影響します。' },
  "Levi's 501XX": { points: [{ text: '大戦モデル・XX は年代判定が専門的。ボタン裏の刻印、パッチ（紙・革）、赤タブ、隠しリベットを確認' }], note: '数万〜数十万円になることがあるため、ヴィンテージに詳しい古着店で査定を。' },
  Barbour: { points: [{ text: '内側のタグのワラント（王室御用達の紋章）の数と、タグの年代表記' }, { text: 'ワックスのにおい・生地の厚み、ファスナーの刻印' }], copied: ['ビデイル', 'ビューフォート'] },
  MACKINTOSH: { points: [{ text: 'ゴム引き生地（ボンディング）の縫い目テープ、タグの表記と製造国（スコットランド製）' }], madeIn: ['イギリス', 'スコットランド', 'SCOTLAND', 'UK', 'ENGLAND'] },
  'MAISON MARGIELA': { points: [{ text: '背中の外側に4つの白いステッチ（四隅留め）、数字のタグ（0〜23 のどれに丸がついているか）の書体' }] },
  'RICK OWENS': { points: [{ text: 'タグの書体と品番（英字＋数字）、縫製と素材感' }] },
  'RAF SIMONS': { points: [{ text: 'シーズンの表記とタグの年代、アーカイブ品は実在するデザインかを確かめる' }], note: '高額なアーカイブ品は鑑定を。' },
  'NUMBER (N)INE': { points: [{ text: 'タグの年代表記とシーズン、アーカイブ品は実在するデザインか' }] },
  visvim: { points: [{ text: 'タグの表記と品番、素材感（天然染料・ハンドメイドの加工）' }] },
  KAPITAL: { points: [{ text: 'タグの表記と刺しゅう・ボロ加工の質' }] },
  'TATRAS': { points: [{ text: 'ロゴワッペンの作りとタグの表記を、公式の写真と比べる' }] },
  'TENDERLOIN': { points: [{ text: '製品数が少なく偽物が出回る。タグの書体と生地の厚み' }] },
  'GOODENOUGH': { points: [{ text: 'タグの年代（90年代）とプリントの質。古着として高値のため偽物・後年の復刻に注意' }] },
  'NEIGHBORHOOD': { points: [{ text: 'タグの品番とシーズン表記、プリント・刺しゅうの書体' }] },
  WTAPS: { points: [{ text: 'タグの品番（年＋シーズン＋番号）と書体、刺しゅうの細かさ' }] },
  'New Balance': { points: [{ text: 'タグの品番を検索。「MADE IN USA / UK」のモデルは製造国表記を確認' }] },
  'Onitsuka Tiger': { points: [{ text: 'タグの品番を検索して同じ色の製品があるか。オニツカストライプの縫い位置' }] },
  'TOM FORD': { points: [{ text: 'タグの書体と品番、付属品の刻印' }] },
  'GOLDEN GOOSE': { points: [{ text: 'タグの書体と品番、星マークの形' }] },
  'Mitchell & Ness': { points: [{ text: 'タグの品番と、ワッペン・刺しゅうの縫い付け。古いチームのジャージは復刻品も多い' }] },
  'Ralph Lauren Kids': { points: [{ text: 'ポロプレーヤーの刺しゅうの細かさ、タグの表示者' }], jpHolder: ['ラルフ ローレン', 'ラルフローレン'] },
  'THE NORTH FACE KIDS': { points: [{ text: '日本の正規品は表示者「株式会社ゴールドウイン」、品番は N で始まる' }], jpHolder: ['ゴールドウイン'] },
  'MARK & LONA': { points: [{ text: 'スカルのロゴの形とラインストーン・刺しゅうの作り、タグ' }] },
  'PEARLY GATES': { points: [{ text: 'タグの表示者（TSI グループ）とロゴ（ウサギ・ニコちゃん）のプリントの質' }] },
  'JACK BUNNY!!': { points: [{ text: 'タグの表示者とキャラクター（ウサギ）のプリント・刺しゅう' }] },
  'MASTER BUNNY EDITION': { points: [{ text: 'タグの表示者とロゴの作り' }] },
  FENDI: { points: [{ text: 'ズッカ柄（FFの柄）の柄合わせとタグの書体' }] },
  GIVENCHY: { points: [{ text: 'ロゴの書体と文字間、タグの品番' }] },
  VERSACE: { points: [{ text: 'メデューサのボタン・金具の刻印と、バロック柄の柄合わせ' }] },
  'DOLCE&GABBANA': { points: [{ text: 'タグの書体と品番、プリントの質' }] },
  'PALM ANGELS': { points: [{ text: 'ロゴの書体と文字間、タグの品番' }] },
  AMIRI: { points: [{ text: 'ダメージ加工の質、タグの書体と品番' }] },
  'FEAR OF GOD': { points: [{ text: 'タグの書体とコレクション名（Seventh Collection など）、縫製' }] },
};
