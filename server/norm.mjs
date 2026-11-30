// 表記ゆれをそろえる（src/lib/appraise.ts の norm と同じ規則。どちらかを変えたら両方変える）。
const KANA_OFFSET = 0x60;

export function norm(s) {
  return String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + KANA_OFFSET))
    .replace(/[\s・･.\-‐－_'’‘`"“”&＆,，。、/／()（）!！:：;+＋#＃*~〜!?？@]/g, '')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae');
}

export const isAscii = (s) => /^[\x00-\x7f]+$/.test(s);

/** 「Lee (brand)」「ノースフェイス (企業)」のような括弧の補足を外す */
export const stripParen = (s) => String(s ?? '').replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();

/** ブランドのキーにしない一般的な言葉 */
export const STOP_KEYS = new Set(
  [
    'the', 'shop', 'store', 'stores', 'fashion', 'clothing', 'clothes', 'apparel', 'wear', 'sports', 'sport', 'outdoor', 'brand', 'brands',
    'group', 'company', 'inc', 'ltd', 'co', 'corp', 'vintage', 'japan', 'tokyo', 'paris', 'london', 'milano', 'milan', 'newyork', 'usa',
    'jeans', 'denim', 'shoes', 'boutique', 'collection', 'design', 'designs', 'studio', 'label', 'original', 'originals', 'basic', 'basics',
    'men', 'mens', 'women', 'womens', 'kids', 'baby', 'home', 'life', 'style', 'official', 'online', 'outlet', 'factory', 'premium',
    'ファッション', 'アパレル', 'ブランド', 'ジーンズ', 'スポーツ', 'ショップ', 'ストア', 'デザイン', 'コレクション', 'キッズ', 'ベビー',
  ].map((x) => norm(x)),
);
