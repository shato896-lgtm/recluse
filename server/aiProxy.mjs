// Gemini API へのサーバー側中継（RECLUSE）。
// - APIキーはサーバーの環境変数 GEMINI_API_KEY にだけ置き、ブラウザには一切渡さない（利用者はキー入力不要）
// - 用途は「服の写真の分析」と「文章（JSON）の生成」だけ。画像生成は受け付けない
//
//   GET  /api/ai/status   → { available }
//   POST /api/ai/analyze  → body: { request: <generateContent の本文> }

const GLA_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const VERTEX_BASE = 'https://aiplatform.googleapis.com/v1/publishers/google/models';
const MAX_BODY = 15 * 1024 * 1024; // 写真3枚を想定

/** 画像生成や外部ツールにつながる指定が入っていないかを確認し、文章出力だけに固定する */
function sanitize(request) {
  if (!request || typeof request !== 'object' || !Array.isArray(request.contents)) return null;
  const gc = { ...(request.generationConfig || {}) };
  delete gc.responseModalities; // IMAGE 出力を要求させない
  delete gc.imageConfig;
  delete gc.speechConfig;
  if (gc.responseMimeType && gc.responseMimeType !== 'application/json' && gc.responseMimeType !== 'text/plain') delete gc.responseMimeType;
  gc.responseModalities = ['TEXT'];
  return {
    contents: request.contents,
    systemInstruction: request.systemInstruction,
    generationConfig: gc,
  };
}

export function createAiProxy(env = process.env) {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  const primaryModel = (env.GEMINI_MODEL || 'gemini-3.6-flash').trim();
  const fallbackModels = [...new Set([primaryModel, 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'])];
  const windowMs = Number(env.AI_RATE_WINDOW_MS || 10 * 60 * 1000);
  const maxHits = Number(env.AI_RATE_MAX || 40);
  const hits = new Map();

  const send = (res, status, obj) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(obj));
  };

  const limited = (ip) => {
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    return list.length > maxHits;
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY) {
          reject(Object.assign(new Error('too large'), { status: 413 }));
          req.destroy();
        } else chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });

  return async function aiProxy(req, res, next) {
    const path = (req.url || '').split('?')[0];
    if (!path.startsWith('/api/ai/')) return next ? next() : send(res, 404, { error: { message: 'not found' } });

    if (path === '/api/ai/status' && req.method === 'GET') return send(res, 200, { available: !!apiKey });

    if (path === '/api/ai/analyze' && req.method === 'POST') {
      const userKey = (req.headers['x-user-gemini-key'] || '').toString().trim();
      const activeKey = userKey || apiKey;
      if (!activeKey) return send(res, 503, { error: { message: 'サーバーにAIが設定されていません' } });
      const ip = (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
      // ユーザー自身のAPIキーを使う場合はサーバー共有枠のレート制限対象外にする
      if (!userKey && limited(ip)) return send(res, 429, { error: { message: '短時間に使いすぎです。少し待ってから試してください' } });
      let payload;
      try {
        payload = JSON.parse(await readBody(req));
      } catch (e) {
        return send(res, e.status || 400, { error: { message: e.status === 413 ? '写真が大きすぎます' : '不正なリクエストです' } });
      }
      const request = sanitize(payload?.request);
      if (!request) return send(res, 400, { error: { message: '不正なリクエストです' } });
      try {
        const callModel = async (m, reqBody, timeoutMs = 45000) => {
          const r = await fetch(`${GLA_BASE}/${m}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': activeKey },
            body: JSON.stringify(reqBody),
            signal: AbortSignal.timeout(timeoutMs),
          });
          // 万が一 GLA で 401/403 かつ AQ. キー（Vertex 専用キー）の場合のみ Vertex Express も試行
          if ((r.status === 401 || r.status === 403) && activeKey.startsWith('AQ.')) {
            const vr = await fetch(`${VERTEX_BASE}/${m}:generateContent?key=${encodeURIComponent(activeKey)}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(reqBody),
              signal: AbortSignal.timeout(timeoutMs),
            });
            if (vr.ok) return vr;
          }
          return r;
        };

        let upstream = await callModel(primaryModel, request, 45000);

        // クォータ上限（429）や一時的な高負荷（503）・モデル非対応（404）時は予備モデルへ自動ローテーション
        if (upstream.status === 429 || upstream.status === 503 || upstream.status === 404) {
          for (const fm of fallbackModels.slice(1)) {
            const cand = await callModel(fm, request, 45000);
            upstream = cand;
            if (cand.ok || (cand.status !== 429 && cand.status !== 503 && cand.status !== 404)) break;
          }
        }

        const json = await upstream.json().catch(() => ({}));
        // 念のため、文章以外（画像など）の出力はブラウザに返さない
        for (const c of json?.candidates ?? []) {
          if (c?.content?.parts) c.content.parts = c.content.parts.filter((p) => typeof p.text === 'string');
        }
        return send(res, upstream.status, json);
      } catch {
        return send(res, 502, { error: { message: 'Gemini API に接続できませんでした' } });
      }
    }

    return send(res, 404, { error: { message: 'not found' } });
  };
}
