// 商品・アーカイブの知識（まとめて書く形式）。
// 1行 = 'ブランドの表示名|種類|年代|倍率|共通の説明|商品1;商品2;…'
// 商品は '名前/別名/別名@品番' の形（別名・品番は省略可）。年代・倍率・説明はその行の商品すべてに共通。
// 実在するモデル名・品番・コラボ・コレクションだけを書く（分からない品番は書かない）。
import { colorsForProduct } from '../visual';
import { G_SNEAKERS } from './sneakers';
import { G_BAGS } from './bags';
import { G_OUTDOOR } from './outdoorModels';
import { G_DENIM_WORK } from './denimWork';
import { G_STREET_JP } from './streetJapan';
import { G_DESIGNER } from './designerArchive';
import { G_CASUAL } from './casualLines';
import { G_TEES } from './vintageTees';
import { G_TEES2 } from './vintageTees2';
import { G_ACCESSORY } from './accessoryItems';
import { G_KIMONO } from './kimono';
import { G_SNEAKERS2 } from './sneakers2';
import { G_KITS } from './kitsJerseys';
import { G_CHARACTERS } from './characters';
import { G_MUSIC_JK } from './musicJapanKorea';
import { G_LUX_RTW } from './luxuryRtw';
import { G_VINTAGE_MISC } from './vintageMisc';
import { G_SPORTS_GEAR } from './sportsGear';
import { G_VINTAGE_MORE } from './vintageMore';
import { G_MUSIC_MORE } from './musicMore';
import { G_TRAD_CASUAL } from './tradCasual';
import { G_PLAYERS_MORE } from './playersMore';
import { G_EXTRA_LINES } from './extraLines';

export const PRODUCT_GROUPS: string[] = [...G_SNEAKERS, ...G_BAGS, ...G_OUTDOOR, ...G_DENIM_WORK, ...G_STREET_JP, ...G_DESIGNER, ...G_CASUAL, ...G_TEES, ...G_TEES2, ...G_ACCESSORY, ...G_KIMONO, ...G_SNEAKERS2, ...G_KITS, ...G_CHARACTERS, ...G_MUSIC_JK, ...G_LUX_RTW, ...G_VINTAGE_MISC, ...G_SPORTS_GEAR, ...G_VINTAGE_MORE, ...G_MUSIC_MORE, ...G_TRAD_CASUAL, ...G_PLAYERS_MORE, ...G_EXTRA_LINES];

/**
 * まとめて書いた行を、1商品1行（products/*.ts と同じ形＋8番目にカラーリング）に広げる。
 * 商品は '名前/別名@品番#白,黒' の形で、#のあとにカラーリング（面積の大きい順の色）を書ける。
 * 書いていなければ、有名なカラーリングの表とチームのカラーから補う（visual/）。
 */
export function expandGroups(rows: string[]): string[] {
  const out: string[] = [];
  for (const row of rows) {
    const [brand, category = '', years = '', mult = '1', desc = '', items = ''] = row.split('|');
    for (const raw of items.split(';')) {
      const it = raw.trim();
      if (!it) continue;
      const [main, colorText = ''] = it.split('#');
      const [names, code = ''] = main.split('@');
      const label = names.split('/')[0].trim();
      const colors = colorsForProduct(brand, label, colorText.trim());
      out.push([brand, names.trim(), code.trim() || '-', category, years, mult, desc, colors].join('|'));
    }
  }
  return out;
}

export const PRODUCTS_C = expandGroups(PRODUCT_GROUPS);
