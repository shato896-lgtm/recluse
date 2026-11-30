
import { Database } from 'lucide-react';

export function Analyzing({ error, mode, onRetry, onManual }: { error: string | null; mode: 'gemini' | 'demo' | 'manual'; onRetry: () => void; onManual: () => void }) {
  return (
    <div className="screen analyzing">
      {!error && <span className="spinner" aria-hidden="true" />}
      {error ? (
        <>
          <p className="error center">判定できませんでした。{error}</p>
          <button className="btn-primary" onClick={onManual}>
            <Database size={18} />
            AIを使わずに判定する（自分で入力）
          </button>
          <button className="btn-secondary" onClick={onRetry}>
            もう一度ためす
          </button>
        </>
      ) : (
        <>
          <p className="hero-lead">{mode === 'gemini' ? 'AIサーチ × データサーチで診断中' : '分析しています（デモ）'}</p>
          <p className="muted center">写真のタグ・素材感・傷みをAIで読み取り、7,654ブランドの査定DB・傷み辞書・回収条件データと照合して一番いい方法を導いています</p>
          <button className="link-btn" onClick={onManual}>
            待たずに自分で入力して判定する
          </button>
        </>
      )}
    </div>
  );
}
