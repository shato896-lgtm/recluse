import { MapPin } from 'lucide-react';
import { CITY_AREAS } from '../data/collectionSites';
import { FLEA_MARKETS } from '../data/fleaMarkets';
import type { Area } from '../types';

const PREF_ORDER = ['北海道', '宮城県', '埼玉県', '千葉県', '東京都', '神奈川県', '愛知県', '京都府', '大阪府', '兵庫県', '広島県', '福岡県'];

const rank = (p: string) => {
  const i = PREF_ORDER.indexOf(p);
  return i < 0 ? 999 : i;
};

export const PREFS:{ pref: string; cities: string[] }[] = (() => {
  const map = new Map<string, Set<string>>();
  for (const a of CITY_AREAS) map.set(a.pref, new Set(a.cities));
  for (const m of FLEA_MARKETS) if (!map.has(m.pref)) map.set(m.pref, new Set());
  return [...map]
    .map(([pref, cities]) => ({ pref, cities: [...cities] }))
    .sort((a, b) => rank(a.pref) - rank(b.pref));
})();

export function AreaPicker({ area, onChange, compact }: { area: Area | null; onChange: (a: Area | null) => void; compact?: boolean }) {
  const cities = PREFS.find((p) => p.pref === area?.pref)?.cities ?? [];
  return (
    <div className={`area-picker ${compact ? 'compact' : ''}`}>
      <MapPin size={16} />
      <select
        aria-label="都道府県"
        value={area?.pref ?? ''}
        onChange={(e) => onChange(e.target.value ? { pref: e.target.value, city: '' } : null)}
      >
        <option value="">地域を選ぶ</option>
        {PREFS.map((p) => (
          <option key={p.pref} value={p.pref}>
            {p.pref}
          </option>
        ))}
      </select>
      {area && cities.length > 0 && (
        <select aria-label="市区町村" value={area.city} onChange={(e) => onChange({ pref: area.pref, city: e.target.value })}>
          <option value="">市区町村（すべて）</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
