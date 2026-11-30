// 地図（Leaflet + 国土地理院 淡色地図タイル。キー不要）
// pins：少数の大きなピン（拠点・会場） / dots：大量の小さな点（全国の回収店舗。canvas で軽く描く）
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from '../lib/geo';

export type PinKind = 'city' | 'flea' | 'antique' | 'store' | 'ok' | 'ng' | 'check';

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  kind: PinKind;
  title: string;
}

export interface MapDot {
  id: string;
  lat: number;
  lng: number;
  color: string;
  title: string;
}

const JAPAN: L.LatLngBoundsExpression = [
  [31, 129.5],
  [43.5, 145.5],
];

export function MapView({
  pins,
  dots = [],
  me,
  selectedId,
  onSelect,
  fitKey,
  height = 300,
}: {
  pins: MapPin[];
  dots?: MapDot[];
  me: LatLng | null;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  fitKey: string;
  height?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pinLayer = useRef<L.LayerGroup | null>(null);
  const dotLayer = useRef<L.LayerGroup | null>(null);
  const renderer = useRef<L.Canvas | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, preferCanvas: false });
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution:
        '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a> | 店舗 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m);
    m.fitBounds(JAPAN);
    renderer.current = L.canvas({ padding: 0.3 });
    dotLayer.current = L.layerGroup().addTo(m);
    pinLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      // 先に点を外す（Canvas が消えたあとに点を外すと再描画で例外になる Leaflet の挙動を避ける）
      dotLayer.current?.clearLayers();
      m.remove();
      map.current = null;
    };
  }, []);

  // 小さな点（大量）
  useEffect(() => {
    const g = dotLayer.current;
    if (!g) return;
    g.clearLayers();
    for (const d of dots) {
      L.circleMarker([d.lat, d.lng], {
        renderer: renderer.current ?? undefined,
        radius: d.id === selectedId ? 9 : 6,
        color: '#fff',
        weight: 2,
        fillColor: d.color,
        fillOpacity: 1,
      })
        .bindTooltip(d.title, { direction: 'top', offset: [0, -6] })
        .on('click', () => onSelectRef.current?.(d.id))
        .addTo(g);
    }
  }, [dots, selectedId]);

  // ピン・現在地
  useEffect(() => {
    const g = pinLayer.current;
    if (!g) return;
    g.clearLayers();
    for (const p of pins) {
      const icon = L.divIcon({
        className: '',
        html: `<span class="pin pin-${p.kind}${p.id === selectedId ? ' pin-selected' : ''}"></span>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      L.marker([p.lat, p.lng], { icon, title: p.title, zIndexOffset: p.id === selectedId ? 1000 : 0 })
        .on('click', () => onSelectRef.current?.(p.id))
        .addTo(g);
    }
    if (me) {
      L.marker([me.lat, me.lng], {
        icon: L.divIcon({ className: '', html: '<span class="pin-me"></span>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        title: '現在地',
        zIndexOffset: 2000,
        interactive: false,
      }).addTo(g);
    }
  }, [pins, me, selectedId]);

  // 表示範囲：現在地があれば周辺、なければピン全体
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (me) {
      const all = [...pins, ...dots];
      const near = all.filter((p) => Math.abs(p.lat - me.lat) < 0.03 && Math.abs(p.lng - me.lng) < 0.04);
      if (near.length >= 2) m.fitBounds(L.latLngBounds([[me.lat, me.lng], ...near.map((p) => [p.lat, p.lng] as [number, number])]).pad(0.15), { maxZoom: 15 });
      else m.setView([me.lat, me.lng], 14);
    } else if (pins.length) {
      m.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])).pad(0.2), { maxZoom: 13 });
    } else m.fitBounds(JAPAN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  // 選んだものへ移動
  useEffect(() => {
    const m = map.current;
    const p = pins.find((x) => x.id === selectedId) ?? dots.find((x) => x.id === selectedId);
    if (m && p) m.panTo([p.lat, p.lng]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    const t = setTimeout(() => map.current?.invalidateSize(), 50);
    return () => clearTimeout(t);
  }, [height]);

  return <div ref={el} className="map" style={{ height }} role="region" aria-label="地図" />;
}
