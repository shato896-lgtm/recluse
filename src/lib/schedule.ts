// 定期開催ルールから次回の開催日を計算する。
export type Schedule =
  | { type: 'monthlyDays'; days: number[] } // 毎月21日 など
  | { type: 'weekly'; weekdays: number[] } // 毎週日曜 (0=日)
  | { type: 'nthWeekday'; nth: number[]; weekday: number; months?: number[] } // 第3土曜、奇数月の第3日曜 など
  | { type: 'dates'; dates: string[] } // 個別の日付 YYYY-MM-DD
  | { type: 'irregular'; note: string }; // 不定期（公式で確認）

const WD = ['日', '月', '火', '水', '木', '金', '土'];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function matches(s: Schedule, d: Date): boolean {
  switch (s.type) {
    case 'monthlyDays':
      return s.days.includes(d.getDate());
    case 'weekly':
      return s.weekdays.includes(d.getDay());
    case 'nthWeekday': {
      if (d.getDay() !== s.weekday) return false;
      if (s.months && !s.months.includes(d.getMonth() + 1)) return false;
      return s.nth.includes(Math.ceil(d.getDate() / 7));
    }
    default:
      return false;
  }
}

/** from 以降（当日含む）の開催日を最大 count 件 */
export function nextDates(s: Schedule, from = new Date(), count = 3): Date[] {
  const today = startOfDay(from);
  if (s.type === 'irregular') return [];
  if (s.type === 'dates') {
    return s.dates
      .map((x) => {
        const [y, m, d] = x.split('-').map(Number);
        return new Date(y, m - 1, d);
      })
      .filter((d) => d >= today)
      .sort((a, b) => +a - +b)
      .slice(0, count);
  }
  const out: Date[] = [];
  const d = new Date(today);
  for (let i = 0; i < 400 && out.length < count; i++) {
    if (matches(s, d)) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export function formatDate(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
}

export function daysUntil(d: Date, from = new Date()): number {
  return Math.round((+startOfDay(d) - +startOfDay(from)) / 86400000);
}

export function relativeLabel(d: Date, from = new Date()): string {
  const n = daysUntil(d, from);
  if (n === 0) return '今日';
  if (n === 1) return '明日';
  return `${n}日後`;
}

export function describeSchedule(s: Schedule): string {
  switch (s.type) {
    case 'monthlyDays':
      return `毎月${s.days.join('・')}日`;
    case 'weekly':
      return `毎週${s.weekdays.map((w) => WD[w]).join('・')}曜日`;
    case 'nthWeekday': {
      const m = s.months ? (s.months.every((x) => x % 2 === 1) && s.months.length === 6 ? '奇数月の' : `${s.months.join('・')}月の`) : '毎月';
      return `${m}第${s.nth.join('・')}${WD[s.weekday]}曜日`;
    }
    case 'dates':
      return '日程を指定して開催';
    case 'irregular':
      return s.note;
  }
}
