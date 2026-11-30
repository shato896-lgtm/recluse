// ホーム（イメージボード：グラデーションの上に白いカード。CONCEPT → TAKE PHOTO → 着数と重さ → MARKET。長押しで並べ替え）
import { useMemo } from 'react';
import { Camera, ChevronRight, MapPin } from 'lucide-react';
import { Illust } from '../components/Illust';
import { Reorder } from '../components/Reorder';
import { FLEA_MARKETS } from '../data/fleaMarkets';
import { distanceKm, formatKm, type LatLng } from '../lib/geo';
import { formatDate, nextDates, relativeLabel } from '../lib/schedule';
import type { Area, HistoryEntry } from '../types';

/** 次に開かれるフリマ（地域が分かればその都道府県、現在地が分かれば近い順に） */
export function useNextMarket(area: Area | null, me: LatLng | null) {
  return useMemo(() => {
    const from = new Date();
    const list = FLEA_MARKETS.filter((m) => !area || m.pref === area.pref)
      .map((m) => ({ m, date: nextDates(m.schedule, from, 1)[0], km: me && m.lat != null ? distanceKm(me, { lat: m.lat, lng: m.lng! }) : null }))
      .filter((x): x is typeof x & { date: Date } => !!x.date);
    list.sort((a, b) => +a.date - +b.date || (a.km ?? 0) - (b.km ?? 0));
    if (me) {
      // 30日以内のうち、いちばん近いもの
      const soon = list.filter((x) => +x.date - +from < 30 * 86400000 && x.km != null).sort((a, b) => a.km! - b.km!);
      if (soon[0]) return soon[0];
    }
    return list[0] ?? null;
  }, [area, me]);
}

/** ホームのカード（この順に並ぶ。長押しで並べ替えられる） */
const CARD_IDS = ['concept', 'photo', 'stats', 'market'] as const;
type CardId = (typeof CARD_IDS)[number];
const orderOf = (saved?: string[]): CardId[] => {
  const known = (saved ?? []).filter((x): x is CardId => (CARD_IDS as readonly string[]).includes(x));
  return [...new Set([...known, ...CARD_IDS])];
};

export function Home({
  history,
  area,
  me,
  mode,
  order: savedOrder,
  onOrder,
  onStart,
  onGo,
}: {
  history: HistoryEntry[];
  area: Area | null;
  me: LatLng | null;
  mode: 'gemini' | 'demo' | 'manual';
  order?: string[];
  onOrder: (ids: string[]) => void;
  onStart: () => void;
  onGo: (to: 'mypage' | 'schedule' | 'explore') => void;
}) {
  const order = orderOf(savedOrder);
  const count = history.length;
  const kg = history.reduce((s, h) => s + h.weightKg, 0);
  const next = useNextMarket(area, me);

  const cards: Record<CardId, JSX.Element> = {
    concept: (
      <section key="concept" className="card w-card concept-card">
        <Illust name="corners" className="concept-frame" blend={false} />
        <h2 className="syne">CONCEPT</h2>
        <p className="concept-text">
          着なくなった服に、
          <br />
          次の行き先を。
          <br />
          売る・直す・リメイク・譲る・回収。
          <br />
          写真1枚から、
          <br />
          その服に合う手放し方を。
        </p>
      </section>
    ),
    photo: (
      <button key="photo" className="card w-card photo-card" onClick={onStart}>
        <span className="syne xl">TAKE PHOTO</span>
        <span className="photo-row">
          <span className="fine">{mode !== 'gemini' ? '写真や入力から行き先を判定（AIなし可）' : '写真1〜3枚から最適な行き先を判定'}</span>
          <span className="cam-pill">
            <Camera size={22} />
            <b>服を撮る</b>
          </span>
        </span>
      </button>
    ),
    stats: (
      <button key="stats" className="card w-card stats-card" onClick={() => onGo('mypage')}>
        <Illust name="globeLoop" className="stats-art" />
        <span className="stats-nums">
          <span>
            <b className="syne">{count}</b>
            <small>着</small>
          </span>
          <span>
            <b className="syne">{kg < 1 ? Math.round(kg * 1000) : kg.toFixed(1)}</b>
            <small>{kg < 1 ? 'g' : 'kg'}</small>
          </span>
        </span>
        <span className="fine">ごみにしなかった服（重さは目安）</span>
      </button>
    ),
    market: (
      <button key="market" className="card w-card market-card" onClick={() => onGo(next ? 'schedule' : 'explore')}>
        <Illust name="market" className="market-art" blend={false} />
        <span className="card-title-row">
          <span className="syne lg">MARKET</span>
          <ChevronRight size={22} />
        </span>
        {next ? (
          <span className="market-info">
            <span className="market-place">
              <MapPin size={18} />
              {next.m.venue}　{next.m.city || next.m.pref}
            </span>
            <b>{next.m.name}</b>
            <small>
              {relativeLabel(next.date)}・{formatDate(next.date)}
              {next.m.hours ? `・${next.m.hours}` : ''}
              {next.km != null ? `・${formatKm(next.km)}` : ''}
            </small>
          </span>
        ) : (
          <span className="fine">開催予定のフリマが見つかりません。マップで会場を探す</span>
        )}
      </button>
    ),
  };

  return (
    <div className="screen home">
      <Illust name="sparkles" className="home-sparkles" blend={false} />
      <Reorder ids={order} onChange={onOrder} className="w-stack">
        {order.map((id) => cards[id])}
      </Reorder>
      <p className="fine center reorder-hint">カードは長押しで並べ替えられます</p>
    </div>
  );
}
