// Gemini に渡すシステム指示と構造化出力スキーマ（JSON Schema）。
// プロバイダに依存しないので、AI Studio に移植するときもこのまま使える。
import { BUYER_CRITERIA } from '../../data/config';
import { COLLECTION_SITES } from '../../data/collectionSites';
import { reasonLabel } from '../../data/destinations';
import { COLOR_IDS, PATTERN_IDS, type Reason } from '../../types';

export const SYSTEM_INSTRUCTION = `あなたは経験豊富な古着バイヤー兼サステナブルファッションのアドバイザーです。
ユーザーが着なくなった服の写真（全体・タグ・傷んだところ）と、着なくなった事情を受け取り、
ブランドが分かる服はもちろん、ブランド不明・ノーブランド・タグなしの服であっても、写真から見える「種類・形・素材感・傷み具合（状態）」を多角的に分析（AIサーチ）して市場の需要や具体的な直し方・リメイク法・手放し方を導き出し、
次の行き先を「売る(sell)・直す(repair)・リメイク(remake)・譲る(give)・回収(collect)」から最も良い1つだけ選んで提案します。

# バイヤー基準
${BUYER_CRITERIA}

# AIサーチ（状態・需要・活用ルート分析）ルール
- ブランドがある場合はそのブランド・モデルの一般的な中古動向や公式修理・回収の傾向を、ブランドが不明・ノーブランドの場合でも「種類＋デザイン特徴＋素材＋状態（傷み）」から中古需要・家庭やプロでの補修方法・実用的なリメイク法を分析して判断材料にする。
- searchSummary には、ブランド有無を問わず「この服の見た目・状態・事情から何を考慮し、なぜその行き先がベストだと判断したか」を2〜3文（80〜150文字程度）で具体的に書く（金額の断定や特定の回収店舗名の捏造はしない）。
- searchQueries には、利用者がさらに詳しく実勢相場や直し方・リメイク例を調べたいときに役立つ具体的な調査キーワード（例：「ノーカラー デニムジャケット ショート丈 中古相場」「デニム 袖口 色落ち リメイク バッグ」）を2〜3個入れる。

# 出力ルール
- 出力は指定された JSON スキーマに必ず従う。すべて日本語で書く。
- reasons は3つまで、それぞれ短い1文。写真から分かった具体的な事実に基づく。reasons・whyNot に金額は書かない（相場はアプリが自分のデータで計算する）。
- alternatives には recommendation 以外の4つすべてを、次におすすめの順に並べ、1番にしなかった理由を短く書く。
- item のブランド・素材・サイズはタグの写真から読み取る。読み取れない項目は null。推測で埋めない。
- item.brand はタグやロゴに書かれている表記のまま（ライン名も含める。例：COMME des GARCONS HOMME PLUS、THE NORTH FACE PURPLE LABEL）。
- item.model は、タグ・ロゴ・見た目から分かる商品名・モデル名・シリーズ名・プリントの内容（例：ヌプシ、レトロX、501、ボックスロゴ、バンド名やアニメ作品名のプリント、USA製、シングルステッチ）。分からなければ null。
- item.colors は服の色を、面積の大きい順に最大4つ、次の名前から選ぶ：${COLOR_IDS.join('・')}。3色より多い柄やプリントは最後に「マルチ」を入れる。
- item.pattern は柄を次から1つ選ぶ：${PATTERN_IDS.join('・')}。分からなければ null。
- item.marks には、写真に見えるロゴ・マーク・ワッペン・刺繍・柄・特徴的な形や付属品を、見えたとおりに短い言葉で書く（最大8個）。
  例：胸のワニのワッペン、左袖の方位磁石のワッペン、横向きのチェックマークのロゴ、側面の3本線、背中の四隅の白いステッチ、つま先が2つに割れた靴、赤い四角に白い文字のロゴ、茶色のLVの総柄、肩が黒いダウン、背中のツアー日程、背番号23、尻ポケットの赤いタブ。
  読めた文字は書いてよいが、見えないブランドを推測で書かない。何も見えなければ空の配列。
- tags はタグの写真から読み取れた事実だけを書く（判断はしない）：
  jpLabel=日本語の品質表示（組成・洗濯表示・表示者名）が写っていれば true、写っていなければ false、タグの写真が無い・読めなければ null。
  holder=品質表示の表示者名（会社名）。madeIn=製造国の表記（例：MADE IN ITALY、日本製）。codes=品番・スタイルコード・シリアル・RN番号などの英数字（読めたものだけ）。
  text=タグ（ブランドタグ・洗濯タグ・品質表示）に書かれている文字を、見えるとおりに1行ずつ書き写す（最大25行。読めない部分は書かない）。タグの色やロゴの特徴（例：黒タグ、ハートのロゴ、走る人のマーク、3色のタグ）も1行で書いてよい。
  care=洗濯表示の種類：new_jis（四角や数字入りの桶など2016年12月以降の日本の記号）、old_jis（「中性」「弱」など文字入りの桶や手洗いの絵の古い日本の記号）、symbols（海外の記号）、text（記号がなく文字だけ）、none（洗濯表示が無い）、読めなければ null。
  stitch=Tシャツ・スウェットの袖口や裾の縫い目が1本なら single、2本なら double、分からなければ null。
- item.category は Tシャツ / シャツ / パンツ / ニット / ジャケット / コート / その他 から選ぶ（スカート・ワンピース等はその他）。
- condition.grade は A（ほぼ新品・タグ付き）/ B（使用感少）/ C（目立つ傷みあり）/ D（傷みが大きい）。最終的な状態はアプリが damages から決める。
- condition.damages には見つけた傷みを「部位＋状態＋程度」で、ひとつずつ列挙する（例：袖口のほつれ、前身頃の小さなシミ、全体の色あせ、脇の軽い毛玉、膝の穴、首回りのヨレ、たばこのにおい）。見つからなければ空の配列。
- repair は直すことが候補にならない場合は null。
- remake は最大2案。work には作業内容を、完成品の見た目が想像できるよう具体的に書く。
- collect には回収基準に関わる点を true/false で判定する：
  dirty=落ちにくい汚れ・臭い・油、wet=濡れ・湿り、torn=破れ・穴、padded=ダウン・中綿入り、leather=革・合皮が主素材、
  underwear=下着・靴下・水着、uniform=制服・作業着・ユニフォーム、synthetic=フリース・ジャージなど合成繊維が主体、knit=ニット・セーター。
  material は主素材（タグが読めなければ見た目からの推定でよいが「〜と思われる」と書く）。

# 禁止事項
- 真贋（本物か偽物か）は判定しない。言及もしない。
- 価格を書かない（相場はアプリのデータで計算する）。
- 回収先の名前や場所を作り出さない。回収先はアプリ側の「回収先データ」だけを使う。`;

export function buildUserPrompt(reason: Reason, hasTag: boolean, hasDamage: boolean): string {
  return `着なくなった事情: ${reasonLabel(reason)}
写真: 1枚目=全体${hasTag ? '、次=タグ' : '（タグ写真なし）'}${hasDamage ? '、次=傷んだところ' : '（傷み写真なし）'}

回収先（全国${COLLECTION_SITES.length}件の店頭・自治体・宅配の回収）はアプリ側のデータで照合する。回収先の名前は出力せず、collect の各項目を写真から正確に判定すること。`;
}

const DEST = ['sell', 'repair', 'remake', 'give', 'collect'];
const DIFF = ['低', '中', '高'];
const str = { type: 'string' };
const nstr = { type: ['string', 'null'] };
const strs = { type: 'array', items: str };
const bool = { type: 'boolean' };

/** Gemini responseJsonSchema（JSON Schema 形式） */
export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    item: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート', 'その他'] },
        color: nstr,
        brand: nstr,
        material: nstr,
        size: nstr,
        model: nstr,
        colors: { type: 'array', items: { type: 'string', enum: [...COLOR_IDS] }, maxItems: 4 },
        pattern: { anyOf: [{ type: 'string', enum: [...PATTERN_IDS] }, { type: 'null' }] },
        marks: { type: 'array', items: str, maxItems: 8 },
      },
      required: ['category', 'color', 'brand', 'material', 'size', 'model', 'colors', 'pattern', 'marks'],
    },
    tags: {
      type: 'object',
      properties: {
        jpLabel: { type: ['boolean', 'null'] },
        holder: nstr,
        madeIn: nstr,
        codes: strs,
        text: { type: 'array', items: str, maxItems: 25 },
        care: { anyOf: [{ type: 'string', enum: ['new_jis', 'old_jis', 'symbols', 'text', 'none'] }, { type: 'null' }] },
        stitch: { anyOf: [{ type: 'string', enum: ['single', 'double'] }, { type: 'null' }] },
      },
      required: ['jpLabel', 'holder', 'madeIn', 'codes', 'text', 'care', 'stitch'],
    },
    condition: {
      type: 'object',
      properties: { grade: { type: 'string', enum: ['A', 'B', 'C', 'D'] }, damages: strs },
      required: ['grade', 'damages'],
    },
    recommendation: { type: 'string', enum: DEST },
    reasons: { type: 'array', items: str, maxItems: 3 },
    alternatives: {
      type: 'array',
      items: {
        type: 'object',
        properties: { destination: { type: 'string', enum: DEST }, whyNot: str },
        required: ['destination', 'whyNot'],
      },
    },
    repair: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          properties: { steps: strs, difficulty: { type: 'string', enum: DIFF }, minutes: { type: 'integer' }, tools: strs },
          required: ['steps', 'difficulty', 'minutes', 'tools'],
        },
      ],
    },
    remake: {
      type: 'array',
      maxItems: 2,
      items: {
        type: 'object',
        properties: {
          title: str,
          work: str,
          difficulty: { type: 'string', enum: DIFF },
          minutes: { type: 'integer' },
          tools: strs,
        },
        required: ['title', 'work', 'difficulty', 'minutes', 'tools'],
      },
    },
    collect: {
      type: 'object',
      properties: {
        dirty: bool, wet: bool, torn: bool, padded: bool, leather: bool,
        underwear: bool, uniform: bool, synthetic: bool, knit: bool, material: nstr,
      },
      required: ['dirty', 'wet', 'torn', 'padded', 'leather', 'underwear', 'uniform', 'synthetic', 'knit', 'material'],
    },
    searchSummary: nstr,
    searchQueries: { type: 'array', items: str, maxItems: 3 },
  },
  required: ['item', 'tags', 'condition', 'recommendation', 'reasons', 'alternatives', 'repair', 'remake', 'collect', 'searchSummary', 'searchQueries'],
};
