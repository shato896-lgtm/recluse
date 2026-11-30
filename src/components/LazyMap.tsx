// 地図ライブラリ（Leaflet）は地図を表示する画面に来たときだけ読み込む
import { lazy, Suspense, type ComponentProps } from 'react';

const MapViewInner = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));

export function MapView(props: ComponentProps<typeof MapViewInner>) {
  return (
    <Suspense fallback={<div className="map map-loading" style={{ height: props.height ?? 300 }} aria-label="地図を読み込み中" />}>
      <MapViewInner {...props} />
    </Suspense>
  );
}
