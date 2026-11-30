// SCHEDULE（イメージボード：上の白い帯の中に1週間の日付 → SCHEDULE → 検索と現在地 → その日のフリマ・骨董市の白いカード）
import { useMemo, useState } from 'react';
import { ChevronRight, Clock, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { Illust } from '../components/Illust';
import { mapsSearch } from '../data/config';
import { FLEA_MARKETS, type FleaMarket } from '../data/fleaMarkets';
import { distanceKm, formatKm, type LatLng } from '../lib/geo';
import { nextDates } from '../lib/schedule';
import type { Area } from '../types';
import type { GeoState } from './Explore';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const google = (q: string) => 'https://www.google.com/search?q=' + encodeURIComponent(q);

export function Schedule({ area, me, geo }: { area: Area | null; me: LatLng | null; geo: GeoState }) {
  const days = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + i));
  }, []);
  const [all, setAll] = useState(!area);
  const [day, setDay] = useState(dayKey(days[0]));
  const [q, setQ] = useState('');

  // 7日間の開催（日付ごと）
  const byDay = useMemo(() => {
    const m = new Map<string, FleaMarket[]>();
    const end = +days[6] + 86400000;
    for (const f of FLEA_MARKETS) {
      if (!all && area && f.pref !== area.pref) continue;
      for (const d of nextDates(f.schedule, days[0], 8)) {
        if (+d >= end) break;
        const k = dayKey(d);
        m.set(k, [...(m.get(k) ?? []), f]);
      }
    }
    return m;
  }, [days, all, area]);

  const query = q.trim();
  const list = (byDay.get(day) ?? [])
    .filter((f) => !query || [f.name, f.venue, f.city, f.pref, f.goods].some((t) => t?.includes(query)))
    .map((f) => ({ f, km: me && f.lat != null ? distanceKm(me, { lat: f.lat, lng: f.lng! }) : null }))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));

  return (
    <div className="screen schedule">
      {/* 上の白い帯の続き：1週間の日付 */}
      <div className="header-ext" role="tablist" aria-label="日付">
        {days.map((d) => {
          const k = dayKey(d);
          const n = byDay.get(k)?.length ?? 0;
          return (
            <button key={k} role="tab" aria-selected={day === k} className={`wk ${day === k ? 'active' : ''} ${d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : ''}`} onClick={() => setDay(k)}>
              <small>{WD[d.getDay()]}</small>
              <b className="syne">{d.getDate()}</b>
              <i>{n ? `${n}件` : ''}</i>
            </button>
          );
        })}
      </div>

      <h1 className="syne page-head">SCHEDULE</h1>

      <div className="search-row">
        <label className="search-pill">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="会場・市区町村・催しの名前" aria-label="開催を検索" />
          {q && (
            <button className="icon-btn small" onClick={() => setQ('')} aria-label="検索語を消す">
              <X size={15} />
            </button>
          )}
        </label>
        <button className={`round-btn ${me ? 'on' : ''}`} onClick={geo.locate} disabled={geo.locating} aria-label="現在地から近い順にする">
          <LocateFixed size={18} />
          <small>{geo.locating ? '取得中' : '現在地'}</small>
        </button>
      </div>
      {area && (
        <p className="on-grad fine">
          {all ? '全国' : area.pref}の開催を表示中・
          <button className="link-btn on-grad" onClick={() => setAll(!all)}>
            {all ? `${area.pref}だけにする` : '全国を見る'}
          </button>
        </p>
      )}
      {geo.error && <p className="on-grad fine">{geo.error}</p>}

      {list.length === 0 ? (
        <section className="card w-card empty-day">
          <Illust name="girl" className="empty-girl" blend={false} />
          <p>この日の開催は見つかりませんでした。ほかの日を選ぶか、{area && !all ? '「全国を見る」にしてください。' : '検索の言葉を変えてください。'}</p>
        </section>
      ) : (
        <ul className="sched-list">
          {list.map(({ f, km }) => (
            <li key={f.id} className="card w-card ev-card">
              <div className="ev-top">
                <p className="ev-name">{f.name}</p>
                <a className="map-pill syne" href={mapsSearch(f.address ?? `${f.venue} ${f.city}`)} target="_blank" rel="noopener noreferrer">
                  MAP
                </a>
              </div>
              <div className="ev-body">
                <div>
                  <p className="ev-line">
                    <MapPin size={16} />
                    {f.venue}（{f.city || f.pref}）{km != null && <span className="dist">{formatKm(km)}</span>}
                  </p>
                  <p className="ev-line">
                    <Clock size={16} />
                    {f.hours ?? '時間は公式で確認'}
                    <span className="ev-kind">{f.exhibit === 'individual' ? '個人で出店できる' : f.exhibit === 'dealer' ? '業者が中心' : ''}</span>
                  </p>
                </div>
                <a className="ev-more" href={f.url ?? google(`${f.name} ${f.venue}`)} target="_blank" rel="noopener noreferrer" aria-label="公式・最新の情報">
                  <ChevronRight size={26} />
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="on-grad fine">日程は調べた時点のものです。雨天中止や変更があるので、出かける前に主催者のページで確かめてください。</p>
    </div>
  );
}
