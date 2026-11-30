import { useState } from 'react';
import { Camera, Check, ChevronLeft, ChevronRight, CircleCheck, Eye, Trash2, Undo2 } from 'lucide-react';
import { DestRing } from '../components/Board';
import { Illust, illustUrl } from '../components/Illust';
import { ExtLink, Section, yen } from '../components/Layout';
import { PlanButton } from '../components/PlanSheet';
import { DESTINATIONS, DESTINATION_ORDER } from '../data/destinations';
import type { HistoryEntry } from '../types';
import { planEvent } from './Done';

/** 環境省「サステナブルファッション」：服1着あたり（原材料調達〜製造）の概算 */
const PER_GARMENT = { co2Kg: 25.5, waterL: 2300 };
const ENV_SOURCE = 'https://www.env.go.jp/policy/sustainable_fashion/about/';

/** PLAN の棒の名前（英語の見出し） */
const PLAN_LABEL: Record<string, string> = { sell: 'SELL', repair: 'REPAIR', remake: 'REMAKE', give: 'GIVE', collect: 'RECYCLE' };

/** 3つの丸：売れた金額・服をつくるのにかかったCO2と水（目安） */
function Bubbles({ count, sales }: { count: number; sales: number }) {
  const co2 = count * PER_GARMENT.co2Kg;
  const water = count * PER_GARMENT.waterL;
  return (
    <section className="card w-card bubbles-card">
      <div className="bubbles">
        <span className="bubble" style={{ background: 'var(--lime)' }}>
          <b>{sales >= 10000 ? `${(sales / 10000).toFixed(1)}万` : sales.toLocaleString()}</b>
          <small>円・売れた</small>
        </span>
        <span className="bubble" style={{ background: 'var(--mint)' }}>
          <b>{co2 >= 1000 ? (co2 / 1000).toFixed(1) : Math.round(co2)}</b>
          <small>{co2 >= 1000 ? 't' : 'kg'}・CO2</small>
        </span>
        <span className="bubble" style={{ background: 'var(--sky)' }}>
          <b>{water >= 10000 ? (water / 1000).toFixed(0) : water.toLocaleString()}</b>
          <small>{water >= 10000 ? '㎥' : 'L'}・水</small>
        </span>
      </div>
      <p className="fine">
        CO2と水は、服を1着つくるのにかかる量（CO2 約{PER_GARMENT.co2Kg}kg・水 約{PER_GARMENT.waterL.toLocaleString()}L）に、行き先を決めた{count}着を掛けた目安です。実際に減らせた量ではありません。
      </p>
      <ExtLink href={ENV_SOURCE} small>
        出典：環境省 サステナブルファッション
      </ExtLink>
    </section>
  );
}

/** MEMORY：手放した服を、重なった写真のカードで振り返る */
function Memory({ history, onBack }: { history: HistoryEntry[]; onBack: () => void }) {
  const list = [...history].reverse();
  const [i, setI] = useState(0);
  const at = (k: number) => list[(i + k) % list.length];
  const numberOf = (h: HistoryEntry) => String(history.indexOf(h) + 1).padStart(3, '0');
  return (
    <div className="screen memory">
      <button className="back-link on-grad" onClick={onBack}>
        <ChevronLeft size={18} />
        記録に戻る
      </button>
      <h1 className="syne page-head">MEMORY</h1>
      <p className="on-grad fine">手放した服 {history.length}着</p>
      {list.length === 0 ? (
        <div className="card empty">
          <p className="muted">まだ写真がありません。服を撮って行き先を決めると、ここに並びます。</p>
        </div>
      ) : (
        <>
          <div className="photo-stack">
            {[3, 2, 1, 0]
              .filter((k) => k < list.length)
              .map((k) => {
                const h = at(k);
                const m = DESTINATIONS[h.destination];
                return (
                  <button key={`${h.id}-${k}`} className={`polaroid p${k}`} onClick={() => setI((i + 1) % list.length)} aria-label="次の写真" tabIndex={k === 0 ? 0 : -1}>
                    <span className="polaroid-photo" style={{ background: m.soft }}>
                      {h.thumb ? <img src={h.thumb} alt="" /> : <m.Icon size={42} />}
                    </span>
                    <span className="polaroid-foot">
                      <b>#{numberOf(h)}</b>
                      <small>
                        {h.category}を{m.label}・{new Date(h.date).toLocaleDateString('ja-JP')}
                      </small>
                    </span>
                  </button>
                );
              })}
          </div>
          <div className="memory-nav">
            <button className="icon-btn round" onClick={() => setI((i - 1 + list.length) % list.length)} aria-label="前の写真">
              <ChevronLeft size={20} />
            </button>
            <span className="fine">
              {i + 1} / {list.length}
            </span>
            <button className="icon-btn round" onClick={() => setI((i + 1) % list.length)} aria-label="次の写真">
              <ChevronRight size={20} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function SoldInput({ entry, onSave, onCancel }: { entry: HistoryEntry; onSave: (n: number) => void; onCancel: () => void }) {
  const [v, setV] = useState(entry.expectedNet && entry.expectedNet > 0 ? String(entry.expectedNet) : '');
  return (
    <div className="sold-input">
      <label>
        手取り金額
        <input type="number" inputMode="numeric" min={0} value={v} onChange={(e) => setV(e.target.value)} autoFocus />円
      </label>
      <button className="btn-small" onClick={() => onSave(Math.max(0, Number(v) || 0))}>
        保存
      </button>
      <button className="btn-small btn-ghost" onClick={onCancel}>
        戻る
      </button>
    </div>
  );
}

export function MyPage({
  history,
  onUpdate,
  onRemove,
  onClear,
  onStart,
  onOpen,
}: {
  history: HistoryEntry[];
  onUpdate: (id: string, patch: Partial<HistoryEntry>) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onStart: () => void;
  onOpen: (h: HistoryEntry) => void;
}) {
  const [selling, setSelling] = useState<string | null>(null);
  const [memory, setMemory] = useState(false);
  const count = history.length;
  const kg = history.reduce((s, h) => s + h.weightKg, 0);
  const done = history.filter((h) => h.status === 'done');
  const todo = history.filter((h) => h.status === 'todo');
  const sales = history.reduce((s, h) => s + (h.soldPrice ?? 0), 0);
  const byDest = DESTINATION_ORDER.map((d) => ({ d, n: history.filter((h) => h.destination === d).length }));
  const maxN = Math.max(1, ...byDest.map((x) => x.n));

  const complete = (h: HistoryEntry, soldPrice?: number) => {
    onUpdate(h.id, { status: 'done', doneAt: new Date().toISOString(), soldPrice });
    setSelling(null);
  };

  if (memory) return <Memory history={history} onBack={() => setMemory(false)} />;

  const row = (h: HistoryEntry) => {
    const m = DESTINATIONS[h.destination];
    return (
      <li key={h.id}>
        <div className="history-row">
          {h.thumb ? <img src={h.thumb} alt="" /> : <span className="history-ph"><m.Icon size={20} /></span>}
          <div>
            <p>
              {h.category}
              {h.brand && <span className="muted"> / {h.brand}</span>}
            </p>
            <p className="fine">
              {new Date(h.date).toLocaleDateString('ja-JP')}・{h.weightKg.toFixed(2)}kg（目安）
              {h.soldPrice !== undefined && `・売上 ${yen(h.soldPrice)}`}
            </p>
          </div>
          <span className="dest-tag" style={{ background: m.soft }}>
            <m.Icon size={12} />
            {m.label}
          </span>
        </div>
        {selling === h.id ? (
          <SoldInput entry={h} onSave={(n) => complete(h, n)} onCancel={() => setSelling(null)} />
        ) : (
          <div className="history-actions">
            {h.status === 'todo' ? (
              h.destination === 'sell' ? (
                <button className="btn-small" onClick={() => setSelling(h.id)}>
                  <Check size={14} />
                  売れた
                </button>
              ) : (
                <button className="btn-small" onClick={() => complete(h)}>
                  <Check size={14} />
                  完了
                </button>
              )
            ) : (
              <button className="btn-small btn-ghost" onClick={() => onUpdate(h.id, { status: 'todo', doneAt: undefined, soldPrice: undefined })}>
                <Undo2 size={14} />
                未完了に戻す
              </button>
            )}
            {h.result && (
              <button className="btn-small btn-ghost" onClick={() => onOpen(h)}>
                <Eye size={14} />
                判定を見る
              </button>
            )}
            {h.status === 'todo' && <PlanButton event={planEvent(h)} />}
            <button className="icon-btn small" aria-label="この記録を消す" onClick={() => confirm('この記録を消しますか？') && onRemove(h.id)}>
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="screen">
      {/* 白い輪の中に地球と着数 */}
      <div className="log-ring">
        <DestRing parts={byDest.map(({ n }) => ({ value: n, color: '#ffffff' }))} size={250}>
          <Illust name="globe" className="log-globe" blend={false} />
          <span className="log-count">
            <b className="syne">{count}</b>
            <small>着</small>
          </span>
        </DestRing>
        <p className="on-grad center fine">
          {kg < 1 ? `${Math.round(kg * 1000)}g` : `${kg.toFixed(1)}kg`}・行動済み {done.length}着・やること {todo.length}着（重さは目安）
        </p>
      </div>

      {/* PLAN：行き先ごとの数（右から伸びる横の棒） */}
      <section className="log-plan">
        <h2 className="syne page-head">PLAN</h2>
        <ul className="hbars">
          {byDest.map(({ d, n }) => (
            <li key={d}>
              <span className="hbar-num syne">{n}</span>
              <span className="hbar-track">
                <span className="hbar-fill" style={{ width: `${Math.max(3, (n / maxN) * 100)}%` }} />
              </span>
              <span className="hbar-label syne">{PLAN_LABEL[d]}</span>
            </li>
          ))}
        </ul>
      </section>

      <Bubbles count={count} sales={sales} />

      <button className="card w-card memory-card" onClick={() => setMemory(true)} style={{ backgroundImage: `url(${illustUrl('blob')})` }}>
        <span>
          <span className="syne lg">MEMORY</span>
          <small>手放した服を写真で振り返る</small>
        </span>
        <span className="memory-thumbs">
          {[...history]
            .reverse()
            .slice(0, 3)
            .map((h) => (h.thumb ? <img key={h.id} src={h.thumb} alt="" /> : <span key={h.id} className="memory-ph" style={{ background: DESTINATIONS[h.destination].soft }} />))}
        </span>
        <ChevronRight size={20} />
      </button>

      <div className="sheet">
      {count === 0 ? (
        <div className="card empty">
          <p className="muted">まだ記録がありません</p>
          <button className="btn-secondary" onClick={onStart}>
            <Camera size={18} />
            服を撮る
          </button>
        </div>
      ) : (
        <>
          {todo.length > 0 && (
            <Section title={`やること ${todo.length}件`}>
              <ul className="history">{[...todo].reverse().map(row)}</ul>
            </Section>
          )}
          {done.length > 0 && (
            <Section title={`行動済み ${done.length}件`} Icon={CircleCheck}>
              <ul className="history">{[...done].reverse().map(row)}</ul>
            </Section>
          )}
          <button className="link-btn center-btn" onClick={() => confirm('記録をすべて消しますか？') && onClear()}>
            記録をすべて消す
          </button>
        </>
      )}
      </div>
    </div>
  );
}
