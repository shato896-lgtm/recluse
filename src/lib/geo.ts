// 位置情報まわり：現在地の取得、距離計算、住所（都道府県・市区町村）の判定、近くの回収店舗の検索。
// 外部サービス：国土地理院 逆ジオコーダ（現在地→市区町村コード。キー不要）。店舗位置は事前に収集した静的データを使う。
import type { Area } from '../types';

export interface GeoPoint {
  label: string;
  lat: number;
  lng: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatKm(km: number): string {
  if (km < 1) return `${Math.round(km * 1000 / 10) * 10}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}

export function nearestPoint(points: GeoPoint[] | undefined, me: LatLng | null): { point: GeoPoint; km: number } | null {
  if (!points?.length || !me) return null;
  return points.map((p) => ({ point: p, km: distanceKm(me, p) })).sort((a, b) => a.km - b.km)[0];
}

export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('この端末では位置情報を使えません'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? '位置情報の利用が許可されていません。ブラウザの設定で許可してください'
              : '現在地を取得できませんでした',
          ),
        ),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60 * 1000 },
    );
  });
}

const PREF_NAMES = [
  '北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
  '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県',
  '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県',
  '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県',
];

/** 市区町村コードの範囲 → 市区町村名（アプリに回収データがある市区町村） */
const CITY_CODES: [number, number, string][] = [
  [1101, 1110, '札幌市'], [4101, 4105, '仙台市'], [11101, 11110, 'さいたま市'], [12101, 12106, '千葉市'],
  [13103, 13103, '港区'], [13104, 13104, '新宿区'], [13109, 13109, '品川区'], [13110, 13110, '目黒区'], [13111, 13111, '大田区'], [13113, 13113, '渋谷区'], [13114, 13114, '中野区'], [13119, 13119, '板橋区'], [13121, 13121, '足立区'], [13123, 13123, '江戸川区'], [13112, 13112, '世田谷区'], [13115, 13115, '杉並区'], [13120, 13120, '練馬区'],
  [14101, 14118, '横浜市'], [14131, 14137, '川崎市'], [14151, 14153, '相模原市'], [15101, 15108, '新潟市'], [22101, 22103, '静岡市'], [22131, 22140, '浜松市'], [9201, 9201, '宇都宮市'], [23101, 23116, '名古屋市'], [26101, 26111, '京都市'],
  [27102, 27128, '大阪市'], [27141, 27147, '堺市'], [28101, 28111, '神戸市'], [34101, 34108, '広島市'], [33101, 33104, '岡山市'], [40101, 40109, '北九州市'], [40131, 40137, '福岡市'], [43101, 43105, '熊本市'], [38201, 38201, '松山市'], [37201, 37201, '高松市'], [44201, 44201, '大分市'], [46201, 46201, '鹿児島市'], [47201, 47201, '那覇市'],
];

/** 現在地 → 都道府県・市区町村（国土地理院 逆ジオコーダ） */
export async function reverseGeocode(p: LatLng): Promise<Area | null> {
  try {
    const res = await fetch(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${p.lat.toFixed(5)}&lon=${p.lng.toFixed(5)}`);
    const j = await res.json();
    const code = Number(String(j?.results?.muniCd ?? ''));
    if (!code) return null;
    const pref = PREF_NAMES[Math.floor(code / 1000) - 1];
    if (!pref) return null;
    const city = CITY_CODES.find(([a, b]) => code >= a && code <= b)?.[2] ?? '';
    return { pref, city };
  } catch {
    return null;
  }
}

/** 衣類の店頭回収を行う店舗（OpenStreetMap から収集した静的データ。scripts/fetch-stores.mjs で更新） */
export interface Store {
  key: string;
  siteId: string; // collectionSites の id
  name: string;
  lat: number;
  lng: number;
}

let storesPromise: Promise<Store[]> | null = null;

/** 全国の回収店舗データを読み込む（初回のみ。別ファイルに分けて遅延読み込み） */
export function loadStores(): Promise<Store[]> {
  storesPromise ??= import('../data/generated/stores.json').then((m) =>
    (m.default as [string, number, number, string][]).map(([siteId, lat, lng, name], i) => ({ key: `s${i}`, siteId, lat, lng, name })),
  );
  return storesPromise;
}

export function nearestStores(stores: Store[], me: LatLng, limit = 10, maxKm = 5): (Store & { km: number })[] {
  const out: (Store & { km: number })[] = [];
  for (const s of stores) {
    if (Math.abs(s.lat - me.lat) > 0.1 || Math.abs(s.lng - me.lng) > 0.12) continue;
    const km = distanceKm(me, s);
    if (km <= maxKm) out.push({ ...s, km });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, limit);
}
