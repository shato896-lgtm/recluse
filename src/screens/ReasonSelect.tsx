import { Illust } from '../components/Illust';
import { REASONS } from '../data/destinations';
import type { PhotoSet, Reason } from '../types';

export function ReasonSelect({ photos, onSelect, noAi, onNoAi }: { photos: PhotoSet; onSelect: (r: Reason) => void; noAi: boolean; onNoAi: (v: boolean) => void }) {
  return (
    <div className="screen">
      {photos.whole && <img className="reason-photo" src={photos.whole} alt="撮影した服" />}
      <div className="question-row">
        <h2 className="question">なぜ着なくなった？</h2>
        <Illust name="thinking" className="question-art" blend={false} />
      </div>
      <div className="reason-grid">
        {REASONS.map(({ id, label, Icon }) => (
          <button key={id} className="reason-btn" onClick={() => onSelect(id)}>
            <span className="reason-icon">
              <Icon size={26} strokeWidth={1.8} />
            </span>
            {label}
          </button>
        ))}
      </div>
      <p className="muted center">1つ選ぶと判定が始まります</p>
      <label className="noai-toggle">
        <input type="checkbox" checked={noAi} onChange={(e) => onNoAi(e.target.checked)} />
        <span>
          <b>AIを使わずに判定する</b>
          <br />
          写真の色・形・穴やシミなどは、この端末の中で読み取ります（画像はどこにも送りません）。種類やブランドは自分で確かめて選びます。
        </span>
      </label>
    </div>
  );
}
