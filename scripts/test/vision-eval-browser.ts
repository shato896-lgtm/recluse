// 写真の読み取りテスト（本物の写真・ブラウザで実行）。AIは使わない。
// Wikimedia Commons の縮小画像をこのページのメモリに読み込むだけで、ファイルにもサーバーにも保存しない。
// 1枚ごとに：そのまま読む（色・柄・種類・誤って傷みを見つけないか）＋ 傷みを足して読む（穴・破れ・シミ・色あせ・黄ばみ）。
// 結果（文字だけ）は window.__vision に置く（テストを動かす側が取り出してファイルに書く）。
import { inject, rng, sceneOf, type InjectId } from './vision-synth';
import { defectHit, runPipeline } from './vision-pipeline';
import type { Px } from '../../src/lib/vision/image';

interface Item {
  title: string;
  thumb: string;
  truth: { color?: string; pattern?: string; category?: string; defect?: string };
  from: string;
}
interface Row {
  title: string;
  from: string;
  variant: string;
  truth: Item['truth'];
  got: Record<string, unknown>;
  ok: Record<string, boolean | null>;
}
const state = { total: 0, done: 0, runs: 0, rows: [] as Row[], errors: 0, finished: false, ms: 0 };
(window as unknown as { __vision: typeof state }).__vision = state;
const log = (t: string) => {
  const el = document.getElementById('log')!;
  el.textContent = t;
};

async function load(url: string): Promise<Px> {
  const blob = await fetch(url, { mode: 'cors' }).then((r) => {
    if (!r.ok) throw new Error(`image ${r.status}`);
    return r.blob();
  });
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s));
  const h = Math.max(1, Math.round(bmp.height * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return { width: w, height: h, data: g.getImageData(0, 0, w, h).data };
}

const FAM: Record<string, string[]> = { hole: ['hole', 'tear'], fade: ['fade'] };
const PAT = (got: string | null, want: string) => (want === '縞' ? got === 'ボーダー' || got === 'ストライプ' : got === want);

async function main() {
  const params = new URLSearchParams(location.search);
  const target = Number(params.get('runs') ?? 2000);
  const list: Item[] = await fetch('/data/test-results/vision-list.json').then((r) => r.json());
  state.total = list.length;
  const r = rng(1118);
  const t0 = performance.now();
  const INJ: InjectId[] = ['hole', 'stain', 'fade', 'tear'];
  let q = 0;
  // 途中経過（文字の結果だけ）をこのブラウザに置き、ページが読み直されても続きから始める
  const KEY = `vision-eval:${params.get('v') ?? ''}:${target}`;
  let start = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved) {
      start = saved.next;
      q = saved.q;
      state.rows = saved.rows;
      state.runs = saved.runs;
      state.errors = saved.errors;
      state.done = saved.next;
    }
  } catch {
    /* 保存できない環境なら最初から */
  }
  const save = (next: number) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ next, q, rows: state.rows, runs: state.runs, errors: state.errors }));
    } catch {
      /* 入りきらなければ保存しない */
    }
  };
  // 画像は少し先読みする（同時に3枚まで）
  const queue = list.map((it) => ({ it, px: null as Promise<Px> | null }));
  const prefetch = (i: number) => {
    if (i < queue.length && !queue[i].px) queue[i].px = load(queue[i].it.thumb);
  };
  for (let i = start; i < queue.length && state.runs < target; i++) {
    prefetch(i);
    prefetch(i + 1);
    prefetch(i + 2);
    const { it } = queue[i];
    let px: Px;
    try {
      px = await queue[i].px!;
    } catch {
      state.errors++;
      state.done++;
      continue;
    }
    queue[i].px = null; // 読んだ画像はすぐ手放す
    // 1) そのまま
    const out = runPipeline(px, { brand: null, model: null, reason: 'taste' });
    const v = out.vision;
    const t = it.truth;
    const realDefect = t.defect ? v.defects.some((d) => d.conf >= 0.5 && FAM[t.defect!]?.includes(d.id)) : null;
    state.rows.push({
      title: it.title,
      from: it.from,
      variant: 'clean',
      truth: t,
      got: { found: v.found, plain: v.plain, category: v.category?.id ?? null, colors: v.colors, pattern: v.pattern, defects: v.defects.map((d) => `${d.id}:${d.conf.toFixed(2)}`), ms: v.ms },
      ok: {
        found: v.found,
        color: t.color ? v.colors[0] === t.color : null,
        colorAny: t.color ? v.colors.includes(t.color as never) : null,
        pattern: t.pattern ? PAT(v.pattern, t.pattern) : null,
        category: t.category ? v.category?.id === t.category : null,
        realDefect,
        falseAlarm: t.defect ? null : v.defects.some((d) => d.conf >= 0.5),
      },
    });
    state.runs++;
    // 2) 傷みを足す（服が見つかった写真だけ。本物の傷みの写真には足さない）
    if (!t.defect) {
      const sc = sceneOf(px);
      if (sc) {
        const light = v.colors[0] === '白';
        const ids: InjectId[] = [INJ[q++ % INJ.length], light ? 'yellow' : INJ[q++ % INJ.length]];
        for (const id of ids) {
          if (state.runs >= target) break;
          const j = inject(r, sc, id);
          if (!j) continue;
          const o2 = runPipeline(j.px, { brand: null, model: null, reason: 'damaged' });
          const dh = defectHit(o2.vision, id, j.inj.box);
          state.rows.push({
            title: it.title,
            from: it.from,
            variant: id,
            truth: { ...t, defect: id },
            got: { how: j.inj.how, plain: o2.vision.plain, defects: o2.vision.defects.map((d) => `${d.id}:${d.conf.toFixed(2)}`), top3: o2.top3.map((x) => `${x.dest}:${x.id}`) },
            ok: { defect: dh.hit, defectPlace: dh.place, top3Fix: dh.hit ? o2.top3.some((x) => x.defects.some((d) => (id === 'tear' ? ['tear', 'hole'] : id === 'yellow' ? ['yellow', 'stain'] : [id]).includes(d)) || x.dest === 'repair') : null },
          });
          state.runs++;
        }
      }
    }
    state.done++;
    if (state.done % 5 === 0) {
      log(`${state.done}/${list.length} 枚・${state.runs} 回`);
      save(i + 1);
    }
    // 画面を止めないように少し休む
    await new Promise((res) => setTimeout(res, 0));
  }
  state.ms = Math.round(performance.now() - t0);
  state.finished = true;
  save(queue.length);
  log(`終わり：${state.done} 枚・${state.runs} 回・${(state.ms / 1000).toFixed(0)} 秒・読めなかった画像 ${state.errors}`);
}
main();
