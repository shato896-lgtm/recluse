// アプリ全体で使う型。Gemini の構造化出力（responseJsonSchema）と1対1で対応させている。
// Gemini は「写真の理解」と「文章の生成」だけに使う（画像生成は使わない）。

export type DestinationId = 'sell' | 'repair' | 'remake' | 'give' | 'collect';

export type Reason = 'size' | 'damaged' | 'taste' | 'attached';

export type Grade = 'A' | 'B' | 'C' | 'D';

export type Difficulty = '低' | '中' | '高';

export type GarmentCategory = 'Tシャツ' | 'シャツ' | 'パンツ' | 'ニット' | 'ジャケット' | 'コート' | 'その他';

export const CATEGORIES: GarmentCategory[] = ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート', 'その他'];

/** 見た目の色（AIはこの中から選ぶ。商品のカラーリングの知識も同じ名前で書く） */
export const COLOR_IDS = ['白', '黒', 'グレー', '紺', '青', '水色', '赤', 'エンジ', 'ピンク', '紫', 'オレンジ', '黄', '緑', 'カーキ', 'ティール', '茶', 'ベージュ', '銀', '金', 'マルチ'] as const;
export type ColorId = (typeof COLOR_IDS)[number];

/** 柄 */
export const PATTERN_IDS = ['無地', 'ボーダー', 'ストライプ', 'チェック', '迷彩', 'ロゴの総柄', '花柄', 'ペイズリー', 'ドット', 'アニマル柄', 'タイダイ', '写真・イラスト', '切り替え', '和柄', 'その他'] as const;
export type PatternId = (typeof PATTERN_IDS)[number];

/** 撮影した写真（3枠） */
export interface PhotoSet {
  whole: string | null; // 全体（必須） data URL
  tag: string | null; // タグ（任意）
  damage: string | null; // 傷んだところ（任意）
}

export interface AnalysisInput {
  photos: PhotoSet;
  reason: Reason;
}

/** 回収基準の判定に使う服の特徴 */
export interface CollectTraits {
  dirty: boolean; // 落ちない汚れ・臭い・油
  wet: boolean; // 濡れ・湿り
  torn: boolean; // 破れ・穴
  padded: boolean; // ダウン・中綿入り
  leather: boolean; // 革・合皮が主素材
  underwear: boolean; // 下着・靴下・水着
  uniform: boolean; // 制服・作業着・ユニフォーム
  synthetic: boolean; // フリース・ジャージ等の合成繊維が主体
  knit: boolean; // ニット・セーター
  material: string | null; // 主素材
}

/** タグから読み取った事実 */
export interface TagFacts {
  /** 日本語の品質表示（組成・洗濯表示・表示者）が写っているか。タグ写真が無い・読めないときは null */
  jpLabel: boolean | null;
  /** 品質表示の表示者名 */
  holder: string | null;
  /** 製造国の表記（例：MADE IN ITALY、日本製） */
  madeIn: string | null;
  /** 品番・スタイルコード・シリアルなどの英数字 */
  codes: string[];
  /** タグに書かれている文字（書き写し。年代の手がかりに使う） */
  text?: string[];
  /** 洗濯表示の種類：new_jis=2016年12月以降の日本の記号 / old_jis=それ以前の日本の記号 / symbols=海外の記号 / text=文字だけ / none=無い */
  care?: 'new_jis' | 'old_jis' | 'symbols' | 'text' | 'none' | null;
  /** Tシャツ・スウェットの袖や裾の縫い方 */
  stitch?: 'single' | 'double' | null;
}

export interface SearchSource {
  title: string;
  url: string;
}

/** AIサーチ（Geminiの視覚・知識推論）による調査要点と確認キーワード */
export interface AiSearchInfo {
  /** ブランドの有無を問わず、服の状態・特徴からAIサーチして導いた最適ルートの根拠 */
  summary: string;
  /** さらに詳しく調べるときの参考キーワード */
  queries: string[];
  /** 参照情報源（任意） */
  sources: SearchSource[];
}

/** 分析結果（Gemini の JSON 出力と同じ形。価格と状態はアプリの査定データで決め直す） */
export interface AnalysisResult {
  item: {
    category: GarmentCategory;
    color: string | null;
    brand: string | null;
    material: string | null;
    size: string | null;
    /** モデル名・商品名・プリントの内容（タグや見た目から読めた場合） */
    model?: string | null;
    /** 見た目の色（面積の大きい順・最大4つ） */
    colors?: ColorId[];
    /** 柄 */
    pattern?: PatternId | null;
    /** 写真に見えるロゴ・マーク・ワッペン・柄・特徴的な形（見えたとおりの短い言葉。ブランドの推測は書かない） */
    marks?: string[];
  };
  /** タグから読み取った事実（真贋の確認ポイントとの照合に使う。判定はしない） */
  tags?: TagFacts;
  condition: {
    grade: Grade;
    damages: string[]; // 毛玉、シミ、穴、色あせ など
  };
  price: {
    min: number; // 円
    max: number; // 円
    basis: string; // 根拠の短い説明
  };
  recommendation: DestinationId;
  reasons: string[]; // 最大3つ
  alternatives: { destination: DestinationId; whyNot: string }[]; // 残り4つ。おすすめ順
  repair: {
    steps: string[];
    difficulty: Difficulty;
    minutes: number;
    tools: string[];
  } | null;
  remake: {
    title: string;
    work: string;
    difficulty: Difficulty;
    minutes: number;
    tools: string[];
  }[];
  collect: CollectTraits;
  /** AIサーチ（Google検索グラウンディング）による調査結果 */
  aiSearch?: AiSearchInfo;
}

export interface SellSettings {
  feeRate: number; // 手数料率 (0.1 = 10%)
  shipping: number; // 送料（円）
  listingMinutes: number; // 出品の手間（分）
  minWage: number; // 最低時給（円）
}

export interface Area {
  pref: string;
  city: string; // '' は都道府県全体
}

export interface AppSettings {
  area: Area | null;
  /** AIを使わずに判定する（写真の色・形・傷みはこの端末で読み取る） */
  noAi?: boolean;
  /** 利用者自身の Gemini API キー（任意・ブラウザ内のみ保存。上限回避用） */
  userApiKey?: string;
  /** ホームのカードの並び（長押しで並べ替えたもの） */
  homeOrder?: string[];
}

export type EntryStatus = 'todo' | 'done';

export interface HistoryEntry {
  id: string;
  date: string; // ISO
  destination: DestinationId;
  category: GarmentCategory;
  brand: string | null;
  weightKg: number;
  thumb: string | null; // 小さなサムネイル data URL
  status: EntryStatus;
  doneAt?: string;
  soldPrice?: number; // 売れた金額（手取り）
  expectedNet?: number; // 判定時の手取り見込み
  /** あとから判定を見直すための保存（写真はサムネイルだけ） */
  result?: AnalysisResult;
  reason?: Reason;
  aiMode?: 'gemini' | 'demo' | 'manual';
}
