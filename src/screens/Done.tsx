import { Camera, ListChecks } from 'lucide-react';
import { PlanButton } from '../components/PlanSheet';
import { DESTINATIONS } from '../data/destinations';
import type { PlanEvent } from '../lib/plan';
import type { HistoryEntry } from '../types';

const VERB: Record<HistoryEntry['destination'], string> = {
  sell: 'を出品する',
  repair: 'を直す',
  remake: 'をリメイクする',
  give: 'を譲る',
  collect: 'を回収に出す',
};

/** やることをカレンダーの予定にする */
export function planEvent(entry: HistoryEntry): Omit<PlanEvent, 'date'> {
  const name = [entry.brand, entry.category].filter(Boolean).join(' ');
  return {
    title: `RECLUSE：${name}${VERB[entry.destination]}`,
    details: `${NEXT[entry.destination]}。
行き先の詳しい内容はRECLUSEの「記録」から見直せます。`,
  };
}

export const NEXT: Record<HistoryEntry['destination'], string> = {
  sell: '出品したら記録の「売れた」から金額を入れましょう',
  repair: '直し終えたら記録で「完了」にしましょう',
  remake: '作り終えたら記録で「完了」にしましょう',
  give: '渡したら記録で「完了」にしましょう',
  collect: '回収先に出したら記録で「完了」にしましょう',
};

export function Done({ entry, total, onHome, onMypage }: { entry: HistoryEntry; total: number; onHome: () => void; onMypage: () => void }) {
  const meta = DESTINATIONS[entry.destination];
  return (
    <div className="screen done">
      <div className="done-orbit" style={{ borderColor: meta.tone }}>
        <span className="done-moon" style={{ background: meta.tone }} />
        <span className="done-icon" style={{ background: meta.soft }}>
          <meta.Icon size={44} strokeWidth={1.6} />
        </span>
      </div>
      <p className="hero-lead">「{meta.label}」に決めました</p>
      <p className="center">
        ごみにしなかった服は <strong>{total}着</strong> になりました。
      </p>
      <p className="muted center">+{entry.weightKg.toFixed(2)}kg（目安）</p>
      <p className="notice soft">
        <ListChecks size={16} />
        {NEXT[entry.destination]}
      </p>
      <div className="center-row">
        <PlanButton event={planEvent(entry)} label="いつやるか予定に入れる" />
      </div>
      <button className="btn-primary" onClick={onHome}>
        <Camera size={20} />
        次の服を撮る
      </button>
      <button className="btn-secondary" onClick={onMypage}>
        記録を見る
      </button>
    </div>
  );
}
