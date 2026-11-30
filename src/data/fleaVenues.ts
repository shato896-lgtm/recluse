// フリマ・骨董市が「開かれてきた場所（会場）」のデータ。
// 開催日は変わるため断定せず、確認できた開催例と「自分で最新情報を調べる」導線を出す。
import { FLEA_MARKETS, type FleaMarket } from './fleaMarkets';
import { describeSchedule } from '../lib/schedule';
import { distanceKm, type LatLng } from '../lib/geo';

export type VenueKind = 'flea' | 'antique';

export interface VenueEvent {
  name: string;
  example: string; // 開催例（「毎月21日」や「2026年11月15日 ほか」）
  hours?: string;
  scale?: string;
  url?: string; // 主催・公式
  sourceUrl?: string; // 情報サイト
}

export interface FleaVenue {
  id: string;
  name: string;
  pref: string;
  city: string;
  address?: string;
  lat?: number;
  lng?: number;
  kinds: VenueKind[];
  recurring: boolean; // 定期開催の実績がある
  events: VenueEvent[];
  checkedAt: string;
}

const kindOf = (m: FleaMarket): VenueKind => (m.exhibit === 'dealer' ? 'antique' : 'flea');

function exampleOf(m: FleaMarket): string {
  const s = m.schedule;
  if (s.type === 'dates') {
    const ds = [...s.dates].sort();
    if (!ds.length) return '開催例あり';
    const [y, mo, d] = ds[0].split('-').map(Number);
    return `${y}年${mo}月${d}日${ds.length > 1 ? ` ほか${ds.length - 1}回` : ''}`;
  }
  return describeSchedule(s);
}

const cleanVenue = (v: string) => v.replace(/^[^ 　]*?[市区町村郡][ 　]+/, '').replace(/[ 　]+/g, ' ').trim() || v;

const cleanCity = (c: string) => c.replace(/〒?\s*\d{3}-?\d{4}\s*/, '').trim();
const normName = (x: string) => x.replace(/[\s　・（）()「」]/g, '').replace(/[0-9０-９]+F$/, '');

function build(): FleaVenue[] {
  const byName = new Map<string, FleaVenue>();
  const byCoord = new Map<string, FleaVenue>();
  const all: FleaVenue[] = [];
  for (const m of FLEA_MARKETS) {
    const name = cleanVenue(m.venue);
    const city = cleanCity(m.city);
    const nameKey = `${m.pref}|${city}|${normName(name)}`;
    const coordKey = m.lat != null ? `${m.lat.toFixed(3)},${m.lng!.toFixed(3)}` : '';
    let v = byName.get(nameKey) ?? (coordKey ? byCoord.get(coordKey) : undefined);
    if (!v) {
      v = {
        id: `v${all.length}`,
        name,
        pref: m.pref,
        city,
        address: m.address,
        lat: m.lat,
        lng: m.lng,
        kinds: [],
        recurring: false,
        events: [],
        checkedAt: m.checkedAt,
      };
      all.push(v);
    }
    byName.set(nameKey, v);
    if (coordKey) byCoord.set(coordKey, v);
    const k = kindOf(m);
    if (!v.kinds.includes(k)) v.kinds.push(k);
    if ((m.schedule.type === 'dates' && m.schedule.dates.length >= 3) || m.schedule.type !== 'dates') v.recurring = true;
    if (!v.events.some((e) => e.name === m.name)) {
      v.events.push({ name: m.name, example: exampleOf(m), hours: m.hours, scale: m.scale, url: m.url, sourceUrl: m.sourceUrl });
    }
  }
  return all;
}

export const FLEA_VENUES: FleaVenue[] = build();

/** 会場を探す。現在地があれば近い順、なければ開催の多い順 */
export function findVenues(opts: { pref?: string | null; kind?: VenueKind | 'all'; me?: LatLng | null; limit?: number }) {
  const { pref, kind = 'all', me, limit = 1000 } = opts;
  return FLEA_VENUES.filter((v) => (!pref || v.pref === pref) && (kind === 'all' || v.kinds.includes(kind)))
    .map((v) => ({ v, km: me && v.lat != null ? distanceKm(me, { lat: v.lat, lng: v.lng! }) : null }))
    .sort((a, b) =>
      a.km != null && b.km != null ? a.km - b.km : Number(b.v.recurring) - Number(a.v.recurring) || b.v.events.length - a.v.events.length,
    )
    .slice(0, limit);
}

/** 自分で最新情報を調べるための検索リンク */
export const searchUrl = (q: string) => 'https://www.google.com/search?q=' + encodeURIComponent(q);
export const venueSearchQuery = (v: FleaVenue) => `${v.name} ${v.events[0]?.name ?? ''} フリーマーケット 開催日`.replace(/\s+/g, ' ').trim();
