// 服ごとに合う提案の一覧（判定結果・行き先の画面で使う）。提案はアプリのカタログから、服の特徴に合う順に並べる。
import { useMemo, useState } from 'react';
import { ExternalLink, Lightbulb } from 'lucide-react';
import { GuideCard } from './Cards';
import { Section } from './Layout';
import { DEFECTS } from '../data/appraisal/conditions';
import { mapsSearch } from '../data/config';
import { DESTINATIONS, DESTINATION_ORDER } from '../data/destinations';
import { GUIDES } from '../data/guides';
import { proposalCount, type Proposal } from '../data/proposals';
import { SERVICES } from '../data/services';
import type { Appraisal } from '../lib/appraise';
import { pickVaried, rankProposals, type RankedProposal } from '../lib/proposals';
import type { AnalysisResult, Area, DestinationId, Reason } from '../types';

const EFFORT = { 1: '手軽', 2: 'ふつう', 3: '手間・プロ' } as const;
const defectLabel = (id: string) => DEFECTS.find((d) => d.id === id)?.label ?? id;
const google = (q: string) => 'https://www.google.com/search?q=' + encodeURIComponent(q);

function Links({ p }: { p: Proposal }) {
  const [guide, setGuide] = useState<string | null>(null);
  if (!p.links.length) return null;
  const g = guide ? GUIDES.find((x) => x.id === guide) : null;
  return (
    <>
      <div className="link-list">
        {p.links.map((l) => {
          if (l.kind === 'g') {
            const gd = GUIDES.find((x) => x.id === l.value);
            if (!gd) return null;
            return (
              <button key={l.value} className="link-btn strong" onClick={() => setGuide(guide === l.value ? null : l.value)}>
                {guide === l.value ? '記事を閉じる' : `やり方：${gd.title}`}
              </button>
            );
          }
          const s = l.kind === 's' ? SERVICES.find((x) => x.id === l.value) : null;
          const href = l.kind === 's' ? s?.url : l.kind === 'q' ? google(l.value) : l.kind === 'map' ? mapsSearch(l.value) : l.value;
          const text = l.kind === 's' ? s?.name : l.kind === 'q' ? '調べる' : l.kind === 'map' ? '近くを地図で探す' : '公式ページ';
          if (!href) return null;
          return (
            <a key={l.kind + l.value} className="ext-link small" href={href} target="_blank" rel="noopener noreferrer">
              {text}
              <ExternalLink size={13} />
            </a>
          );
        })}
      </div>
      {g && (
        <ul className="guide-list">
          <GuideCard g={g} defaultOpen />
        </ul>
      )}
    </>
  );
}

function Item({ r, onSelect }: { r: RankedProposal; onSelect?: (d: DestinationId) => void }) {
  const d = DESTINATIONS[r.p.dest];
  return (
    <li className="proposal">
      <div className="proposal-top">
        <span className="dest-tag" style={{ background: d.soft }}>
          <d.Icon size={13} />
          {d.label}
        </span>
        <span className="pill">{EFFORT[r.p.effort]}</span>
      </div>
      <b className="proposal-title">{r.p.title}</b>
      <p className="proposal-summary">{r.p.summary}</p>
      {r.why.length > 0 && (
        <p className="proposal-why">
          {r.why.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </p>
      )}
      <Links p={r.p} />
      {onSelect && (
        <button className="link-btn" onClick={() => onSelect(r.p.dest)}>
          「{d.label}」の行き先に切り替える
        </button>
      )}
    </li>
  );
}

/** 判定結果の「この服に合う提案」：まず合う3件だけを出し、見たい人だけほかの提案を開く */
const FIRST = 3;
export function ProposalSection({
  result,
  appraisal,
  reason,
  ranking,
  area,
  only,
  onSelect,
}: {
  result: AnalysisResult;
  appraisal: Appraisal;
  reason: Reason | null;
  ranking: DestinationId[];
  area: Area | null;
  /** 行き先の画面では、その行き先の提案だけを出す */
  only?: DestinationId;
  onSelect?: (d: DestinationId) => void;
}) {
  const all = useMemo(() => rankProposals(result, appraisal, reason, ranking, defectLabel, area), [result, appraisal, reason, ranking, area]);
  const [filter, setFilter] = useState<DestinationId | 'all'>(only ?? 'all');
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(FIRST);
  const list = filter === 'all' ? all : all.filter((r) => r.p.dest === filter);
  // 最初の3件は行き先が重ならないように選び、開いたらその続きに残りを点数の順で
  const first = pickVaried(list, FIRST, only || filter !== 'all' ? FIRST : 1);
  const items = !open ? first : [...first, ...list.filter((r) => !first.includes(r))].slice(0, shown);
  const count = (d: DestinationId) => all.filter((r) => r.p.dest === d).length;
  return (
    <Section title={only ? `「${DESTINATIONS[only].label}」の提案` : 'この服に合う提案'} Icon={Lightbulb}>
      <p className="muted">
        {proposalCount().toLocaleString()}件の提案から、この服に合うものを選びました。
      </p>
      {open && !only && (
        <div className="chip-row scroll">
          <button className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
            すべて {all.length}
          </button>
          {DESTINATION_ORDER.map((d) => (
            <button key={d} className={`chip ${filter === d ? 'active' : ''}`} onClick={() => setFilter(d)} disabled={!count(d)}>
              {DESTINATIONS[d].label} {count(d)}
            </button>
          ))}
        </div>
      )}
      <ul className="proposal-list">
        {items.map((r) => (
          <Item key={r.p.dest + r.p.id} r={r} onSelect={only ? undefined : onSelect} />
        ))}
      </ul>
      {list.length > items.length && (
        <button
          className="link-btn"
          onClick={() => {
            if (!open) setOpen(true);
            setShown((n) => (open ? n + 6 : FIRST + 6));
          }}
        >
          ほかの提案も見る（あと{list.length - items.length}件）
        </button>
      )}
    </Section>
  );
}
