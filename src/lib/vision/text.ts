// 写真から見つけた傷みを、傷みの辞書に入れる言葉にする（「穴（写真から・右下）」）
import { placeWord, type VisionDefect, type VisionDefectId } from './analyze';

export const damageTextOf = (d: VisionDefect, closeUp: boolean) => `${d.label}（写真から${closeUp ? '・アップ' : `・${placeWord(d.box)}`}）`;

/**
 * 自動で「状態」に入れる確からしさ（これより低いものは「かもしれない」と出し、利用者がボタンで入れる）。
 * 本物の写真1,970回のテストで、傷みのない写真を誤って傷みありにする割合が1割を切るように決めた（穴・破れは誤りが多いので高め）。
 */
export const AUTO_ADD: Record<VisionDefectId, number> = { hole: 0.75, tear: 0.75, stain: 0.6, fade: 0.6, yellow: 0.6, pill: 0.6 };
export const isSure = (d: VisionDefect) => d.conf >= AUTO_ADD[d.id];
