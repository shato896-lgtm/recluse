import { useState } from 'react';
import { CalendarPlus, Download, Share2 } from 'lucide-react';
import { downloadIcs, googleCalendarUrl, nextSaturday, parseDateInput, shareText, toDateInput, type PlanEvent } from '../lib/plan';

/** 「予定に入れる」：日付を選んで Googleカレンダー か .ics（iPhone など）へ */
export function PlanButton({ event, label = '予定に入れる', fixedDate }: { event: Omit<PlanEvent, 'date'>; label?: string; fixedDate?: Date }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(toDateInput(fixedDate ?? nextSaturday()));
  const ev: PlanEvent = { ...event, date: parseDateInput(date) };
  return (
    <div className="plan">
      <button className="btn-small btn-ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
        <CalendarPlus size={14} />
        {label}
      </button>
      {open && (
        <div className="plan-sheet">
          <label className="field inline">
            <span>日付</span>
            <input type="date" value={date} min={toDateInput(new Date())} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <div className="link-list">
            <a className="ext-link small primary" href={googleCalendarUrl(ev)} target="_blank" rel="noopener noreferrer">
              <CalendarPlus size={12} />
              Googleカレンダー
            </a>
            <button className="ext-link small" onClick={() => downloadIcs(ev)}>
              <Download size={12} />
              iPhoneなど（.ics）
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 「家族に聞く」：共有シート（写真つき）か、文章のコピー */
export function ShareButton({ text, photo, label = '家族に聞く' }: { text: string; photo?: string | null; label?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  return (
    <span className="share">
      <button
        className="btn-small btn-ghost"
        onClick={async () => {
          const r = await shareText(text, photo);
          setMsg(r === 'copied' ? '文章をコピーしました' : null);
          setManual(r === 'failed');
          if (r === 'copied') setTimeout(() => setMsg(null), 2500);
        }}
      >
        <Share2 size={14} />
        {label}
      </button>
      {msg && <small className="share-msg">{msg}</small>}
      {manual && (
        <span className="share-manual">
          <small>この端末では共有できませんでした。下の文章をコピーして送ってください。</small>
          <textarea readOnly value={text} rows={4} onFocus={(e) => e.currentTarget.select()} />
        </span>
      )}
    </span>
  );
}
