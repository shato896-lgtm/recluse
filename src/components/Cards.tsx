import { useEffect, useRef, useState } from 'react';
import {
  BookOpen, CalendarDays, ChevronDown, ChevronUp, ExternalLink, JapaneseYen, Sparkles, CircleCheck, CircleHelp, CircleX, Clock, Gift, Landmark, Mailbox, MapPin, Navigation, Search, Store, Info, Wrench, Scissors,
  type LucideIcon,
} from 'lucide-react';
import { ExtLink } from './Layout';
import { PlanButton } from './PlanSheet';
import { mapsSearch } from '../data/config';
import type { CollectionSite } from '../data/collectionSites';
import { searchUrl, venueSearchQuery, type FleaVenue } from '../data/fleaVenues';
import { KIND_LABEL, type Guide, type GuideKind } from '../data/guides';
import { serviceById, type Service } from '../data/services';
import type { JudgeState } from '../lib/decision';
import { formatKm, nearestPoint, type LatLng } from '../lib/geo';
import { formatDate, nextDates, relativeLabel } from '../lib/schedule';

const KIND = {
  city: { label: '自治体', Icon: Landmark },
  store: { label: '店頭回収', Icon: Store },
  mail: { label: '宅配', Icon: Mailbox },
} as const;

const JUDGE = {
  ok: { label: '出せます', Icon: CircleCheck },
  ng: { label: '出せません', Icon: CircleX },
  check: { label: '要確認', Icon: CircleHelp },
} as const;

export function SourceNote({ source, checkedAt }: { source: 'official' | 'secondary'; checkedAt: string }) {
  return (
    <p className="fine source-note">
      <Info size={12} />
      {source === 'official' ? '公式ページの記載' : '報道・まとめ記事の情報（公式で要確認）'}・{checkedAt.replace(/-/g, '/')} 調べ
    </p>
  );
}

function useScrollIntoView(selected: boolean) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selected]);
  return ref;
}

export function SiteCard({
  site,
  judge,
  problems,
  me,
  selected,
  defaultOpen = false,
}: {
  site: CollectionSite;
  judge?: JudgeState;
  problems?: string[];
  me?: LatLng | null;
  selected?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useScrollIntoView(!!selected);
  useEffect(() => {
    if (selected) setOpen(true);
  }, [selected]);
  const K = KIND[site.kind];
  const next = site.schedule ? nextDates(site.schedule, new Date(), 1)[0] : undefined;
  const near = nearestPoint(site.points, me ?? null);
  const J = judge ? JUDGE[judge] : null;
  return (
    <li ref={ref} className={`place-card ${judge ? `j-${judge}` : ''} ${selected ? 'selected' : ''}`}>
      <button className="place-summary" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`kind-icon k-${site.kind}`}>
          <K.Icon size={18} />
        </span>
        <span className="place-main">
          <span className="place-name">{site.name}</span>
          <span className="place-meta">
            {site.kind === 'city' ? site.city : site.org}
            {near && <b className="dist">{formatKm(near.km)}</b>}
            {next && <b className="next">次回 {formatDate(next)}</b>}
            {site.campaign && <b className="warn">期間限定</b>}
          </span>
        </span>
        {J ? (
          <span className={`judge ${judge}`}>
            <J.Icon size={14} />
            {J.label}
          </span>
        ) : open ? (
          <ChevronUp size={18} className="chev" />
        ) : (
          <ChevronDown size={18} className="chev" />
        )}
      </button>
      {problems && problems.length > 0 && (
        <div className="problems">
          {problems.map((p) => (
            <p key={p} className={`problem ${judge === 'check' ? 'warn' : ''}`}>
              {p}
            </p>
          ))}
        </div>
      )}
      {open && (
        <div className="place-body">
          <p className="place-line">
            <MapPin size={14} />
            {near ? `${near.point.label}（${formatKm(near.km)}）／ ${site.place}` : site.place}
          </p>
          <p className="place-line">
            <Clock size={14} />
            {site.when}
          </p>
          {next && (
            <p className="place-line next">
              <CalendarDays size={14} />
              次回 {formatDate(next)}（{relativeLabel(next)}）
            </p>
          )}
          <dl className="kv kv-stack">
            <dt>出せるもの</dt>
            <dd>{site.accepts}</dd>
            <dt>出せないもの</dt>
            <dd>{site.rejects}</dd>
            {site.perk && (
              <>
                <dt>特典</dt>
                <dd>
                  <Gift size={13} /> {site.perk}
                </dd>
              </>
            )}
          </dl>
          <div className="link-list">
            <ExtLink href={site.url} small>
              公式ページ
            </ExtLink>
            <a className="ext-link small" href={searchUrl(`${site.org} ${site.kind === 'city' ? '古着 回収 出し方' : '古着 回収 店舗'}`)} target="_blank" rel="noopener noreferrer">
              <Search size={12} />
              最新情報を調べる
            </a>
            {near && (
              <a className="ext-link small" href={mapsSearch(`${near.point.lat},${near.point.lng}`)} target="_blank" rel="noopener noreferrer">
                <Navigation size={12} />
                経路
              </a>
            )}
            {site.mapQuery && (
              <a className="ext-link small" href={mapsSearch(site.mapQuery)} target="_blank" rel="noopener noreferrer">
                <Navigation size={12} />
                近くの店舗
              </a>
            )}
            {site.extraUrls?.map((u) => (
              <ExtLink key={u.url} href={u.url} small>
                {u.label}
              </ExtLink>
            ))}
          </div>
          {next && (
            <PlanButton
              label="次回の回収日を予定に入れる"
              fixedDate={next}
              event={{
                title: `古着回収：${site.name}`,
                details: `出せるもの：${site.accepts}\n出せないもの：${site.rejects}\n公式：${site.url}\n※日程は公式ページで確認してください（RECLUSE）`,
                location: near ? near.point.label : site.place,
              }}
            />
          )}
          <SourceNote source={site.source} checkedAt={site.checkedAt} />
        </div>
      )}
    </li>
  );
}

export function VenueCard({ v, km, selected, defaultOpen = false }: { v: FleaVenue; km?: number | null; selected?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useScrollIntoView(!!selected);
  useEffect(() => {
    if (selected) setOpen(true);
  }, [selected]);
  const isAntique = !v.kinds.includes('flea');
  return (
    <li ref={ref} className={`place-card ${selected ? 'selected' : ''}`}>
      <button className="place-summary" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`kind-icon ${isAntique ? 'k-antique' : 'k-flea'}`}>
          <Store size={18} />
        </span>
        <span className="place-main">
          <span className="place-name">{v.name}</span>
          <span className="place-meta">
            {v.city}
            {km != null && <b className="dist">{formatKm(km)}</b>}
            {v.recurring && <b className="ok">くり返し開催</b>}
            <b className="muted-b">{v.kinds.map((k) => (k === 'flea' ? 'フリマ' : '骨董市・蚤の市')).join('・')}</b>
          </span>
        </span>
        {open ? <ChevronUp size={18} className="chev" /> : <ChevronDown size={18} className="chev" />}
      </button>
      {open && (
        <div className="place-body">
          {v.address && (
            <p className="place-line">
              <MapPin size={14} />
              {v.address}
            </p>
          )}
          <p className="sub-title">ここで開かれたイベント</p>
          <ul className="event-list">
            {v.events.slice(0, 4).map((e) => (
              <li key={e.name}>
                <strong>{e.name}</strong>
                <span>
                  開催例：{e.example}
                  {e.hours && `・${e.hours}`}
                  {e.scale && `・${e.scale}`}
                </span>
              </li>
            ))}
            {v.events.length > 4 && <li className="fine">ほか{v.events.length - 4}件</li>}
          </ul>
          <p className="check-note">
            <Search size={14} />
            日程や出店の受付は回ごとに変わります。行く前・出す前に最新の情報を調べてください。
          </p>
          <div className="link-list">
            <a className="ext-link small primary" href={searchUrl(venueSearchQuery(v))} target="_blank" rel="noopener noreferrer">
              <Search size={13} />
              最新の開催を調べる
            </a>
            {v.events[0]?.url && (
              <ExtLink href={v.events[0].url} small>
                主催・公式
              </ExtLink>
            )}
            {v.events[0]?.sourceUrl && (
              <ExtLink href={v.events[0].sourceUrl} small>
                情報サイト
              </ExtLink>
            )}
            <a
              className="ext-link small"
              href={mapsSearch(v.lat != null ? `${v.lat},${v.lng}` : v.address ?? `${v.name} ${v.city}`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={12} />
              経路
            </a>
          </div>
          <p className="fine">{v.checkedAt.replace(/-/g, '/')} 時点で確認できた開催例です</p>
        </div>
      )}
    </li>
  );
}

/** 自分で調べるためのコツ */
export function ResearchTips({ kind }: { kind: 'flea' | 'collect' }) {
  const tips =
    kind === 'flea'
      ? [
          '会場名＋「フリーマーケット」で検索し、主催者の公式サイトやSNSで次の開催日を確認',
          '出店したいときは、主催者に出店料・申込方法・車での搬入可否を問い合わせる',
          '雨天中止のことが多いので、前日・当日の告知もチェック',
        ]
      : [
          '自治体の回収は「市区町村名＋古着 回収」で検索し、出し方のページを確認',
          'お店の回収は、店舗によって対象やキャンペーン期間が違うので公式ページを確認',
          '持ち込む前に、洗濯して乾かし、ポケットの中を空にする',
        ];
  return (
    <div className="tips-box">
      <p className="sub-title">
        <Search size={16} />
        自分で確かめるコツ
      </p>
      <ol>
        {tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </div>
  );
}

const KIND_ICON: Record<GuideKind, LucideIcon> = {
  repair: Wrench,
  remake: Scissors,
  sell: JapaneseYen,
  give: Gift,
  care: Sparkles,
  learn: BookOpen,
};

const SERVICE_TITLE: Record<GuideKind, string> = {
  repair: 'プロに頼む',
  remake: '頼む・作品を売る',
  sell: '使えるサービス',
  give: '譲り先・寄付先',
  care: 'プロに頼む',
  learn: 'もっと知る',
};

/** 外部サービスの一覧（プロに頼む・売る・寄付する など） */
export function ServiceList({ ids, title = '外部のサービスを使う' }: { ids: string[]; title?: string }) {
  const list = ids.map(serviceById).filter((x): x is Service => !!x);
  if (!list.length) return null;
  return (
    <div className="service-box">
      <p className="sub-title">{title}</p>
      <ul className="service-list">
        {list.map((sv) => (
          <li key={sv.id}>
            <div>
              <strong>{sv.name}</strong>
              <span>{sv.desc}</span>
              {sv.price && <span className="service-price">{sv.price}</span>}
            </div>
            <a className="ext-link small" href={sv.url} target="_blank" rel="noopener noreferrer">
              {sv.linkLabel}
              <ExternalLink size={12} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GuideCard({ g, defaultOpen = false }: { g: Guide; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const KindIcon = KIND_ICON[g.kind];
  const howTo = g.kind === 'repair' || g.kind === 'remake' || g.kind === 'care';
  return (
    <li className={`guide-card g-${g.kind}`}>
      <button className="guide-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="guide-icon">
          <KindIcon size={18} />
        </span>
        <span className="guide-main">
          <span className="guide-kind">{KIND_LABEL[g.kind]}</span>
          <span className="place-name">{g.title}</span>
          <span className="guide-summary">{g.summary}</span>
          {(g.difficulty || g.minutes || g.noSew) && (
            <span className="meta-row">
              {g.difficulty && <span className="pill">難しさ {g.difficulty}</span>}
              {g.minutes && <span className="pill">約{g.minutes}分</span>}
              {g.noSew && <span className="pill green">縫わない</span>}
            </span>
          )}
        </span>
        {open ? <ChevronUp size={18} className="chev" /> : <ChevronDown size={18} className="chev" />}
      </button>
      {open && (
        <div className="guide-body">
          {g.tools.length > 0 && (
            <div className="tool-box">
              <p className="sub-title">{howTo ? '道具' : '用意するもの'}</p>
              <ul className="tool-list">
                {g.tools.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="sub-title">{howTo ? '手順' : 'ポイント'}</p>
          <ol className={howTo ? 'steps numbered' : 'steps points'}>
            {g.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {g.tips && (
            <div className="tip-box">
              <p className="sub-title">コツ・注意</p>
              <ul className="tips">
                {g.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {g.services && <ServiceList ids={g.services} title={SERVICE_TITLE[g.kind]} />}
          {g.refs.length > 0 && (
            <div className="refs">
              <p className="sub-title">参考</p>
              <div className="link-list">
                {g.refs.map((r) => (
                  <ExtLink key={r.url} href={r.url} small>
                    {r.label}
                  </ExtLink>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
