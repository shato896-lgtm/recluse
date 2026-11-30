// Gemini プロバイダ。用途は「送られた服の写真の分析」と「文章（JSON）の生成」だけ。画像生成は行わない。
// APIキーはアプリのサーバー（/api/ai/analyze）だけが持ち、ブラウザには一切置かない。
import type { AnalysisProvider } from './provider';
import { RESPONSE_SCHEMA, SYSTEM_INSTRUCTION, buildUserPrompt } from './prompt';
import { getUserApiKey } from '../../lib/storage';

export class GeminiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

function toInlinePart(dataUrl: string) {
  const [meta, data] = dataUrl.split(',');
  const mimeType = meta.match(/data:(.*?);/)?.[1] ?? 'image/jpeg';
  return { inlineData: { mimeType, data } };
}

async function callServer(request: unknown) {
  const userKey = getUserApiKey();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (userKey) headers['x-user-gemini-key'] = userKey;

  let res: Response;
  try {
    res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({ request }),
    });
  } catch {
    throw new GeminiError('通信できませんでした。ネットワークを確認してください', 0);
  }
  // 静的ホスティング等でサーバーAPIが無い場合でも、ユーザー自身のAPIキーがあればブラウザから直接呼び出す
  if ((res.status === 404 || res.status === 503) && userKey && !userKey.startsWith('AQ.')) {
    try {
      res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': userKey },
        body: JSON.stringify(request),
      });
    } catch {
      throw new GeminiError('Gemini API に接続できませんでした', 0);
    }
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json())?.error?.message ?? '';
    } catch {
      /* ignore */
    }
    if (res.status === 429 && /per day|PerDay|daily|quota/i.test(detail))
      throw new GeminiError('AIの利用上限（トークン上限）に達しました', 429);
    if (res.status === 429) throw new GeminiError('AIの利用上限またはアクセス集中に達しました', 429);
    if (res.status === 401 || res.status === 403 || /API key not valid|API_KEY_INVALID/i.test(detail))
      throw new GeminiError(userKey ? '設定された Gemini API キーが無効です' : 'サーバーの Gemini API キーが無効または期限切れです', res.status);
    if (res.status === 413) throw new GeminiError('写真が大きすぎます', 413);
    throw new GeminiError(`判定できませんでした（${res.status}）${detail ? `：${detail.slice(0, 120)}` : ''}`, res.status);
  }
  return res.json();
}

type Part = { text?: string; thought?: boolean };

function textOf(json: any): string {
  const parts: Part[] = json?.candidates?.[0]?.content?.parts ?? [];
  return parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('');
}

function parseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new GeminiError('AIの応答を読み取れませんでした。もう一度ためしてください');
  }
}

function attachSearchMeta(parsed: unknown): unknown {
  if (!parsed || typeof parsed !== 'object') return parsed;
  const obj = parsed as Record<string, unknown>;
  const queries = Array.isArray(obj.searchQueries)
    ? obj.searchQueries.filter((q: unknown): q is string => typeof q === 'string' && !!q.trim()).slice(0, 4)
    : [];
  const summary = typeof obj.searchSummary === 'string' ? obj.searchSummary.trim() : '';
  if (summary || queries.length) {
    obj.aiSearch = { summary, queries, sources: [] };
  }
  return obj;
}

export const geminiAnalysisProvider: AnalysisProvider = {
  name: 'gemini',
  async analyze({ photos, reason }) {
    const images = [photos.whole, photos.tag, photos.damage].filter((x): x is string => !!x);
    const parts = [...images.map(toInlinePart), { text: buildUserPrompt(reason, !!photos.tag, !!photos.damage) }];
    const base = { systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] } };
    const schemaPrompt = `次の JSON Schema に厳密に従う JSON オブジェクトのみを出力してください（前置きやコードブロック以外の説明文は不要）:\n${JSON.stringify(RESPONSE_SCHEMA)}`;

    // 構造化 JSON スキーマ指定モードで Gemini に写真を分析・推論（AIサーチ）させる
    try {
      const json = await callServer({
        ...base,
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: RESPONSE_SCHEMA, temperature: 0.3 },
      });
      return attachSearchMeta(parseJson(textOf(json)));
    } catch (e) {
      // スキーマ指定が受け付けられないモデル向け：スキーマを指示文に入れて再試行
      if (!(e instanceof GeminiError) || e.status !== 400) throw e;
      const json = await callServer({
        ...base,
        contents: [{ role: 'user', parts: [...parts, { text: schemaPrompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
      });
      return attachSearchMeta(parseJson(textOf(json)));
    }
  },
};

/** アプリのサーバーで AI 判定が使えるか */
export async function fetchServerStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/ai/status', { cache: 'no-store' });
    if (!res.ok) return false;
    return !!(await res.json())?.available;
  } catch {
    return false;
  }
}
