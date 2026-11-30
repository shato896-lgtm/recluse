// RECLUSE COLUMN（記事）。イメージボード：REMAKE・REPAIR・REUSE・REDUCE の重なったカード → 記事の一覧 → 記事（COLUMN No.◯）
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { BrandLibrary, ConditionGuide } from '../components/Appraisal';
import { Illust, illustUrl, type IllustName } from '../components/Illust';
import { ExtLink } from '../components/Layout';
import { GUIDES, KIND_LABEL, type Guide, type GuideKind } from '../data/guides';
import { SERVICES } from '../data/services';
import { brandTotal, useDbStatus } from '../lib/brandDb';

export type GuidesTab = 'articles' | 'brands' | 'condition';
type Cat = 'remake' | 'repair' | 'reuse' | 'reduce';

const CATS: Record<Cat, { en: string; ja: string; kinds: GuideKind[]; color: string; art: IllustName }> = {
  remake: { en: 'REMAKE', ja: '作り替える', kinds: ['remake'], color: 'var(--pink)', art: 'clothes' },
  repair: { en: 'REPAIR', ja: '直す・手入れする', kinds: ['repair', 'care'], color: 'var(--mint)', art: 'capHands' },
  reuse: { en: 'REUSE', ja: '売る・譲る', kinds: ['sell', 'give'], color: 'var(--butter)', art: 'sharing' },
  reduce: { en: 'REDUCE', ja: '長く着る・知る', kinds: ['learn'], color: 'var(--lilac)', art: 'peopleDesk' },
};
const CAT_ORDER: Cat[] = ['remake', 'repair', 'reuse', 'reduce'];
const catOf = (g: Guide): Cat => CAT_ORDER.find((c) => CATS[c].kinds.includes(g.kind)) ?? 'reduce';
/** 記事の通し番号（COLUMN No.◯） */
const NO = new Map(GUIDES.map((g, i) => [g.id, i + 1]));
const no = (g: Guide) => String(NO.get(g.id) ?? 0).padStart(2, '0');

/** よくある悩み → 記事の solves と照合するキーワード */
const TROUBLES: { label: string; words: string[] }[] = [
  { label: '穴・破れ', words: ['穴', '破れ', 'すり切れ', '虫食い'] },
  { label: 'シミ・黄ばみ', words: ['シミ', '黄ばみ', '汗ジミ', '汚れ'] },
  { label: '毛玉', words: ['毛玉', '毛羽立ち'] },
  { label: '色あせ', words: ['色あせ', '日焼け', 'くすみ'] },
  { label: 'ほつれ・ボタン', words: ['ほつれ', 'ボタン', 'ほどけ', '裾', '縫い目'] },
  { label: 'サイズ・縮み', words: ['サイズ', '縮み', '丈', 'ゴム', 'ゆるい'] },
];

export function Guides({ tab, onTab }: { tab: GuidesTab; onTab: (t: GuidesTab) => void }) {
  const [cat, setCat] = useState<Cat | null>(null);
  const [open, setOpen] = useState<Guide | null>(null);
  const [q, setQ] = useState('');
  const db = useDbStatus();

  if (tab !== 'articles')
    return (
      <div className="screen">
        <div className="sheet">
          <button className="back-link" onClick={() => onTab('articles')}>
            <ChevronLeft size={18} />
            コラムに戻る
          </button>
          {tab === 'brands' ? <BrandLibrary /> : <ConditionGuide />}
        </div>
      </div>
    );

  if (open)
    return (
      <div className="screen">
        <div className="sheet">
          <Column g={open} onClose={() => setOpen(null)} />
        </div>
      </div>
    );

  const query = q.trim();
  const found = query ? GUIDES.filter((g) => [g.title, g.summary, ...g.solves, ...g.tools, ...g.steps].some((t) => t.includes(query))) : null;

  return (
    <div className="screen column">
      <div className="col-hero">
        <img className="col-hero-art" src={illustUrl('floating')} alt="" />
        <h1 className="syne col-hero-title">
          RECLUSE
          <br />
          COLUMN
        </h1>
        <p className="col-hero-sub">服の手放し方・活かし方 {GUIDES.length}本</p>
      </div>
      <label className="search-pill col-search">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="例：シミ、ジーンズ、梱包、寄付" aria-label="コラムを検索" />
        {q ? (
          <button className="icon-btn small" onClick={() => setQ('')} aria-label="検索語を消す">
            <X size={15} />
          </button>
        ) : (
          <Search size={22} />
        )}
      </label>

      {found ? (
        <div className="sheet">
          <ColumnList list={found} onOpen={setOpen} empty="見つかりませんでした。ほかの言葉で探してみてください。" />
        </div>
      ) : cat ? (
        <div className="sheet">
          <CategoryView cat={cat} onBack={() => setCat(null)} onOpen={setOpen} />
        </div>
      ) : (
        <>
          <div className="col-stack">
            {CAT_ORDER.map((c) => {
              const list = GUIDES.filter((g) => catOf(g) === c);
              return (
                <button key={c} className="card w-card cat-card" onClick={() => setCat(c)}>
                  <span className="cat-top">
                    <Illust name={CATS[c].art} className="cat-art" blend={false} />
                    <ChevronRight size={26} className="cat-chev" />
                  </span>
                  <span className="cat-bottom">
                    <span className="syne cat-word">{CATS[c].en}</span>
                    <span className="cat-lines">
                      <b>{CATS[c].ja}・{list.length}本</b>
                      {list.slice(0, 3).map((g) => (
                        <small key={g.id}>{g.title}</small>
                      ))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <button className="card w-card more-link" onClick={() => onTab('brands')}>
            <span>
              <strong>ブランドの相場と真贋 {brandTotal(db).toLocaleString()}ブランド</strong>
              <small>定価帯・再販率・人気モデル・見分けるポイント</small>
            </span>
            <span className="list-chev">
              <ChevronRight size={18} />
            </span>
          </button>
          <button className="card w-card more-link" onClick={() => onTab('condition')}>
            <span>
              <strong>状態の基準（A〜D）</strong>
              <small>傷みごとの直し方・出品のときの書き方</small>
            </span>
            <span className="list-chev">
              <ChevronRight size={18} />
            </span>
          </button>
        </>
      )}
    </div>
  );
}

function CategoryView({ cat, onBack, onOpen }: { cat: Cat; onBack: () => void; onOpen: (g: Guide) => void }) {
  const [trouble, setTrouble] = useState<string | null>(null);
  const handsOn = cat === 'remake' || cat === 'repair';
  const list = useMemo(() => {
    const words = TROUBLES.find((t) => t.label === trouble)?.words;
    return GUIDES.filter((g) => catOf(g) === cat && (!words || g.solves.some((s) => words.some((w) => s.includes(w) || w.includes(s)))));
  }, [cat, trouble]);
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ChevronLeft size={18} />
        コラムのトップ
      </button>
      <div className="col-band" style={{ background: CATS[cat].color }}>
        <span className="hand lg">{CATS[cat].en}</span>
        <span>{CATS[cat].ja}</span>
      </div>
      {handsOn && (
        <div className="chip-row scroll">
          {TROUBLES.map((t) => (
            <button key={t.label} className={`chip ${trouble === t.label ? 'active' : ''}`} onClick={() => setTrouble(trouble === t.label ? null : t.label)}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      <ColumnList list={list} onOpen={onOpen} empty="この悩みのコラムはまだありません。" />
    </>
  );
}

function ColumnList({ list, onOpen, empty }: { list: Guide[]; onOpen: (g: Guide) => void; empty: string }) {
  if (!list.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="col-list">
      {list.map((g) => (
        <li key={g.id}>
          <button onClick={() => onOpen(g)}>
            <span className="col-no">COLUMN No.{no(g)}</span>
            <b>{g.title}</b>
            <small>{g.summary}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** 記事（イメージボード：COLUMN No.◯・見出し・イラスト・本文・LEARN MORE） */
function Column({ g, onClose }: { g: Guide; onClose: () => void }) {
  const c = catOf(g);
  const howTo = g.kind === 'repair' || g.kind === 'remake' || g.kind === 'care';
  const services = (g.services ?? []).map((id) => SERVICES.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s);
  return (
    <article className="screen column-page">
      <div className="column-top">
        <span className="hand sm">RECLUSE COLUMN</span>
        <button className="pill-btn" onClick={onClose}>
          とじる
        </button>
      </div>
      <p className="col-no">
        COLUMN No.{no(g)}・{KIND_LABEL[g.kind]}
      </p>
      <h1 className="column-title">{g.title}</h1>
      <div className="column-art" style={{ background: CATS[c].color }}>
        <Illust name={CATS[c].art} className="column-illust" ratio={16 / 10} />
      </div>
      <p className="column-lead">{g.summary}</p>
      {(g.difficulty || g.minutes || g.noSew) && (
        <p className="column-meta">
          {g.difficulty && <span className="pill">難しさ {g.difficulty}</span>}
          {g.minutes && <span className="pill">約{g.minutes}分</span>}
          {g.noSew && <span className="pill">縫わない</span>}
        </p>
      )}
      {g.tools.length > 0 && (
        <p className="fine">
          <b>{howTo ? '使うもの' : 'あると便利'}：</b>
          {g.tools.join('・')}
        </p>
      )}
      <ul className="dot-list">
        {g.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      {g.tips?.length ? (
        <div className="column-tips">
          {g.tips.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </div>
      ) : null}
      {services.length > 0 && (
        <div className="link-list">
          {services.map((s) => (
            <ExtLink key={s.id} href={s.url} small>
              {s.name}
            </ExtLink>
          ))}
        </div>
      )}
      {g.refs.length > 0 && (
        <div className="learn-more">
          <a href={g.refs[0].url} target="_blank" rel="noopener noreferrer" className="learn-more-main">
            <span className="learn-dot" />
            <span className="hand sm">LEARN MORE</span>
            <small>{g.refs[0].label}</small>
          </a>
          {g.refs.slice(1).map((r) => (
            <ExtLink key={r.url} href={r.url} small>
              {r.label}
            </ExtLink>
          ))}
        </div>
      )}
    </article>
  );
}
