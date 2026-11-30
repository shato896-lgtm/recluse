import { Bandage, Gift, Heart, JapaneseYen, RefreshCw, Recycle, Ruler, Scissors, Spool, type LucideIcon } from 'lucide-react';
import type { DestinationId, Reason } from '../types';

export interface DestinationMeta {
  id: DestinationId;
  label: string;
  orbit: string; // 惑星モチーフの呼び名
  /** 文字・線に使う色（白の上で読める濃さ） */
  color: string;
  /** 面の色（カード・パネル。文字は黒で載せる） */
  soft: string;
  /** グラフ・点に使う鮮やかな色 */
  tone: string;
  Icon: LucideIcon;
}

export const DESTINATIONS: Record<DestinationId, DestinationMeta> = {
  // 送ってもらった画像から取り出した配色（2026-11-21）：クリーム・ペリウィンクル・ホットピンク・オーキッド・青の面に、濃い藍の文字
  sell: { id: 'sell', label: '売る', orbit: '次の持ち主へ', color: '#a3412a', soft: '#ffdcb3', tone: '#feb8a7', Icon: JapaneseYen },
  repair: { id: 'repair', label: '直す', orbit: '自分の軌道に戻す', color: '#3d36b5', soft: '#c9d1fb', tone: '#605fd8', Icon: Spool },
  remake: { id: 'remake', label: 'リメイク', orbit: '新しい形へ', color: '#bf0979', soft: '#ffc2d1', tone: '#fe7394', Icon: Scissors },
  give: { id: 'give', label: '譲る', orbit: '近くの誰かへ', color: '#641482', soft: '#ead2f0', tone: '#a969b9', Icon: Gift },
  collect: { id: 'collect', label: '回収', orbit: '素材に還す', color: '#1b0cc3', soft: '#bcd0ff', tone: '#1853f6', Icon: Recycle },
};

export const DESTINATION_ORDER: DestinationId[] = ['sell', 'repair', 'remake', 'give', 'collect'];

export const REASONS: { id: Reason; label: string; Icon: LucideIcon }[] = [
  { id: 'size', label: 'サイズが合わない', Icon: Ruler },
  { id: 'damaged', label: '傷んだ', Icon: Bandage },
  { id: 'taste', label: '好みが変わった', Icon: RefreshCw },
  { id: 'attached', label: '思い入れがある', Icon: Heart },
];

export const reasonLabel = (r: Reason) => REASONS.find((x) => x.id === r)?.label ?? r;
