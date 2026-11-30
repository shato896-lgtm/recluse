// 色の名前と見本の色、AIや人が書きがちな言い方（別名）。商品のカラーリングもこの名前で書く。
import { COLOR_IDS, PATTERN_IDS, type ColorId, type PatternId } from '../../../types';

export const COLOR_INFO: Record<ColorId, { hex: string; aliases: string[] }> = {
  白: { hex: '#f7f7f5', aliases: ['ホワイト', 'white', 'オフホワイト', 'セイル', 'sail', 'アイボリー', '生成り', 'クリーム'] },
  黒: { hex: '#1d1d1f', aliases: ['ブラック', 'black', 'オニキス', 'onyx'] },
  グレー: { hex: '#9a9ca1', aliases: ['灰色', 'gray', 'grey', 'チャコール', 'charcoal', 'セメント', 'cement', 'ヘザー'] },
  紺: { hex: '#22305a', aliases: ['ネイビー', 'navy', 'ダークブルー', 'インディゴ', 'indigo', 'オブシディアン', 'obsidian'] },
  青: { hex: '#2f63c8', aliases: ['ブルー', 'blue', 'ロイヤル', 'royal', 'コバルト', 'cobalt'] },
  水色: { hex: '#8cc4ea', aliases: ['ライトブルー', 'light blue', 'サックス', 'スカイブルー', 'ユニバーシティブルー', 'university blue', 'パウダーブルー', 'ベビーブルー'] },
  赤: { hex: '#d23a32', aliases: ['レッド', 'red', 'バーシティレッド', 'ジムレッド', 'インフラレッド', 'infrared', 'スカーレット'] },
  エンジ: { hex: '#7a2234', aliases: ['ワインレッド', 'バーガンディ', 'burgundy', 'マルーン', 'maroon', 'ボルドー', 'bordeaux', '臙脂', 'クラレット'] },
  ピンク: { hex: '#ef9ab8', aliases: ['pink', 'ローズ', 'rose', 'マゼンタ'] },
  紫: { hex: '#6c4ba3', aliases: ['パープル', 'purple', 'バイオレット', 'violet', 'ラベンダー', 'グレープ', 'grape'] },
  オレンジ: { hex: '#ee7d2b', aliases: ['orange', '橙'] },
  黄: { hex: '#f2cd2e', aliases: ['黄色', 'イエロー', 'yellow', 'マスタード', 'ボルト', 'volt', 'メイズ', 'maize'] },
  緑: { hex: '#2f8a4c', aliases: ['グリーン', 'green', 'フォレスト', 'ケリーグリーン', 'パイングリーン'] },
  カーキ: { hex: '#7d7a4e', aliases: ['khaki', 'オリーブ', 'olive', 'オリーブドラブ', 'セージ', 'sage'] },
  ティール: { hex: '#1f9a99', aliases: ['teal', '青緑', 'ターコイズ', 'turquoise', 'アクア', 'aqua', 'エメラルド'] },
  茶: { hex: '#7a4e2d', aliases: ['ブラウン', 'brown', 'モカ', 'mocha', 'キャメル', 'camel', 'チョコ'] },
  ベージュ: { hex: '#d9c6a3', aliases: ['beige', 'タン', 'tan', 'サンド', 'sand', 'カーキベージュ', 'ウィート', 'wheat', 'フラックス'] },
  銀: { hex: '#c3c7cc', aliases: ['シルバー', 'silver', 'メタリックシルバー'] },
  金: { hex: '#c9a23a', aliases: ['ゴールド', 'gold', 'メタリックゴールド'] },
  マルチ: { hex: 'linear-gradient(90deg,#d23a32,#f2cd2e,#2f8a4c,#2f63c8)', aliases: ['マルチカラー', 'multi', 'multicolor', '多色', 'レインボー'] },
};

/** 色の名前・別名を ColorId にする（分からなければ null） */
export function toColorId(s: string | null | undefined): ColorId | null {
  if (!s) return null;
  const t = s.trim().toLowerCase();
  if ((COLOR_IDS as readonly string[]).includes(t)) return t as ColorId;
  for (const id of COLOR_IDS) {
    if (id === t) return id;
    if (COLOR_INFO[id].aliases.some((a) => a.toLowerCase() === t)) return id;
  }
  return null;
}

/** 「白×黒」「ネイビー/白」のような文から色を拾う（出てきた順） */
export function colorsIn(text: string | null | undefined): ColorId[] {
  if (!text) return [];
  const t = text.toLowerCase();
  const found: { id: ColorId; at: number }[] = [];
  const pos = (w: string) => {
    // 英語の色名は単語として出たときだけ（tan が standard に当たらないように）
    if (/^[\x00-\x7f]+$/.test(w)) return t.search(new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`));
    return t.indexOf(w);
  };
  for (const id of COLOR_IDS) {
    const words = [id, ...COLOR_INFO[id].aliases].map((w) => w.toLowerCase());
    const at = Math.min(...words.map(pos).filter((i) => i >= 0), Infinity);
    if (at !== Infinity) found.push({ id, at });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.id);
}

export const PATTERN_HINT: Record<PatternId, string> = {
  無地: '柄のないもの',
  ボーダー: '横の縞',
  ストライプ: '縦の縞',
  チェック: 'タータン・ギンガム・千鳥格子など',
  迷彩: 'ウッドランド・タイガーなど',
  ロゴの総柄: 'モノグラムなどロゴを並べた柄',
  花柄: '花・植物の柄',
  ペイズリー: 'バンダナ柄など',
  ドット: '水玉',
  アニマル柄: 'ヒョウ・ゼブラ・ヘビなど',
  タイダイ: '絞り染め',
  '写真・イラスト': '大きなプリント（バンド・映画・キャラクター）',
  切り替え: '色の違う布を組み合わせたもの',
  和柄: '和の柄（龍・鯉・桜など）',
  その他: 'ほかの柄',
};

export const toPatternId = (s: unknown): PatternId | null => ((PATTERN_IDS as readonly string[]).includes(s as string) ? (s as PatternId) : null);
