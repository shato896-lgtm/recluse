// イメージボードの共通部品：キャラクター（けだま）・大きな英字の見出し・線画のイラスト・行き先の輪グラフ。
// どれも線は黒、面はボードの色（ライム・ミント・ピンク・ラベンダー・水色）。
import type { ReactNode } from 'react';

/** キャラクター「けだま」：服からとれた毛玉。ほつれ糸のしっぽつき。mood で表情が変わる */
export function Mascot({ mood = 'sleepy', size = 120, tail = false, fill = 'var(--lime)' }: { mood?: 'sleepy' | 'happy' | 'calm'; size?: number; tail?: boolean; fill?: string }) {
  // 毛のふち（なみなみの円）
  const fuzz: string[] = [];
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = i % 2 ? 38 : 41.5;
    fuzz.push(`${(50 + Math.cos(a) * r).toFixed(1)},${(48 + Math.sin(a) * r).toFixed(1)}`);
  }
  return (
    <svg className="mascot" width={size} height={tail ? size * 1.35 : size} viewBox={`0 0 100 ${tail ? 135 : 100}`} aria-hidden="true">
      {tail && <path d="M58 86 L50 98 L62 104 L52 116 L64 122 L56 134" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      <polygon points={fuzz.join(' ')} fill={fill} stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
      {mood === 'sleepy' && (
        <>
          {/* 半分閉じた目（こちらを見ている） */}
          <ellipse cx="36" cy="48" rx="10" ry="9" fill="#fff" stroke="var(--ink)" strokeWidth="2.6" />
          <ellipse cx="66" cy="48" rx="10" ry="9" fill="#fff" stroke="var(--ink)" strokeWidth="2.6" />
          <circle cx="39" cy="51" r="3.6" fill="var(--ink)" />
          <circle cx="69" cy="51" r="3.6" fill="var(--ink)" />
          <path d="M25 45 Q36 38 47 45 Z" fill={fill} stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M55 45 Q66 38 77 45 Z" fill={fill} stroke="var(--ink)" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M44 66 Q51 63 58 66" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {mood === 'happy' && (
        <>
          {/* きらきらの目・なみなみの口・ハート */}
          <circle cx="37" cy="44" r="7" fill="var(--ink)" />
          <circle cx="64" cy="44" r="7" fill="var(--ink)" />
          <circle cx="39.5" cy="41.5" r="2.4" fill="#fff" />
          <circle cx="66.5" cy="41.5" r="2.4" fill="#fff" />
          <path d="M36 62 q4 -5 8 0 q4 5 8 0 q4 -5 8 0" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M71 60 c0 -3 4 -4 5 -1 c1 -3 5 -2 5 1 c0 3 -5 6 -5 6 c0 0 -5 -3 -5 -6z" fill="var(--coral)" stroke="var(--ink)" strokeWidth="1.6" />
        </>
      )}
      {mood === 'calm' && (
        <>
          <path d="M28 48 q8 -7 16 0" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
          <path d="M57 48 q8 -7 16 0" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
          <path d="M44 62 q7 6 14 0" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** 大きな英字の見出し（下に小さく日本語） */
export function PageTitle({ en, ja, aside }: { en: string; ja?: string; aside?: ReactNode }) {
  return (
    <div className="page-title">
      <div>
        <h1 className="hand">{en}</h1>
        {ja && <p className="page-title-ja">{ja}</p>}
      </div>
      {aside}
    </div>
  );
}

/** つながったカード（カードどうしを小さなつまみでつなぐ） */
export function Joined({ children }: { children: ReactNode }) {
  return <div className="joined">{children}</div>;
}

// ---------------- 線画のイラスト
// 線だけの部分は CSS（.art の fill なし）で塗らない
const S = { stroke: 'var(--ink)', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Tシャツと、切り取った袖（コラムの記事） */
export function TeeArt({ fill = 'var(--sky)' }: { fill?: string }) {
  return (
    <svg className="art" viewBox="0 0 240 170" aria-hidden="true">
      <path d="M58 22 L98 14 Q112 34 130 26 L146 18 L192 46 L176 78 L156 70 L146 150 L60 150 L68 66 L46 74 L30 44 Z" fill={fill} {...S} />
      <path d="M98 14 Q112 40 146 18" {...S} />
      <path d="M166 120 L212 116 Q222 130 212 150 L170 154 Q156 138 166 120 Z" fill="var(--pink)" {...S} />
      <path d="M200 117 L203 151 M208 116 L211 150" {...S} strokeWidth={2} />
    </svg>
  );
}

/** 切って形を変えた服（リメイク） */
export function RemakeArt() {
  return (
    <svg className="art" viewBox="0 0 220 120" aria-hidden="true">
      <path d="M40 18 L100 30 Q112 50 132 40 L196 64 L194 104 L170 98 L156 108 L150 92 L116 86 L60 62 L76 46 L46 70 L22 54 Z" fill="var(--pink)" {...S} />
      <path d="M100 30 Q112 56 132 40" {...S} />
      <path d="M150 92 l6 6 m4 -10 l6 6" {...S} strokeWidth={2} />
    </svg>
  );
}

/** にっこり（リユース・リデュース） */
export function SmileArt({ fill }: { fill: string }) {
  return (
    <svg className="art small" viewBox="0 0 100 80" aria-hidden="true">
      <circle cx="50" cy="40" r="34" fill={fill} {...S} />
      <path d="M38 30 v10 M60 30 v10" {...S} />
      <path d="M34 50 q16 14 32 0" {...S} />
    </svg>
  );
}

/** 針と糸（直す） */
export function NeedleArt() {
  return (
    <svg className="art small" viewBox="0 0 100 80" aria-hidden="true">
      <circle cx="50" cy="40" r="34" fill="var(--mint)" {...S} />
      <path d="M30 62 L70 18" {...S} />
      <ellipse cx="66" cy="22" rx="3" ry="6" transform="rotate(42 66 22)" {...S} strokeWidth={2} />
      <path d="M66 22 q14 10 0 22 q-14 12 4 22" {...S} strokeWidth={2} />
    </svg>
  );
}

/** フリマのテントと人（マップ） */
export function TentArt() {
  return (
    <svg className="art" viewBox="0 0 200 130" aria-hidden="true">
      <path d="M20 46 L60 14 L150 14 L184 46 Z" fill="var(--lime)" {...S} />
      <path d="M60 14 L72 46 M150 14 L140 46 M96 14 L104 46 M122 14 L124 46" {...S} strokeWidth={2} />
      <path d="M28 46 V120 M176 46 V120" {...S} />
      <circle cx="100" cy="76" r="9" fill="#fff" {...S} />
      <path d="M86 120 L92 92 Q100 86 108 92 L114 120 Z" fill="var(--pink)" {...S} />
      <path d="M150 70 V120 M162 70 V120" {...S} strokeWidth={2} />
    </svg>
  );
}

/** 回収ボックス（マップ） */
export function BoxArt() {
  return (
    <svg className="art" viewBox="0 0 160 130" aria-hidden="true">
      <path d="M36 40 L100 26 L136 40 L72 56 Z" fill="var(--sky)" {...S} />
      <path d="M36 40 V110 L72 124 V56 Z" fill="#fff" {...S} />
      <path d="M72 56 L136 40 V108 L72 124 Z" fill="var(--sky)" {...S} />
      <ellipse cx="88" cy="38" rx="12" ry="5" fill="#fff" {...S} strokeWidth={2.4} />
      <path d="M94 74 l14 -4 M94 84 l22 -6" {...S} strokeWidth={2} />
    </svg>
  );
}

/** 行き先ごとの数を、すき間のある輪で見せる（真ん中にキャラクター） */
export function DestRing({ parts, children, size = 220 }: { parts: { value: number; color: string }[]; children?: ReactNode; size?: number }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 84;
  const C = 100;
  const gap = 0.07; // 弧のすき間（ラジアン）
  let a = -Math.PI / 2;
  const arcs: { d: string; color: string }[] = [];
  const list = total ? parts.filter((p) => p.value > 0) : parts.map((p) => ({ ...p, value: 1 }));
  const sum = list.reduce((s, p) => s + p.value, 0);
  for (const p of list) {
    const span = (p.value / sum) * Math.PI * 2;
    const a0 = a + (list.length > 1 ? gap : 0);
    const a1 = a + span - (list.length > 1 ? gap : 0);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p0 = [C + R * Math.cos(a0), C + R * Math.sin(a0)];
    const p1 = [C + R * Math.cos(a1), C + R * Math.sin(a1)];
    arcs.push({ d: list.length === 1 ? `M ${C} ${C - R} A ${R} ${R} 0 1 1 ${C - 0.01} ${C - R}` : `M ${p0[0]} ${p0[1]} A ${R} ${R} 0 ${large} 1 ${p1[0]} ${p1[1]}`, color: total ? p.color : 'rgba(255, 255, 255, 0.4)' });
    a += span;
  }
  return (
    <div className="dest-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        {arcs.map((x, i) => (
          <g key={i}>
            <path d={x.d} fill="none" stroke={x.color} strokeWidth="22" strokeLinecap="round" />
          </g>
        ))}
      </svg>
      <div className="dest-ring-center">{children}</div>
    </div>
  );
}

/** きらきら星（送ってもらった画像のモチーフ：クリームの星に青いふち） */
export function Sparkle({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`sparkle ${className}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 2 C21.5 14 26 18.5 38 20 C26 21.5 21.5 26 20 38 C18.5 26 14 21.5 2 20 C14 18.5 18.5 14 20 2 Z" fill="var(--butter)" stroke="var(--sky-2)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M20 7 V33 M7 20 H33" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** なめらかな波打つ形（なみの強さ amp、山の数 lobes） */
function blobPath(cx: number, cy: number, rx: number, ry: number, amp: number, lobes: number, phase: number): string {
  const N = 36;
  const pts: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const k = 1 + amp * Math.sin(lobes * t + phase) + amp * 0.5 * Math.sin((lobes + 1) * t + phase * 1.7);
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  // Catmull-Rom を3次ベジェに
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % N];
    const p3 = pts[(i + 2) % N];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

/** 送ってもらった画像と同じ考え方：濃い藍の上に、紫→マゼンタ→ピンク→ピーチ→クリームの形を内へ重ねる（枠線なし） */
export function BlobArt({ cx = 300, cy = 120 }: { cx?: number; cy?: number }) {
  const layers: [string, number, number][] = [
    ['#641482', 1, 0.0],
    ['#bf0979', 0.82, 0.6],
    ['#dc0b77', 0.68, 1.3],
    ['#fe7394', 0.54, 2.1],
    ['#feb8a7', 0.38, 2.9],
    ['#ffdcb3', 0.22, 3.6],
  ];
  return (
    <svg className="blob-art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="240" fill="var(--ink)" />
      <g opacity="0.35" fill="#1853f6">
        {Array.from({ length: 60 }, (_, i) => (
          <circle key={i} cx={(i % 12) * 9 + 6} cy={Math.floor(i / 12) * 9 + 160} r={1.6} />
        ))}
      </g>
      {layers.map(([color, s, ph]) => (
        <path key={color} d={blobPath(cx, cy, 190 * s, 120 * s, 0.09, 3, ph)} fill={color} />
      ))}
    </svg>
  );
}
