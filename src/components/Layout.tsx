import type { ReactNode } from 'react';
import { Logotype } from './Illust';
import { BookOpen, CalendarDays, ChevronLeft, ExternalLink, House, MapPin, ChartPie, type LucideIcon } from 'lucide-react';

export type Tab = 'home' | 'explore' | 'guides' | 'schedule' | 'mypage';

export function Logo() {
  return (
    <span className="brand" aria-label="RECLUSE">
      <Logotype height={20} />
    </span>
  );
}

/** 上の白い帯（下の辺が内側へ丸く入る形）。ext のときは下に続く部品（日付の帯など）とつながる */
export function Header({
  title,
  onBack,
  step,
  left,
  right,
  ext = false,
}: {
  title?: string;
  onBack?: () => void;
  step?: string;
  left?: ReactNode;
  right?: ReactNode;
  ext?: boolean;
}) {
  return (
    <header className={`header ${ext ? 'ext' : ''}`}>
      {left ??
        (onBack ? (
          <button className="icon-btn" onClick={onBack} aria-label="戻る">
            <ChevronLeft size={26} />
          </button>
        ) : (
          <span />
        ))}
      {title ? <h1 className="header-title">{title}</h1> : <Logo />}
      {right ?? <span className="header-step">{step}</span>}
    </header>
  );
}

/** 下のメニュー（イメージボード：白い帯に COLUMN・MAP・HOME・SCHEDULE・LOG） */
const NAV: { id: Tab; label: string; Icon: LucideIcon }[] = [
  { id: 'guides', label: 'COLUMN', Icon: BookOpen },
  { id: 'explore', label: 'MAP', Icon: MapPin },
  { id: 'home', label: 'HOME', Icon: House },
  { id: 'schedule', label: 'SCHEDULE', Icon: CalendarDays },
  { id: 'mypage', label: 'LOG', Icon: ChartPie },
];

export function BottomNav({ tab, onChange, badge }: { tab: Tab | null; onChange: (t: Tab) => void; badge?: number }) {
  return (
    <nav className="bottom-nav">
      {NAV.map(({ id, label, Icon }) => (
        <button key={id} className={tab === id ? 'active' : ''} onClick={() => onChange(id)} aria-current={tab === id ? 'page' : undefined}>
          <span className="nav-icon">
            <Icon size={24} strokeWidth={tab === id ? 2.4 : 1.9} />
            {id === 'mypage' && !!badge && <span className="nav-badge">{badge}</span>}
          </span>
          <span className="nav-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function Section({ title, children, aside, Icon }: { title: string; children: ReactNode; aside?: ReactNode; Icon?: LucideIcon }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>
          {Icon && <Icon size={18} />}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function ExtLink({ href, children, small }: { href: string; children: ReactNode; small?: boolean }) {
  return (
    <a className={`ext-link ${small ? 'small' : ''}`} href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={small ? 13 : 15} />
    </a>
  );
}

export function Chip<T extends string>({ value, current, onClick, children }: { value: T; current: T; onClick: (v: T) => void; children: ReactNode }) {
  return (
    <button className={`chip ${value === current ? 'active' : ''}`} onClick={() => onClick(value)}>
      {children}
    </button>
  );
}

export const yen = (n: number) => `${Math.round(n).toLocaleString()}円`;
