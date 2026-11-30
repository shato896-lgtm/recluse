import { useRef, useState } from 'react';
import { Camera, ImagePlus, ScanSearch, Shirt, Tag, X, type LucideIcon } from 'lucide-react';
import { fileToResizedDataUrl } from '../lib/image';
import type { PhotoSet } from '../types';

type Slot = keyof PhotoSet;

const SLOTS: { id: Slot; label: string; hint: string; required: boolean; Icon: LucideIcon }[] = [
  { id: 'whole', label: '全体', hint: '服を広げて全体が入るように', required: true, Icon: Shirt },
  { id: 'tag', label: 'タグ', hint: 'ブランド・素材・サイズの表示', required: false, Icon: Tag },
  { id: 'damage', label: '傷んだところ', hint: '毛玉・シミ・穴などのアップ', required: false, Icon: ScanSearch },
];

function PhotoSlot({ slot, value, onChange }: { slot: (typeof SLOTS)[number]; value: string | null; onChange: (v: string | null) => void }) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setError(null);
      onChange(await fileToResizedDataUrl(file));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className={`photo-slot ${value ? 'filled' : ''} ${slot.required ? 'primary' : ''}`}>
      <div className="photo-frame">
        {value ? (
          <>
            <img src={value} alt={`${slot.label}の写真`} />
            <button className="photo-remove" onClick={() => onChange(null)} aria-label={`${slot.label}の写真を削除`}>
              <X size={15} />
            </button>
          </>
        ) : (
          <button className="photo-empty" onClick={() => cameraRef.current?.click()} aria-label={`${slot.label}を撮る`}>
            <slot.Icon size={slot.required ? 40 : 30} strokeWidth={1.5} />
            <span>タップで撮影</span>
          </button>
        )}
      </div>
      <div className="photo-info">
        <p className="photo-label">
          {slot.label}
          <span className={`badge ${slot.required ? 'badge-req' : ''}`}>{slot.required ? '必須' : '任意'}</span>
        </p>
        <p className="photo-hint">{slot.hint}</p>
        <div className="photo-actions">
          <button className="btn-small" onClick={() => cameraRef.current?.click()}>
            <Camera size={14} />
            撮る
          </button>
          <button className="btn-small btn-ghost" onClick={() => pickRef.current?.click()}>
            <ImagePlus size={14} />
            選ぶ
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handle} />
      <input ref={pickRef} type="file" accept="image/*" hidden onChange={handle} />
    </div>
  );
}

export function Capture({ photos, onChange, onNext }: { photos: PhotoSet; onChange: (p: PhotoSet) => void; onNext: () => void }) {
  return (
    <div className="screen">
      <p className="lead">まず服の全体を1枚。タグも撮ると、ブランド・素材・サイズまで読み取れます。</p>
      <div className="photo-list">
        {SLOTS.map((s) => (
          <PhotoSlot key={s.id} slot={s} value={photos[s.id]} onChange={(v) => onChange({ ...photos, [s.id]: v })} />
        ))}
      </div>
      <div className="sticky-cta">
        <button className="btn-primary" disabled={!photos.whole} onClick={onNext}>
          {photos.whole ? '次へ' : '全体の写真を追加してください'}
        </button>
      </div>
    </div>
  );
}
