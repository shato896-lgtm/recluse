// 画像の判定テスト（ネットの画像で、アプリの判定を通す）。
// ・画像は Wikimedia Commons（自由なライセンスの画像）の縮小画像をメモリに読み込むだけで、ファイル・サーバーには保存しない
// ・AI には開発サーバーの /api/ai/analyze（アプリと同じ経路・同じ指示とスキーマ）で送る。キーはサーバー側だけ
// ・記録するのは文字の結果（Commons のファイル名・AIの読み取り・アプリの判定）だけ
// 使い方：
//   node_modules/.bin/esbuild scripts/test/image-eval.ts --bundle --platform=node --format=esm --outfile=<一時ファイル>.mjs
//   node <一時ファイル>.mjs [--limit 20] [--concurrency 3] [--base http://localhost:5173]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, buildUserPrompt } from '../../src/services/analysis/prompt';
import { normalizeResult } from '../../src/services/analysis/normalize';
import { appraise, findBrand, norm, registerBrand, type Brand } from '../../src/lib/appraise';
import { lookAt } from '../../src/lib/look';
import { rankProposals } from '../../src/lib/proposals';
import { DEFECTS } from '../../src/data/appraisal/conditions';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const BASE = arg('base', 'http://localhost:5173');
// AI へは、アプリと同じサーバーの処理（server/aiProxy.mjs）をテスト専用に立ち上げて送る。
// アプリの「10分40回」の使いすぎ防止は人の操作向けなので、テストでは広げる。キーは .env.local から読み、表示しない
import { createServer } from 'node:http';
import { createAiProxy } from '../../server/aiProxy.mjs';
const envFile = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const proxy = createAiProxy({ ...process.env, ...envFile, AI_RATE_MAX: '100000' });
const server = createServer((req, res) => proxy(req, res));
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const AI_BASE = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const LIMIT = Number(arg('limit', '1500'));
const CONC = Number(arg('concurrency', '3'));
const LIST = arg('list', 'data/test-results/image-list.json');
const OUT = arg('out', 'data/test-results/image-eval.json');
const UA = 'RECLUSE-test/1.0 (image evaluation; images are not stored)';

interface Item {
  title: string; // Commons のファイル名
  thumb: string; // 縮小画像の URL
  kind: 'brand' | 'fake' | 'hard';
  expect: string | null; // 期待するブランド・ジャンル（アプリの正式名）
  from: string; // どのカテゴリから集めたか
}

const list: Item[] = JSON.parse(readFileSync(LIST, 'utf8'));
const done: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
mkdirSync('data/test-results', { recursive: true });

/** アプリの ensureBrand と同じく、内蔵データで見つからなければブランドのデータベースで照合する */
const matchCache = new Map<string, Brand | null>();
async function resolveBrand(text: string | null): Promise<Brand | null> {
  if (!text) return null;
  const local = findBrand(text);
  if (local) return local;
  const k = norm(text);
  if (matchCache.has(k)) return matchCache.get(k)!;
  const r = await fetch(`${BASE}/api/brands/match?text=${encodeURIComponent(text.slice(0, 120))}`).then((x) => x.json()).catch(() => null);
  const d = r?.brand;
  const b: Brand | null = d ? { id: `db:${d.id}`, name: d.name, aliases: d.aliases ?? [], tier: d.tier, p: d.p, r: d.r, risk: d.risk ?? '', origin: d.country ?? '', outer: !!d.outer } : null;
  if (b) registerBrand(b, [text]);
  matchCache.set(k, b);
  return b;
}

let quotaHit = false;
const post = (request: unknown) => fetch(`${AI_BASE}/api/ai/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request }) });
async function analyze(it: Item) {
  // 画像はメモリに読むだけ（保存しない）
  const img = await fetch(it.thumb, { headers: { 'User-Agent': UA } });
  if (!img.ok) throw new Error(`image ${img.status}`);
  const mime = img.headers.get('content-type')?.split(';')[0] ?? 'image/jpeg';
  const data = Buffer.from(await img.arrayBuffer()).toString('base64');
  const request = {
    systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data } }, { text: buildUserPrompt('taste', false, false) }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: RESPONSE_SCHEMA, temperature: 0.3 },
  };
  // 混み合い（503・500）は待って再試行する
  let res: Response = await post(request);
  for (let t = 0; t < 4 && (res.status === 503 || res.status === 500); t++) {
    await new Promise((r) => setTimeout(r, 6000 * (t + 1)));
    res = await post(request);
  }
  if (res.status === 429) {
    const t = await res.text();
    quotaHit = true;
    throw new Error(`429 ${/per day|PerDay|daily/i.test(t) ? 'daily quota' : 'rate'}: ${t.slice(0, 200)}`);
  }
  if (!res.ok) throw new Error(`ai ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const text = (json?.candidates?.[0]?.content?.parts ?? []).filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought).map((p: { text: string }) => p.text).join('');
  const result = normalizeResult(JSON.parse(text));
  const brand = await resolveBrand(result.item.brand);
  const a = appraise(result);
  const look = lookAt(result, brand ?? a.brand, a.model);
  const props = rankProposals(result, a, 'taste', [result.recommendation, ...result.alternatives.map((x) => x.destination)], (id) => DEFECTS.find((d) => d.id === id)?.label ?? id).slice(0, 3);
  return {
    title: it.title,
    kind: it.kind,
    expect: it.expect,
    from: it.from,
    ai: { brand: result.item.brand, model: result.item.model, category: result.item.category, colors: result.item.colors, pattern: result.item.pattern, marks: result.item.marks, tags: result.tags?.text?.slice(0, 6) },
    app: {
      brand: brand?.name ?? null,
      tier: brand?.tier ?? null,
      risk: brand?.risk ?? null,
      model: a.model?.label ?? null,
      lookBrands: look.brandCandidates.map((h) => h.brand.name),
      sameBrandCues: look.sameBrand.map((h) => h.word),
      otherBrandCues: look.otherBrand.map((h) => h.brand.name),
      colorCandidates: look.candidates.slice(0, 3).map((c) => c.model.label),
      era: a.era.summary,
      authRisk: a.auth.risk, authChecks: a.auth.checks.length,
      price: [a.min, a.max],
      proposals: props.map((p) => `${p.p.dest}:${p.p.id}`),
    },
  };
}

const todo = list.filter((it) => !done[it.title]).slice(0, LIMIT);
console.log(`list ${list.length} / done ${Object.keys(done).length} / this run ${todo.length}`);
let i = 0;
let ok = 0;
let fail = 0;
async function worker() {
  while (i < todo.length && !quotaHit) {
    const it = todo[i++];
    try {
      done[it.title] = await analyze(it);
      ok++;
    } catch (e) {
      fail++;
      const msg = (e as Error).message;
      // 一時的な失敗（混み合い・上限）は記録せず、次に回したときにもう一度試す
      if (!quotaHit && !/ai 50[03]|fetch failed/.test(msg)) done[it.title] = { title: it.title, kind: it.kind, expect: it.expect, from: it.from, error: msg };
      console.log('error', it.title, msg.slice(0, 160));
    }
    if ((ok + fail) % 10 === 0) {
      writeFileSync(OUT, JSON.stringify(done, null, 1));
      console.log(`progress ok ${ok} fail ${fail}`);
    }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
writeFileSync(OUT, JSON.stringify(done, null, 1));
console.log(`finished ok ${ok} fail ${fail}${quotaHit ? ' (stopped: AI quota)' : ''}`);
server.close();
