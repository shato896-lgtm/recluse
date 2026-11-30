// 見た目の知識（色・柄・ロゴの手がかり・カラーリング）の入り口。
import { COLORWAYS } from './colorways';
import { teamColorsOf } from './teamColors';

export { VISUAL_CUES } from './cues';
export { COLOR_INFO, PATTERN_HINT, colorsIn, toColorId, toPatternId } from './palette';
export { COLORWAYS } from './colorways';
export { TEAM_COLORS, teamColorsOf } from './teamColors';

/** チームのカラーを商品名から推定してよいブランド（チームもの） */
const TEAM_BRANDS = new Set(['VINTAGE SPORTS TEAM', 'Starter']);

/**
 * 商品のカラーリング（"白,黒" の形）。書いてあればそれ、なければ有名なカラーリングの表、
 * チームものならチーム名から。分からなければ空文字。
 */
export function colorsForProduct(brand: string, label: string, explicit = ''): string {
  if (explicit) return explicit;
  const c = COLORWAYS[label];
  if (c) return c;
  if (TEAM_BRANDS.has(brand)) return teamColorsOf(label) ?? '';
  return '';
}
