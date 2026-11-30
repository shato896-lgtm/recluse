// 設定（ヘッダー右の歯車から開く）：住んでいる地域・自分のGemini APIキー・AIを使わずに判定する・ホームの並びを元に戻す
import { KeyRound, X } from 'lucide-react';
import { AreaPicker } from './AreaPicker';
import type { Area } from '../types';

export function SettingsSheet({
  open,
  onClose,
  area,
  onArea,
  noAi,
  onNoAi,
  userApiKey,
  onUserApiKey,
  onResetOrder,
}: {
  open: boolean;
  onClose: () => void;
  area: Area | null;
  onArea: (a: Area | null) => void;
  noAi: boolean;
  onNoAi: (v: boolean) => void;
  userApiKey: string;
  onUserApiKey: (v: string) => void;
  onResetOrder: () => void;
}) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="settings-sheet" role="dialog" aria-modal="true" aria-label="設定" onClick={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <h2 className="syne">SETTINGS</h2>
          <button className="icon-btn" onClick={onClose} aria-label="閉じる">
            <X size={22} />
          </button>
        </div>
        <p className="sub-title">住んでいる地域（回収のルール・フリマの会場に使う）</p>
        <AreaPicker area={area} onChange={onArea} />

        <p className="sub-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <KeyRound size={16} />
          自分の Gemini API キー（任意・上限回避用）
        </p>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="password"
            value={userApiKey}
            onChange={(e) => onUserApiKey(e.target.value)}
            placeholder="AIza...（空欄ならサーバー標準を使用）"
            autoComplete="off"
            style={{ flex: 1, minWidth: 0 }}
          />
          {userApiKey && (
            <button type="button" className="btn-secondary" style={{ width: 'auto', padding: '8px 12px' }} onClick={() => onUserApiKey('')}>
              消去
            </button>
          )}
        </div>
        <p className="fine" style={{ marginTop: '4px' }}>
          Google AI Studio で取得したキーを入れると、サーバーの利用上限を気にせずAI判定を使えます（キーはこのブラウザ内にだけ保存されます）。
        </p>

        <label className="check">
          <input type="checkbox" checked={noAi} onChange={(e) => onNoAi(e.target.checked)} />
          AIを使わずにデータベースのみで判定する（写真はこの端末の中だけで読み取る）
        </label>
        <button className="link-btn" onClick={onResetOrder}>
          ホームのカードの並びを元に戻す
        </button>
      </section>
    </div>
  );
}
