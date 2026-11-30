// 予定に入れる（Googleカレンダー／.ics）と、共有（家族に聞く）。
// どちらも利用者の操作で開く・保存するだけで、アプリから外部へ勝手に送らない。

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/** "YYYY-MM-DD" → Date（ローカル時刻） */
export function parseDateInput(v: string): Date {
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 次の土曜（今日が土曜なら来週） */
export function nextSaturday(from = new Date()): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + (((6 - d.getDay() + 7) % 7) || 7));
  return d;
}

export interface PlanEvent {
  title: string;
  details: string;
  date: Date; // 終日の予定
  location?: string;
}

export function googleCalendarUrl(e: PlanEvent): string {
  const end = new Date(e.date);
  end.setDate(end.getDate() + 1);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    details: e.details,
    dates: `${ymd(e.date)}/${ymd(end)}`,
  });
  if (e.location) p.set('location', e.location);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** iPhone のカレンダーなどに読み込める .ics を保存する */
export function downloadIcs(e: PlanEvent) {
  const end = new Date(e.date);
  end.setDate(end.getDate() + 1);
  const now = new Date();
  const stamp = `${ymd(now)}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RECLUSE//JA',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@recluse`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(e.date)}`,
    `DTEND;VALUE=DATE:${ymd(end)}`,
    `SUMMARY:${icsEscape(e.title)}`,
    `DESCRIPTION:${icsEscape(e.details)}`,
    ...(e.location ? [`LOCATION:${icsEscape(e.location)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT15H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(e.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'recluse.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function dataUrlToFile(dataUrl: string, name: string): Promise<File | null> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    return new File([blob], name, { type: blob.type || 'image/jpeg' });
  } catch {
    return null;
  }
}

/** 端末の共有シートで送る。使えなければ文章をコピーする。結果を返す */
export async function shareText(text: string, photo?: string | null): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share) {
    try {
      const file = photo ? await dataUrlToFile(photo, 'clothes.jpg') : null;
      const withFile: ShareData = file ? { text, files: [file] } : { text };
      await nav.share(file && nav.canShare?.(withFile) ? withFile : { text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
