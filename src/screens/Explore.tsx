import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, LocateFixed, Navigation } from 'lucide-react';
import { Illust } from '../components/Illust';
import { AreaPicker } from '../components/AreaPicker';
import { ResearchTips, SiteCard, VenueCard } from '../components/Cards';
import { Chip, ExtLink } from '../components/Layout';
import { MapView } from '../components/LazyMap';
import type { MapDot, MapPin } from '../components/MapView';
import { COLLECTION_SITES, type CollectionKind } from '../data/collectionSites';
import { mapsSearch } from '../data/config';
import { FLEA_INFO_LINKS } from '../data/fleaMarkets';
import { findVenues, type VenueKind } from '../data/fleaVenues';
import type { JudgeState } from '../lib/decision';
import { formatKm, loadStores, nearestPoint, nearestStores, type LatLng, type Store } from '../lib/geo';
import type { Area } from '../types';

export type ExploreTab = 'hub' | 'collect' | 'flea';

export interface GeoState {
  me: LatLng | null;
  locating: boolean;
  error: string | null;
  locate: () => void;
}

const KIND_ORDER = { city: 0, store: 1, mail: 2 } as const;
export const JUDGE_COLOR: Record<JudgeState, string> = { ok: '#2cbf8c', check: '#f2b632', ng: '#9ca3af' };

/** 全国の回収店舗（静的データ）を読み込む */
export function useStores(): Store[] {
  const [stores, setStores] = useState<Store[]>([]);
  useEffect(() => {
    let alive = true;
    loadStores().then((s) => alive && setStores(s));
    return () => {
      alive = false;
    };
  }, []);
  return stores;
}

export const siteOf = (id: string) => COLLECTION_SITES.find((s) => s.id === id);

export function LocateBar({ geo, area, onArea }: { geo: GeoState; area: Area | null; onArea: (a: Area | null) => void }) {
  return (
    <>
      <div className="explore-bar">
        <button className={`loc-btn ${geo.me ? 'on' : ''}`} onClick={geo.locate} disabled={geo.locating}>
          <LocateFixed size={17} />
          {geo.locating ? '取得中…' : '現在地'}
        </button>
        <AreaPicker area={area} onChange={onArea} compact />
      </div>
      {geo.error && <p className="error">{geo.error}</p>}
    </>
  );
}

/** 現在地から近い回収店舗の一覧 */
export function NearbyList({
  stores,
  me,
  selectedId,
  stateOf,
}: {
  stores: Store[];
  me: LatLng | null;
  selectedId?: string | null;
  stateOf?: (siteId: string) => JudgeState;
}) {
  const list = useMemo(() => (me ? nearestStores(stores, me, 30, 5) : []), [stores, me]);
  if (!me) return null;
  const order = { ok: 0, check: 1, ng: 2 } as const;
  const rows = list
    .map((s) => ({ s, st: stateOf?.(s.siteId) }))
    .sort((a, b) => (a.st && b.st ? order[a.st] - order[b.st] : 0) || a.s.km - b.s.km)
    .slice(0, 8);
  return (
    <div className="nearby">
      <p className="sub-title">近くの回収店舗（5km以内）</p>
      {rows.length === 0 ? (
        <p className="muted">近くに登録された店舗はありません。全国チェーンの「近くの店舗」リンクからも探せます。</p>
      ) : (
        <ul className="nearby-list">
          {rows.map(({ s, st }) => (
            <li key={s.key} className={selectedId === s.key ? 'selected' : ''}>
              <span className="nearby-dot" style={{ background: st ? JUDGE_COLOR[st] : JUDGE_COLOR.ok }} />
              <span className="nearby-main">
                <strong>{s.name}</strong>
                <small>
                  {siteOf(s.siteId)?.name}
                  {st && `・${st === 'ok' ? '出せます' : st === 'ng' ? '出せません' : '要確認'}`}
                </small>
              </span>
              <b className="dist">{formatKm(s.km)}</b>
              <a className="icon-btn small" href={mapsSearch(`${s.lat},${s.lng}`)} target="_blank" rel="noopener noreferrer" aria-label={`${s.name}への経路`}>
                <Navigation size={15} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Explore({
  area,
  onArea,
  tab,
  onTab,
  geo,
  onSchedule,
}: {
  area: Area | null;
  onArea: (a: Area | null) => void;
  tab: ExploreTab;
  onTab: (t: ExploreTab) => void;
  geo: GeoState;
  onSchedule: () => void;
}) {
  const [kind, setKind] = useState<'all' | CollectionKind>('all');
  const [scope, setScope] = useState<'area' | 'all'>('area');
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [venueKind, setVenueKind] = useState<VenueKind | 'all'>('all');
  const stores = useStores();
  const me = geo.me;

  const sites = useMemo(() => {
    return COLLECTION_SITES.filter((s) => {
      if (kind !== 'all' && s.kind !== kind) return false;
      if (s.kind === 'city' && area) return s.pref === area.pref && (!area.city || s.city === area.city);
      return true;
    })
      .map((s) => ({ s, km: nearestPoint(s.points, me)?.km ?? Infinity }))
      .sort((a, b) => (a.km !== b.km ? a.km - b.km : KIND_ORDER[a.s.kind] - KIND_ORDER[b.s.kind]))
      .map((x) => x.s);
  }, [kind, area, me]);

  const venues = useMemo(
    () => findVenues({ pref: scope === 'area' && area ? area.pref : null, kind: venueKind, me }),
    [scope, area, venueKind, me],
  );
  const shownVenues = showAll ? venues : venues.slice(0, 30);

  const pins: MapPin[] = useMemo(() => {
    if (tab === 'flea')
      return venues
        .filter(({ v }) => v.lat != null)
        .map(({ v }) => ({ id: `flea:${v.id}`, lat: v.lat!, lng: v.lng!, kind: v.kinds.includes('flea') ? 'flea' : 'antique', title: v.name }));
    const out: MapPin[] = [];
    for (const s of sites) s.points?.forEach((p, i) => out.push({ id: `site:${s.id}:${i}`, lat: p.lat, lng: p.lng, kind: 'city', title: `${s.name}（${p.label}）` }));
    return out;
  }, [tab, sites, venues]);

  const dots: MapDot[] = useMemo(() => {
    if (tab !== 'collect' || kind === 'city' || kind === 'mail') return [];
    return stores.map((s) => ({ id: s.key, lat: s.lat, lng: s.lng, color: JUDGE_COLOR.ok, title: `${s.name}（${siteOf(s.siteId)?.org ?? ''}）` }));
  }, [tab, kind, stores]);

  const selectedSite = selected?.startsWith('site:') ? selected.split(':')[1] : null;
  const selectedFlea = selected?.startsWith('flea:') ? selected.split(':')[1] : null;
  const selectedStore = stores.find((s) => s.key === selected);

  const head = (
    <div className="pill-tabs on-grad-tabs" role="tablist">
      {([['hub', 'MAP'], ['flea', 'MARKET'], ['collect', 'BOX']] as const).map(([k, label]) => (
        <button key={k} role="tab" aria-selected={tab === k} className={`syne ${tab === k ? 'active' : ''}`} onClick={() => { onTab(k); setSelected(null); }}>
          {label}
        </button>
      ))}
    </div>
  );

  if (tab === 'hub')
    return (
      <div className="screen map-hub">
        <section className="card w-card howto-card">
          <h2 className="syne">HOW TO USE</h2>
          <div className="howto-body">
            <Illust name="globeLines" className="howto-art" blend={false} />
            <div className="howto-text">
              <p>着なくなった服を、フリマで売る場所と、回収ボックスに出す場所を探せます。</p>
              <p className="fine">「現在地」を使うと近い順に。地域を選ぶと、その都道府県の会場と市区町村の回収のルールが出ます。</p>
            </div>
          </div>
          <LocateBar geo={geo} area={area} onArea={onArea} />
        </section>
        {/* 見出し（と矢印）を上の段、絵と説明を下の段に。重ねない */}
        <button className="card w-card hub-card hub-market" onClick={() => onTab('flea')}>
          <span className="hub-head">
            <span className="syne hub-title">MARKET</span>
            <ChevronRight size={26} className="hub-chev" />
          </span>
          <span className="hub-body">
            <Illust name="market" className="hub-art" blend={false} />
            <span className="hub-text">
              <b>フリマ・骨董市の会場</b>
              <small>
                {area ? area.pref : '全国'}に {venues.length}か所。開催日は SCHEDULE で探せます
              </small>
            </span>
          </span>
        </button>
        <button className="card w-card hub-card hub-box" onClick={() => onTab('collect')}>
          <span className="hub-head">
            <span className="syne hub-title">BOX</span>
            <ChevronRight size={26} className="hub-chev" />
          </span>
          <span className="hub-body">
            <span className="hub-text">
              <b>回収ボックス・お店</b>
              <small>
                {area?.city ?? '自治体'}の回収 <span className="nowrap">{sites.length}件</span>
              </small>
              {stores.length ? <small className="nowrap">回収できる店舗 {stores.length.toLocaleString()}</small> : null}
            </span>
            <Illust name="capHands" className="hub-art" blend={false} />
          </span>
        </button>
        <button className="card w-card sched-link" onClick={onSchedule}>
          <CalendarDays size={22} />
          <span>
            <b>開催日から探す</b>
            <small>今週のフリマ・骨董市</small>
          </span>
          <ChevronRight size={20} />
        </button>
      </div>
    );

  return (
    <div className="screen">
      {head}
      <div className="sheet">
      <LocateBar geo={geo} area={area} onArea={onArea} />

      <div className="map-wrap">
        <MapView
          pins={pins}
          dots={dots}
          me={me}
          selectedId={selected}
          onSelect={(id) => {
            setSelected(id);
            if (id.startsWith('flea:')) setShowAll(true);
          }}
          fitKey={`${tab}|${me?.lat ?? ''}|${area?.pref ?? ''}${area?.city ?? ''}|${scope}|${kind}|${venueKind}|${stores.length > 0}`}
          height={300}
        />
        <div className="map-legend">
          {tab === 'collect' ? (
            <>
              <span><i className="pin pin-city" />自治体の拠点</span>
              {dots.length > 0 && <span><i className="pin pin-store" />回収店舗 {dots.length.toLocaleString()}</span>}
            </>
          ) : (
            <>
              <span><i className="pin pin-flea" />フリマの会場</span>
              <span><i className="pin pin-antique" />骨董市・蚤の市の会場</span>
            </>
          )}
          {me && <span><i className="pin-me" />現在地</span>}
        </div>
      </div>

      {selectedStore && (
        <div className="picked">
          <span className="nearby-dot" />
          <span className="nearby-main">
            <strong>{selectedStore.name}</strong>
            <small>{siteOf(selectedStore.siteId)?.name}・{siteOf(selectedStore.siteId)?.accepts}</small>
          </span>
          <a className="icon-btn small" href={mapsSearch(`${selectedStore.lat},${selectedStore.lng}`)} target="_blank" rel="noopener noreferrer" aria-label="経路">
            <Navigation size={15} />
          </a>
        </div>
      )}

      {tab === 'collect' ? (
        <>
          <NearbyList stores={stores} me={me} selectedId={selected} />
          {!me && <p className="hint">「現在地」を押すと、近い順に並び、近くの回収店舗がわかります。</p>}
          <div className="chip-row">
            <Chip value="all" current={kind} onClick={setKind}>すべて</Chip>
            <Chip value="city" current={kind} onClick={setKind}>自治体</Chip>
            <Chip value="store" current={kind} onClick={setKind}>お店</Chip>
            <Chip value="mail" current={kind} onClick={setKind}>宅配</Chip>
          </div>
          <ul className="place-list">
            {sites.map((s) => (
              <SiteCard key={s.id} site={s} me={me} selected={selectedSite === s.id} />
            ))}
          </ul>
          <ResearchTips kind="collect" />
          <p className="fine">店舗の位置は OpenStreetMap のデータです。回収を行っていない店舗もあるため、各社の公式ページで確認してください。</p>
        </>
      ) : (
        <>
          <p className="hint">フリマや骨董市が開かれてきた場所です。日程は回ごとに変わるので、気になる会場は「最新の開催を調べる」で確かめてください。</p>
          <div className="chip-row">
            <Chip value="area" current={scope} onClick={setScope}>{area ? area.pref : '地域'}</Chip>
            <Chip value="all" current={scope} onClick={setScope}>全国</Chip>
            <span className="chip-sep" />
            <Chip value="all" current={venueKind} onClick={setVenueKind}>すべて</Chip>
            <Chip value="flea" current={venueKind} onClick={setVenueKind}>フリマ</Chip>
            <Chip value="antique" current={venueKind} onClick={setVenueKind}>骨董市・蚤の市</Chip>
          </div>
          <p className="fine">
            {venues.length}か所・{me ? '近い順' : 'くり返し開かれている会場から'}
          </p>
          {venues.length === 0 && <p className="muted">この地域の会場は見つかりませんでした。「全国」に切り替えてください。</p>}
          <ul className="place-list">
            {shownVenues.map(({ v, km }) => (
              <VenueCard key={v.id} v={v} km={km} selected={selectedFlea === v.id} />
            ))}
          </ul>
          {!showAll && venues.length > shownVenues.length && (
            <button className="btn-secondary" onClick={() => setShowAll(true)}>
              さらに{venues.length - shownVenues.length}か所を見る
            </button>
          )}
          <ResearchTips kind="flea" />
          <div className="link-list">
            {FLEA_INFO_LINKS.map((l) => (
              <ExtLink key={l.url} href={l.url} small>
                {l.label}
              </ExtLink>
            ))}
          </div>
        </>
      )}
      </div>
    </div>
  );
}
