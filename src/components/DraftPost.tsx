import { useState } from 'react';
import { Copy, Check, FileText, RotateCcw } from 'lucide-react';
import { draftPost, templateDraft, type Draft, type DraftKind } from '../services/analysis/draft';
import type { AiMode } from '../services/analysis';
import type { AnalysisResult, Reason } from '../types';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn-small btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          /* コピーできない環境では選択して手でコピー */
        }
      }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
      {done ? 'コピーしました' : label}
    </button>
  );
}

/** 出品文（売る）・譲る投稿文（譲る）の下書きをつくってコピーする */
export function DraftPost({ kind, result, reason, photo, mode }: { kind: DraftKind; result: AnalysisResult; reason: Reason | null; photo?: string | null; mode: AiMode }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const make = async () => {
    setBusy(true);
    setNote(null);
    try {
      setDraft(await draftPost(kind, result, reason, photo, mode));
    } catch (e) {
      setDraft(templateDraft(kind, result));
      const busy = (e as { busy?: boolean }).busy;
      setNote(
        busy
          ? 'AIが混み合っているため、ひな形を表示しています。少し待ってから「つくり直す」でもう一度ためせます。'
          : 'AIでつくれなかったため、ひな形を表示しています。「つくり直す」でもう一度ためせます。',
      );
    } finally {
      setBusy(false);
    }
  };

  const what = kind === 'sell' ? '出品文' : '譲る投稿文';
  return (
    <div className="draft">
      {!draft ? (
        <button className="btn-secondary" onClick={make} disabled={busy}>
          <FileText size={18} />
          {busy ? 'つくっています…' : `${what}をつくる`}
        </button>
      ) : (
        <>
          <label className="field">
            <span>タイトル</span>
            <input value={draft.title} maxLength={40} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="field">
            <span>本文</span>
            <textarea value={draft.body} rows={10} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </label>
          <div className="btn-row-small">
            <CopyButton text={draft.title} label="タイトルをコピー" />
            <CopyButton text={draft.body} label="本文をコピー" />
            <button className="btn-small btn-ghost" onClick={make} disabled={busy}>
              <RotateCcw size={14} />
              {busy ? 'つくっています…' : 'つくり直す'}
            </button>
          </div>
          <p className="fine">
            {note ?? (draft.byAi ? 'AIの下書きです。' : 'ひな形です。')}「◯」の部分は実際に測って書きかえてください。傷みは写真でも見せると、あとのトラブルを防げます。
          </p>
        </>
      )}
    </div>
  );
}
