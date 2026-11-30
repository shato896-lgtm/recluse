// 出品文・譲る投稿文の下書き。Gemini は文章の生成だけに使う（画像生成はしない）。
// サーバーの /api/ai/analyze を経由し、APIキーはブラウザに置かない。
import { DESTINATIONS, reasonLabel } from '../../data/destinations';
import { getUserApiKey } from '../../lib/storage';
import type { AnalysisResult, DestinationId, Reason } from '../../types';
import type { AiMode } from './index';

function contextText(result: AnalysisResult, reason: Reason | null, selected: DestinationId) {
  const { item, condition, price } = result;
  return `【アプリの判定結果】
種類：${item.category}／ブランド：${item.brand ?? '不明'}／素材：${item.material ?? '不明'}／サイズ：${item.size ?? '不明'}／色：${item.color ?? '不明'}
着なくなった理由：${reason ? reasonLabel(reason) : '不明'}
状態：${condition.grade}（${condition.damages.join('、') || '目立つ傷みなし'}）
相場の目安：${price.min}〜${price.max}円
おすすめの行き先：${DESTINATIONS[result.recommendation].label}／いま見ている行き先：${DESTINATIONS[selected].label}
理由：${result.reasons.join(' ')}`;
}

// ---- 出品文・譲る投稿文をつくる（文章の生成だけ） ----

export type DraftKind = 'sell' | 'give';
export interface Draft {
  title: string;
  body: string;
  byAi: boolean;
}

const GRADE_WORD = { A: '未使用に近い', B: '目立った傷や汚れなし', C: 'やや傷や汚れあり', D: '傷や汚れあり' } as const;

/** AIを使わない下書き（デモ・失敗時） */
export function templateDraft(kind: DraftKind, result: AnalysisResult): Draft {
  const { item, condition } = result;
  const name = [item.brand, item.color, item.category].filter(Boolean).join(' ');
  const damages = condition.damages.length ? condition.damages.join('、') : '目立つ傷みはありません';
  const lines = [
    kind === 'sell' ? `${name}です。` : `${name}をお譲りします。`,
    '',
    `・サイズ：${item.size ?? '（タグで確認して記入）'}`,
    `・素材：${item.material ?? '（タグで確認して記入）'}`,
    `・状態：${GRADE_WORD[condition.grade]}（${damages}）`,
    '',
    '平置きでの実寸：着丈 ◯cm／身幅 ◯cm（測って記入）',
    kind === 'sell' ? '家庭で保管していたものです。中古品であることをご理解のうえご購入ください。' : '受け渡しは◯◯駅付近を希望します。サイズが合う方、大切に着ていただける方にお譲りしたいです。',
  ];
  return {
    title: (kind === 'sell' ? `${name} ${item.size ?? ''}` : `【無料】${name}`).trim().slice(0, 40),
    body: lines.join('\n'),
    byAi: false,
  };
}

const DRAFT_INSTRUCTION = `あなたはフリマアプリと地域の譲り合いサイトの投稿文を書くのが得意なアシスタントです。
判定結果と写真から、そのまま貼り付けて使える日本語の投稿文をつくります。

# ルール
- タイトルは40文字以内。ブランド・種類・色・サイズなど検索される言葉を入れる。
- 本文は、ひとこと紹介→箇条書き（サイズ・素材・色・状態）→傷みの正直な説明→実寸の記入欄（「着丈 ◯cm」のように◯で残す）→ひとこと、の順。
- 傷みは隠さず、写真で分かる範囲で具体的に書く。分からない項目は「タグで確認して記入」と書く。
- 真贋に触れない。「正規品」「本物」などの言葉を使わない。誇張しない。
- 価格や送料は本文に書かない。
- 譲る投稿では、受け渡し場所は「◯◯駅付近」のように◯で残す。`;

const DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '40文字以内のタイトル' },
    body: { type: 'string', description: '本文。段落や箇条書きは改行で区切る' },
  },
  required: ['title', 'body'],
};

export async function draftPost(kind: DraftKind, result: AnalysisResult, reason: Reason | null, photo: string | null | undefined, mode: AiMode): Promise<Draft> {
  if (mode !== 'gemini') {
    await new Promise((r) => setTimeout(r, 350));
    return templateDraft(kind, result);
  }
  const userKey = getUserApiKey();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (userKey) headers['x-user-gemini-key'] = userKey;

  const parts: object[] = [];
  if (photo) {
    const [meta, data] = photo.split(',');
    parts.push({ inlineData: { mimeType: meta.match(/data:(.*?);/)?.[1] ?? 'image/jpeg', data } });
  }
  parts.push({
    text: `${contextText(result, reason, kind)}\n\n${kind === 'sell' ? 'フリマアプリ（メルカリなど）の出品文' : '地域の譲り合いサイト（ジモティーなど）の「譲ります」投稿文'}をつくってください。`,
  });
  const once = async (useSchema = true): Promise<Draft> => {
    const promptParts = useSchema
      ? parts
      : [...parts, { text: `次の JSON Schema に従う JSON だけを出力:\n${JSON.stringify(DRAFT_SCHEMA)}` }];
    const generationConfig = useSchema
      ? { temperature: 0.4, responseMimeType: 'application/json', responseJsonSchema: DRAFT_SCHEMA }
      : { temperature: 0.4, responseMimeType: 'application/json' };
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        request: {
          systemInstruction: { parts: [{ text: DRAFT_INSTRUCTION }] },
          contents: [{ role: 'user', parts: promptParts }],
          generationConfig,
        },
      }),
    });
    if (res.status === 429) throw Object.assign(new Error('quota'), { quota: true });
    if (res.status === 400 && useSchema) throw Object.assign(new Error('schema fallback'), { schemaFallback: true });
    if (!res.ok) throw new Error(`文章をつくれませんでした（${res.status}）`);
    const json = await res.json();
    const text: string = (json?.candidates?.[0]?.content?.parts ?? [])
      .filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought)
      .map((p: { text: string }) => p.text)
      .join('');
    const raw = text.match(/\{[\s\S]*\}/)?.[0] ?? text;
    const parsed = JSON.parse(raw) as { title?: string; body?: string };
    if (!parsed.title || !parsed.body) throw new Error('文章をつくれませんでした');
    // 「\n」が文字のまま返ることがあるので改行に直す
    const fix = (s: string) => s.replace(/\\n/g, '\n').trim();
    return { title: fix(parsed.title).replace(/\n/g, ' ').slice(0, 40), body: fix(parsed.body), byAi: true };
  };
  try {
    return await once(true);
  } catch (e) {
    if ((e as { schemaFallback?: boolean }).schemaFallback) {
      try {
        return await once(false);
      } catch {
        return templateDraft(kind, result);
      }
    }
    // トークン上限（429）や通信エラー時は、エラーにせずデータベースの判定結果から組み立てた定型文へ自動切り替え
    return templateDraft(kind, result);
  }
}
