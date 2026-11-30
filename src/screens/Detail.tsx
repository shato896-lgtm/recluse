import { useMemo, useState } from 'react';
import { BookOpen, Calculator, FileText, ChevronRight, ListChecks, MapPin, Navigation, Recycle, Scissors, Smartphone, Store, Users, Wrench } from 'lucide-react';
import { ServicesSection } from '../components/Appraisal';
import { GuideCard, ResearchTips, ServiceList, SiteCard, VenueCard } from '../components/Cards';
import { DraftPost } from '../components/DraftPost';
import { ProposalSection } from '../components/Proposals';
import { ExtLink, Section, yen } from '../components/Layout';
import { MapView } from '../components/LazyMap';
import type { MapDot, MapPin as Pin } from '../components/MapView';
import { RULE_LABEL, type CollectRule } from '../data/collectionSites';
import { LINKS, SELL_SETTINGS, mapsSearch } from '../data/config';
import { DESTINATIONS, DESTINATION_ORDER } from '../data/destinations';
import { findVenues, searchUrl } from '../data/fleaVenues';
import { matchGuides } from '../data/guides';
import { calcSell, judgeCollection, judgeSite, type JudgeState } from '../lib/decision';
import { distanceKm } from '../lib/geo';
import { appraise } from '../lib/appraise';
import type { AiMode } from '../services/analysis';
import type { AnalysisResult, Area, DestinationId, Reason } from '../types';
import { JUDGE_COLOR, LocateBar, NearbyList, siteOf, useStores, type GeoState } from './Explore';

function Meta({ difficulty, minutes, tools }: { difficulty: string; minutes: number; tools: string[] }) {
  return (
    <>
      <div className="meta-row">
        <span className="pill">難しさ {difficulty}</span>
        <span className="pill">約{minutes}分</span>
      </div>
      {tools.length > 0 && <p className="tools">道具：{tools.join('、')}</p>}
    </>
  );
}

interface AiCtx {
  reason: Reason | null;
  photo: string | null;
  mode: AiMode;
}

function SellDetail({ result, area, geo, onExplore, ai }: { result: AnalysisResult; area: Area | null; geo: GeoState; onExplore: () => void; ai: AiCtx }) {
  const s = SELL_SETTINGS;
  const c = calcSell(result.price, s);
  const store = useMemo(() => appraise(result).store, [result]);
  const venues = useMemo(() => findVenues({ pref: area?.pref ?? null, kind: 'flea', me: geo.me, limit: 3 }), [area, geo.me]);
  const q = [result.item.brand, result.item.category].filter(Boolean).join(' ');
  return (
    <>
      <Section title="フリマアプリで売ると" Icon={Calculator}>
        <div className="big-numbers">
          <div>
            <small>相場の目安（中央値）</small>
            <strong>{yen(c.median)}</strong>
          </div>
          <div>
            <small>手取りの目安</small>
            <strong className={c.net > 0 ? 'ok' : ''}>{yen(Math.max(0, c.net))}</strong>
          </div>
        </div>
        <p className="fine">
          相場 {yen(result.price.min)}〜{yen(result.price.max)} の中央値 {yen(c.median)} から、一般的な手数料{Math.round(s.feeRate * 100)}%・送料{yen(s.shipping)}を差し引いた目安です
        </p>
      </Section>
      <Section title="出品文をつくる" Icon={FileText}>
        <p className="muted">写真と判定から、タイトルと本文の下書きをつくります。コピーしてフリマアプリに貼り付けられます。</p>
        <DraftPost kind="sell" result={result} reason={ai.reason} photo={ai.photo} mode={ai.mode} />
      </Section>
      <Section title="アプリで出品する" Icon={Smartphone}>
        {q && (
          <>
            <p className="muted">出品する前に、同じような服が実際にいくらで売れたかを調べると値付けの参考になります。</p>
            <div className="link-list">
              <a className="ext-link small primary" href={`https://jp.mercari.com/search?keyword=${encodeURIComponent(q)}&status=sold_out`} target="_blank" rel="noopener noreferrer">
                メルカリで売り切れ価格を見る
              </a>
              <a className="ext-link small" href={`https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer">
                ヤフオクの落札相場
              </a>
              <a className="ext-link small" href={searchUrl(`${q} 古着 相場`)} target="_blank" rel="noopener noreferrer">
                相場を検索
              </a>
            </div>
          </>
        )}
        <div className="link-list">
          {LINKS.fleaMarkets.map((l) => (
            <ExtLink key={l.url} href={l.url}>
              {l.name}
            </ExtLink>
          ))}
        </div>
      </Section>
      <Section title="売る前に読む" Icon={BookOpen}>
        <ul className="guide-list">
          {matchGuides('sell', null, ['写真', '発送', '相場'], 4).map((g) => (
            <GuideCard key={g.id} g={g} />
          ))}
        </ul>
      </Section>
      <Section title="お店で買い取ってもらう" Icon={Store}>
        <p className="muted">撮影や発送の手間がなく、その場で現金化できます（価格はフリマより低めが一般的）。</p>
        <div className="store-line">
          <span>この服の店頭買取の目安</span>
          <b>{store.text}</b>
        </div>
        <div className="link-list">
          {LINKS.buyShops.map((b) => (
            <a key={b.name} className="ext-link" href={mapsSearch(b.query)} target="_blank" rel="noopener noreferrer">
              <Navigation size={15} />
              近くの{b.name}
            </a>
          ))}
        </div>
        <ServiceList ids={['secondstreet', 'trefac', 'ragtag', 'komehyo', 'bookoff']} title="宅配買取・ブランド買取" />
      </Section>
      <Section title="フリーマーケットに出す" Icon={MapPin}>
        <p className="muted">{geo.me ? '近くで' : area ? `${area.pref}で` : ''}フリマが開かれてきた会場です。次の開催日と出店方法は主催者の情報で確かめてください。</p>
        {venues.length ? (
          <ul className="place-list">
            {venues.map(({ v, km }) => (
              <VenueCard key={v.id} v={v} km={km} />
            ))}
          </ul>
        ) : (
          <p className="muted">この地域の会場は見つかりませんでした。</p>
        )}
        <button className="link-row" onClick={onExplore}>
          フリマの会場をもっと見る
          <ChevronRight size={18} />
        </button>
      </Section>
    </>
  );
}

function RepairDetail({ result }: { result: AnalysisResult }) {
  const r = result.repair;
  const guides = matchGuides('repair', result.item.category, result.condition.damages, 3);
  const a = useMemo(() => appraise(result), [result]);
  return (
    <>
      <ServicesSection s={a.services} brand={a.brand} />
      {r && (
        <Section title="この服の直し方" Icon={Wrench}>
          <ol className="steps numbered">
            {r.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <Meta difficulty={r.difficulty} minutes={r.minutes} tools={r.tools} />
        </Section>
      )}
      <Section title="この傷みに合う直し方" Icon={BookOpen}>
        <ul className="guide-list">
          {guides.map((g, i) => (
            <GuideCard key={g.id} g={g} defaultOpen={!r && i === 0} />
          ))}
        </ul>
      </Section>
      <Section title="自分で直せないときは、プロに頼む" Icon={MapPin}>
        <ServiceList ids={['repair-shop', 'kakehagi', 'stain-pro', 'rewear', 'reuniqlo-studio', 'brand-repair']} title="" />
      </Section>
    </>
  );
}

function RemakeDetail({ result }: { result: AnalysisResult }) {
  const guides = matchGuides('remake', result.item.category, result.condition.damages, 4);
  const a = useMemo(() => appraise(result), [result]);
  return (
    <>
      <ServicesSection s={a.services} brand={a.brand} />
      {result.remake.map((plan, i) => (
        <Section key={plan.title + i} title={`案${i + 1}　${plan.title}`} Icon={Scissors}>
          <p className="body-text">{plan.work}</p>
          <Meta difficulty={plan.difficulty} minutes={plan.minutes} tools={plan.tools} />
        </Section>
      ))}
      <Section title="この服でできるリメイク" Icon={BookOpen}>
        <ul className="guide-list">
          {guides.map((g, i) => (
            <GuideCard key={g.id} g={g} defaultOpen={result.remake.length === 0 && i === 0} />
          ))}
        </ul>
      </Section>
      <Section title="作るのが難しいとき・作ったあと" Icon={Scissors}>
        <ServiceList ids={['remake-order', 'creema', 'minne']} title="" />
      </Section>
    </>
  );
}

function GiveDetail({ result, ai }: { result: AnalysisResult; ai: AiCtx }) {
  return (
    <>
      <Section title="譲り先・寄付先" Icon={Users}>
        <ServiceList ids={['jmty', 'vaccine', 'kids-fund', 'uniform-reuse', 'donation-guide']} title="" />
      </Section>
      <Section title="譲る投稿文をつくる" Icon={FileText}>
        <p className="muted">ジモティーなどに「譲ります」と投稿するときの下書きをつくります。</p>
        <DraftPost kind="give" result={result} reason={ai.reason} photo={ai.photo} mode={ai.mode} />
      </Section>
      <Section title="譲る前に読む" Icon={BookOpen}>
        <ul className="guide-list">
          {matchGuides('give', null, ['譲る'], 5).map((g, i) => (
            <GuideCard key={g.id} g={g} defaultOpen={i === 0} />
          ))}
        </ul>
      </Section>
    </>
  );
}

function CollectDetail({ result, area, onArea, geo }: { result: AnalysisResult; area: Area | null; onArea: (a: Area | null) => void; geo: GeoState }) {
  const [selected, setSelected] = useState<string | null>(null);
  const stores = useStores();
  const judged = useMemo(() => judgeCollection(result, area), [result, area]);
  const okCount = judged.filter((j) => j.state === 'ok').length;
  const flags = (Object.keys(RULE_LABEL) as CollectRule[]).filter((k) => result.collect[k]);
  const stateOf = useMemo(() => {
    const cache = new Map<string, JudgeState>();
    return (siteId: string): JudgeState => {
      if (!cache.has(siteId)) {
        const site = siteOf(siteId);
        cache.set(siteId, site ? judgeSite(result, site).state : 'check');
      }
      return cache.get(siteId)!;
    };
  }, [result]);
  const sorted = useMemo(() => {
    const me = geo.me;
    const order = { ok: 0, check: 1, ng: 2 } as const;
    return [...judged].sort((a, b) => {
      if (order[a.state] !== order[b.state]) return order[a.state] - order[b.state];
      const da = me && a.site.points ? Math.min(...a.site.points.map((p) => distanceKm(me, p))) : Infinity;
      const db = me && b.site.points ? Math.min(...b.site.points.map((p) => distanceKm(me, p))) : Infinity;
      return da - db;
    });
  }, [judged, geo.me]);
  const pins: Pin[] = useMemo(() => {
    const out: Pin[] = [];
    for (const j of judged) j.site.points?.forEach((p, i) => out.push({ id: `site:${j.site.id}:${i}`, lat: p.lat, lng: p.lng, kind: j.state, title: `${j.site.name}（${p.label}）` }));
    return out;
  }, [judged]);
  const dots: MapDot[] = useMemo(
    () => stores.map((s) => ({ id: s.key, lat: s.lat, lng: s.lng, color: JUDGE_COLOR[stateOf(s.siteId)], title: `${s.name}（${siteOf(s.siteId)?.org ?? ''}）` })),
    [stores, stateOf],
  );
  const selectedSite = selected?.startsWith('site:') ? selected.split(':')[1] : null;

  return (
    <>
      {flags.length > 0 && (
        <div className="notice soft">
          <ListChecks size={18} />
          <span>
            回収で断られやすい点：<b>{flags.map((k) => RULE_LABEL[k]).join('、')}</b>
          </span>
        </div>
      )}
      <Section title={`出せる回収先 ${okCount}件`} Icon={Recycle}>
        <LocateBar geo={geo} area={area} onArea={onArea} />
        <div className="map-wrap">
          <MapView pins={pins} dots={dots} me={geo.me} selectedId={selected} onSelect={setSelected} fitKey={`${geo.me?.lat ?? ''}|${area?.pref ?? ''}${area?.city ?? ''}|${stores.length > 0}`} height={260} />
          <div className="map-legend">
            <span><i className="pin pin-ok" />出せる</span>
            <span><i className="pin pin-check" />要確認</span>
            <span><i className="pin pin-ng" />出せない</span>
          </div>
        </div>
        <NearbyList stores={stores} me={geo.me} selectedId={selected} stateOf={stateOf} />
        {!geo.me && <p className="hint">「現在地」を押すと、近くで出せるお店がわかります。</p>}
        <ul className="place-list">
          {sorted.map((j) => (
            <SiteCard key={j.site.id} site={j.site} judge={j.state} problems={j.problems} me={geo.me} selected={selectedSite === j.site.id} />
          ))}
        </ul>
        <ResearchTips kind="collect" />
        <ul className="guide-list">
          {matchGuides('learn', null, ['回収'], 2).map((g) => (
            <GuideCard key={g.id} g={g} />
          ))}
        </ul>
        <p className="fine">どこにも出せない場合は、自治体のルールに従って可燃ごみ等へ。掃除用の布（ウエス）にする方法もあります。</p>
      </Section>
    </>
  );
}

export function Detail({
  destination,
  result,
  geo,
  area,
  onArea,
  onExplore,
  onDecide,
  decideLabel = 'この行き先に決める',
  reason,
  photo,
  mode,
}: {
  destination: DestinationId;
  result: AnalysisResult;
  geo: GeoState;
  area: Area | null;
  onArea: (a: Area | null) => void;
  onExplore: () => void;
  onDecide: () => void;
  decideLabel?: string;
  reason: Reason | null;
  photo: string | null;
  mode: AiMode;
}) {
  const meta = DESTINATIONS[destination];
  const ai: AiCtx = { reason, photo, mode };
  const appraisal = useMemo(() => appraise(result), [result]);
  return (
    <div className="screen">
      <div className="detail-head" style={{ background: meta.soft }}>
        <span className="dest-hero-icon">
          <meta.Icon size={30} strokeWidth={1.9} />
        </span>
        <p className="dest-hero-label">{meta.label}</p>
      </div>

      {destination === 'sell' && <SellDetail result={result} area={area} geo={geo} onExplore={onExplore} ai={ai} />}
      {destination === 'repair' && <RepairDetail result={result} />}
      {destination === 'remake' && <RemakeDetail result={result} />}
      {destination === 'give' && <GiveDetail result={result} ai={ai} />}
      {destination === 'collect' && <CollectDetail result={result} area={area} onArea={onArea} geo={geo} />}

      <ProposalSection
        result={result}
        appraisal={appraisal}
        reason={reason}
        ranking={[destination, ...DESTINATION_ORDER.filter((d) => d !== destination)]}
        area={area}
        only={destination}
      />

      <div className="sticky-cta">
        <button className="btn-primary" onClick={onDecide}>
          {decideLabel}
        </button>
      </div>
    </div>
  );
}
