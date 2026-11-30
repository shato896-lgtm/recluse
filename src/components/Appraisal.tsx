import { Fragment, useEffect, useState } from 'react';
import {
  BadgeCheck, ChevronDown, ChevronUp, CircleAlert, CircleCheck, CircleHelp, History, Search, ShieldAlert, ShieldCheck, Tag, TriangleAlert, Wrench, X,
} from 'lucide-react';
import { ExtLink, Section, yen } from './Layout';
import { CommonsImage, Swatches } from './Look';
import { cuesOf } from '../lib/look';
import { mapsSearch } from '../data/config';
import { AUTH, AUTH_FOOTER, GENERAL_POINTS } from '../data/appraisal/authenticity';
import { DEFECTS, GRADE_GUIDE, type DefectGroup } from '../data/appraisal/conditions';
import { BRAND_ERA_CLUES } from '../data/appraisal/eras';
import { GRADE_MARKET, ORIGIN_LABEL, TIERS, TIER_MARKET, TIER_ORDER, type TierId } from '../data/appraisal/tiers';
import {
  BRAND_COUNT, PRODUCT_COUNT, eraRangeText, estimate, modelsOf, searchBrands, servicesFor, storeEstimate, tierCount,
  type Appraisal, type AuthResult, type Brand, type ConditionResult, type EraResult, type ModelInfo, type ServiceInfo,
} from '../lib/appraise';
import { searchUrl } from '../data/fleaVenues';
import { SOURCE_LABEL, addUserBrand, brandTotal, fetchProducts, removeUserBrand, searchDb, useDbStatus, userBrands } from '../lib/brandDb';
import type { GarmentCategory, Grade } from '../types';

const RISK = {
  H: { label: '偽物が多いブランド', cls: 'risk-h', Icon: ShieldAlert },
  M: { label: '偽物が出回ることがある', cls: 'risk-m', Icon: ShieldAlert },
  '': { label: '偽物は少なめ', cls: 'risk-l', Icon: ShieldCheck },
} as const;

const pct = (n: number) => `${Math.round(n * 100)}%`;
const times = (n: number) => `×${Math.round(n * 100) / 100}`;

function Toggle({ label, children, defaultOpen = false }: { label: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="toggle">
      <button className="toggle-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        {label}
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && <div className="toggle-body">{children}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ 相場（判定結果の中）

export function AppraisalBox({ a }: { a: Appraisal }) {
  const b = a.brand;
  return (
    <div className="appraisal">
      <div className="brand-line">
        <Tag size={15} />
        {b ? (
          <>
            <b>{b.name}</b>
            <span className="tier-chip">{a.tier?.label}</span>
            {b.origin && <span className="fine">{ORIGIN_LABEL[b.origin] ?? b.origin}</span>}
            {a.brandFrom === 'model' && <span className="fine">（モデル名・プリントの言葉から推定）</span>}
            {a.spelling && <span className="ng-badge">表記違い「{a.spelling.read}」</span>}
          </>
        ) : a.rawBrand ? (
          <span className="muted">「{a.rawBrand}」は未登録（ノーブランドの基準データで計算）</span>
        ) : (
          <span className="muted">ブランド表記なし（ノーブランドの基準データで計算）</span>
        )}
      </div>

      <p className="price-range">
        {yen(a.min)} 〜 {yen(a.max)}
      </p>
      <p className="fine">フリマアプリでの相場の目安（{a.marketGrade}）</p>
      {a.floor && <p className="verdict ng">フリマの最低価格（300円）付近です。売るより譲る・回収のほうが手間に見合うことが多いです。</p>}

      <div className="store-line">
        <span>お店の買取なら</span>
        <b>{a.store.text}</b>
      </div>

      {(a.model || a.hint) && (
        <ul className="plus-list">
          {a.model && (
            <li>
              <BadgeCheck size={15} />
              モデル「{a.model.label}」{a.model.mult !== 1 && <b>{times(a.model.mult)}</b>}
              {(a.model.years || a.model.code) && <span className="fine">　{[a.model.years, a.model.code ? `品番 ${a.model.code}` : null].filter(Boolean).join('・')}</span>}
              {a.model.note && <span className="fine">　{a.model.note}</span>}
            </li>
          )}
          {a.hint && (
            <li>
              <BadgeCheck size={15} />
              {a.hint.label}
              <b>{times(a.hint.mult)}</b>
              <span className="fine">　{a.hint.note}</span>
            </li>
          )}
        </ul>
      )}

      <Toggle label="計算の内訳を見る">
        <dl className="calc">
          <dt>定価の目安（{a.category}）</dt>
          <dd>{yen(a.newPrice)}</dd>
          <dt>フリマでの再販率{b ? `（${a.tier?.label}）` : ''}</dt>
          <dd>{pct(a.resale)}</dd>
          <dt>状態 {a.grade}</dt>
          <dd>{times(a.gradeMult)}</dd>
          <dt>季節{a.season.note ? `（${a.season.note}）` : ''}</dt>
          <dd>{times(a.season.mult)}</dd>
          {a.model && (
            <>
              <dt>人気モデル</dt>
              <dd>{times(a.model.mult)}</dd>
            </>
          )}
          {a.hint && (
            <>
              <dt>{a.hint.label}</dt>
              <dd>{times(a.hint.mult)}</dd>
            </>
          )}
          <dt>中央値</dt>
          <dd>
            <b>{yen(Math.max(0, a.center))}</b>
          </dd>
        </dl>
        <p className="fine">
          アプリに組み込んだ {BRAND_COUNT.toLocaleString()} ブランドの区分・定価帯・再販率、傷みの辞書、季節の傾向から計算した推定です（AIは価格を決めていません）。実際の売り切れ価格で必ず確かめてください。
        </p>
      </Toggle>

      {a.tier && <p className="tip">{a.tier.tip}</p>}
      <MarketLinks tier={a.brand?.tier ?? 'other'} />
    </div>
  );
}

/** 売れやすい場所（中古市場） */
function MarketLinks({ tier }: { tier: TierId }) {
  const m = TIER_MARKET[tier];
  if (!m) return null;
  return (
    <div className="market">
      <p className="fine">売れやすい場所：{m.channels.join('・')}</p>
      <div className="link-list">
        {m.shops.map((q) => (
          <a key={q} className="ext-link small" href={mapsSearch(q)} target="_blank" rel="noopener noreferrer">
            近くの{q.replace(/ (買取|回収|リサイクル)$/, '')}
          </a>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 状態（判定結果の中）

const GRADE_CLS: Record<Grade, string> = { A: 'g-a', B: 'g-b', C: 'g-c', D: 'g-d' };

export function ConditionHits({ c }: { c: ConditionResult }) {
  if (!c.hits.length) return <p className="muted">目立つ傷みは見つかりませんでした</p>;
  return (
    <ul className="hit-list">
      {c.hits.map((h) => (
        <li key={h.text}>
          <div className="hit-top">
            <span className={`grade-mini ${GRADE_CLS[h.grade]}`}>{h.grade}</span>
            <span>{h.text}</span>
            {h.defect && <span className="fine">（{h.defect.label}）</span>}
          </div>
          {h.defect && (h.defect.fix || h.defect.listing) && (
            <p className="fine hit-tip">
              {h.defect.fix && <>直す：{h.defect.fix}。</>}
              {h.defect.listing && <>出品時：{h.defect.listing}。</>}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ 真贋の確認

const CHECK_ICON = { ok: CircleCheck, warn: CircleAlert, unknown: CircleHelp } as const;

export function AuthSection({ auth, brand, spelling = null }: { auth: AuthResult; brand: Brand | null; spelling?: { read: string; official: string } | null }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  const R = RISK[auth.risk];
  const points = auth.info?.points ?? [];
  const toggle = (i: number) => {
    const s = new Set(done);
    if (s.has(i)) s.delete(i);
    else s.add(i);
    setDone(s);
  };
  return (
    <Section title="真贋の確認ポイント" Icon={ShieldCheck}>
      {spelling && (
        <p className="notice">
          <TriangleAlert size={16} />
          タグ・ロゴの表記「{spelling.read}」は、正式な表記「{spelling.official}」と違います。読み間違いのこともありますが、偽物・パロディ品によくある特徴です。写真の文字をもう一度確かめてください。
        </p>
      )}
      {brand && (
        <p className={`risk ${R.cls}`}>
          <R.Icon size={16} />
          {brand.name}：{R.label}
        </p>
      )}

      {auth.checks.length > 0 && (
        <>
          <p className="sub-title">タグから読み取れたこと</p>
          <ul className="auth-checks">
            {auth.checks.map((c) => {
              const I = CHECK_ICON[c.state];
              return (
                <li key={c.label} className={`c-${c.state}`}>
                  <I size={16} />
                  <div>
                    <b>{c.label}</b>
                    <p>{c.detail}</p>
                    {c.search && (
                      <a className="ext-link small" href={searchUrl(c.search)} target="_blank" rel="noopener noreferrer">
                        <Search size={12} />
                        調べる
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {points.length > 0 && (
        <>
          <p className="sub-title">{brand?.name} の確認ポイント（自分で確かめてチェック）</p>
          <ul className="self-check">
            {points.map((p, i) => (
              <li key={p.text}>
                <label>
                  <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} />
                  <span>
                    {p.text}
                    {p.official && <small className="official">公式の案内</small>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="fine">
            {done.size}/{points.length} 項目を確認。{done.size < points.length ? '確認できない項目があれば、売る前に鑑定を受けましょう。' : 'すべて確認できても、本物の証明にはなりません。'}
          </p>
        </>
      )}
      {auth.info?.copied && <p className="fine">偽物が多いと言われるモデル：{auth.info.copied.join('、')}</p>}
      {auth.info?.note && <p className="notice soft">{auth.info.note}</p>}

      <Toggle label={`どの服にも共通の確認ポイント（${GENERAL_POINTS.length}）`}>
        <ul className="dot-list">
          {GENERAL_POINTS.map((p) => (
            <li key={p.text}>{p.text}</li>
          ))}
        </ul>
      </Toggle>

      <div className="link-list">
        {auth.info?.official && (
          <ExtLink href={auth.info.official.url} small>
            {auth.info.official.label}
          </ExtLink>
        )}
        <a className="ext-link small" href={mapsSearch('ブランド買取 鑑定')} target="_blank" rel="noopener noreferrer">
          鑑定できる買取店を探す
        </a>
        {brand && (
          <a className="ext-link small" href={searchUrl(`${brand.name} 本物 見分け方`)} target="_blank" rel="noopener noreferrer">
            <Search size={12} />
            見分け方を調べる
          </a>
        )}
      </div>
      <p className="fine">{AUTH_FOOTER}</p>
    </Section>
  );
}

/** 真贋の確認を出すかどうか（高額・偽物が出回るブランド、タグが無いもの） */
export const needsAuth = (a: Appraisal) =>
  !!a.spelling ||
  a.condition.authImpact || (!!a.brand && (a.brand.risk !== '' || ['luxury', 'designer', 'street', 'outdoor'].includes(a.brand.tier)));

// ------------------------------------------------------------------ ブランド辞典

const TABLE_CATS: GarmentCategory[] = ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート'];

const TIER_SRC_TEXT: Record<NonNullable<Brand['tierSrc']>, string> = {
  curated: 'アプリで確認済みの区分・定価帯',
  parent: '親会社から推定した区分（定価帯は区分の標準値）',
  keyword: 'Wikipedia の分類名・説明から推定した区分（定価帯は区分の標準値）',
  default: '区分を推定できなかったため標準的な値',
  user: 'あなたが登録したブランド（区分・定価の目安はあなたの入力）',
};

function BrandFacts({ b }: { b: Brand }) {
  const wiki = b.wikiJa
    ? { label: 'Wikipedia（日本語）', url: `https://ja.wikipedia.org/wiki/${encodeURIComponent(b.wikiJa)}` }
    : b.wikiEn
      ? { label: 'Wikipedia（英語）', url: `https://en.wikipedia.org/wiki/${encodeURIComponent(b.wikiEn)}` }
      : null;
  const rows: [string, string][] = [];
  if (b.origin) rows.push(['国', ORIGIN_LABEL[b.origin] ?? b.origin]);
  if (b.founded) rows.push(['創業', `${b.founded}年`]);
  if (b.parent) rows.push(['親会社', b.parent]);
  if (!rows.length && !b.desc && !wiki && !b.website && !b.sources?.length && !b.logo) return null;
  return (
    <>
      {b.logo && <CommonsImage file={b.logo} alt={`${b.name} のロゴ`} className="brand-logo" />}
      {b.desc && <p className="muted">{b.desc}</p>}
      {rows.length > 0 && (
        <dl className="kv">
          {rows.map(([k, v]) => (
            <Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </Fragment>
          ))}
        </dl>
      )}
      <div className="link-list">
        {b.website && (
          <ExtLink href={b.website} small>
            公式サイト
          </ExtLink>
        )}
        {wiki && (
          <ExtLink href={wiki.url} small>
            {wiki.label}
          </ExtLink>
        )}
        {b.qid && (
          <ExtLink href={`https://www.wikidata.org/wiki/${b.qid}`} small>
            Wikidata
          </ExtLink>
        )}
      </div>
      {b.sources && b.sources.length > 0 && <p className="fine">出典：{b.sources.map((x) => SOURCE_LABEL[x] ?? x).join('・')}</p>}
    </>
  );
}

function BrandDetail({ b }: { b: Brand }) {
  const t = TIERS[b.tier];
  const local = modelsOf(b);
  // データベースの商品（Wikidata の商品など）も合わせる
  const [dbItems, setDbItems] = useState<ModelInfo[]>([]);
  useEffect(() => {
    let alive = true;
    fetchProducts(b.dbId).then((x) => alive && setDbItems(x));
    return () => {
      alive = false;
    };
  }, [b.dbId]);
  const models = [...local, ...dbItems.filter((p) => !local.some((m) => m.keys.includes(p.keys[0])))];
  const auth = AUTH[b.name];
  const R = RISK[b.risk];
  return (
    <div className="brand-detail">
      <BrandFacts b={b} />
      <p className="muted">{b.note ?? t.desc}</p>
      {b.aliases.length > 0 && <p className="fine">別の表記：{b.aliases.slice(0, 10).join('、')}</p>}
      {b.tierSrc && b.tierSrc !== 'curated' && <p className="notice soft">{TIER_SRC_TEXT[b.tierSrc]}。売る前に、このブランドの売り切れ価格を必ず確かめてください。</p>}
      <table className="price-table">
        <thead>
          <tr>
            <th>種類</th>
            <th>定価の目安</th>
            <th>フリマ（状態B）</th>
            <th>店頭買取</th>
          </tr>
        </thead>
        <tbody>
          {TABLE_CATS.map((c) => {
            const e = estimate(b, c, 'B', { month: 3 });
            const s = storeEstimate(b, e.center, false);
            return (
              <tr key={c}>
                <td>{c}</td>
                <td>{yen(e.newPrice)}</td>
                <td>
                  {yen(e.min)}〜{yen(e.max)}
                </td>
                <td>{s.max <= 100 ? '〜100円' : `${yen(s.min)}〜`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="fine">季節の補正なし・人気モデルの補正なしの目安。状態Aは約{GRADE_LABEL_MULT.A}、Cは約{GRADE_LABEL_MULT.C}、Dは約{GRADE_LABEL_MULT.D}。</p>
      <p className="tip">{t.tip}</p>
      <MarketLinks tier={b.tier} />
      {models.length > 0 && (
        <>
          <p className="sub-title">商品・アーカイブ（{models.length}）</p>
          <ProductList items={models} />
        </>
      )}
      {cuesOf(b).length > 0 && (
        <>
          <p className="sub-title">見た目の見分け方（ロゴ・柄・形）</p>
          <ul className="dot-list">
            {cuesOf(b).map((c) => (
              <li key={c.text}>
                {c.product ? `${c.product}：` : ''}
                {c.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {(BRAND_ERA_CLUES[b.name] ?? []).length > 0 && (
        <>
          <p className="sub-title">年代の見分け方</p>
          <ul className="dot-list">
            {BRAND_ERA_CLUES[b.name].map((c) => (
              <li key={c.id}>
                <b>{c.label}</b>：{eraRangeText(c.from, c.to)}　{c.note}
              </li>
            ))}
          </ul>
        </>
      )}
      <BrandServiceBrief b={b} />
      <p className={`risk ${R.cls}`}>
        <R.Icon size={15} />
        {b.curated === false && !b.risk ? '偽物の多さは未調査（公開データのブランド）' : R.label}
      </p>
      {auth && (
        <ul className="dot-list">
          {auth.points.map((p) => (
            <li key={p.text}>
              {p.text}
              {p.official && <small className="official">公式の案内</small>}
            </li>
          ))}
        </ul>
      )}
      <div className="link-list">
        {auth?.official && (
          <ExtLink href={auth.official.url} small>
            {auth.official.label}
          </ExtLink>
        )}
        <a className="ext-link small" href={`https://jp.mercari.com/search?keyword=${encodeURIComponent(b.name)}&status=sold_out`} target="_blank" rel="noopener noreferrer">
          メルカリの売り切れ価格
        </a>
        <a className="ext-link small" href={searchUrl(`${b.name} 買取 相場`)} target="_blank" rel="noopener noreferrer">
          <Search size={12} />
          買取相場を調べる
        </a>
      </div>
    </div>
  );
}

const GRADE_LABEL_MULT = { A: '1.35倍', C: '0.55倍', D: '0.25倍' };
const PAGE = 40;


/** データにないブランド（個人ブランドなど）を、この端末に登録する */
function UserBrandForm({ onChange }: { onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [aliases, setAliases] = useState('');
  const [tier, setTier] = useState<TierId>('other');
  const [p, setP] = useState('');
  const [note, setNote] = useState('');
  const mine = userBrands();
  return (
    <section className="card">
      <button className="toggle-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        データにないブランドを登録する（個人ブランドなど）{mine.length > 0 ? `・登録済み ${mine.length}` : ''}
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && (
        <div className="toggle-body">
          <p className="fine">登録したブランドはこの端末だけに保存され、判定のブランド照合と相場の計算に使われます。</p>
          <label className="field">
            <span>ブランド名</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="タグの表記どおり" />
          </label>
          <label className="field">
            <span>別の表記</span>
            <input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="カタカナなど（／で区切る）" />
          </label>
          <label className="field">
            <span>区分</span>
            <select value={tier} onChange={(e) => setTier(e.target.value as TierId)}>
              {TIER_ORDER.map((t) => (
                <option key={t} value={t}>
                  {TIERS[t].label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tシャツの定価</span>
            <input type="number" inputMode="numeric" min={0} value={p} onChange={(e) => setP(e.target.value)} placeholder={`標準 ${TIERS[tier].p}円`} />
          </label>
          <label className="field">
            <span>メモ</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="どんなブランドか（任意）" />
          </label>
          <button
            className="btn-secondary"
            disabled={!name.trim()}
            onClick={() => {
              addUserBrand({ name: name.trim(), aliases: aliases.split(/[／/]/).map((x) => x.trim()).filter(Boolean), tier, p: Number(p) || null, note: note.trim() });
              setName('');
              setAliases('');
              setP('');
              setNote('');
              onChange();
            }}
          >
            登録する
          </button>
          {mine.length > 0 && (
            <ul className="dot-list">
              {mine.map((b) => (
                <li key={b.id}>
                  {b.name}（{TIERS[b.tier].label}・T {yen(b.p)}）
                  <button
                    className="link-btn"
                    onClick={() => {
                      removeUserBrand(b.name);
                      onChange();
                    }}
                  >
                    削除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export function BrandLibrary() {
  const status = useDbStatus();
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<TierId | null>(null);
  const [items, setItems] = useState<Brand[]>(() => searchBrands('', null, PAGE));
  const [total, setTotal] = useState(BRAND_COUNT);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const useDb = !!status;
  const nq = q.trim().toLowerCase();
  // rev：登録・削除のたびに読み直す
  const mine = rev >= 0 ? userBrands().filter((b) => !nq || [b.name, ...b.aliases].some((x) => x.toLowerCase().includes(nq))).filter((b) => !tier || b.tier === tier) : [];

  // 検索（データベースがあればデータベース、無ければ内蔵データ）
  useEffect(() => {
    let alive = true;
    if (!useDb) {
      const all = searchBrands(q, tier, 5000);
      setTotal(all.length);
      setItems(all.slice(0, PAGE));
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchDb(q, tier, PAGE, 0);
      if (!alive) return;
      setLoading(false);
      if (r) {
        setItems(r.items);
        setTotal(r.total);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, tier, useDb]);

  const more = async () => {
    if (!useDb) {
      setItems(searchBrands(q, tier, 5000).slice(0, items.length + PAGE * 2));
      return;
    }
    setLoading(true);
    const r = await searchDb(q, tier, PAGE * 2, items.length);
    setLoading(false);
    if (r) setItems([...items, ...r.items]);
  };

  const count = (t: TierId) => (status ? status.tiers[t] ?? 0 : tierCount(t));
  const all = brandTotal(status);
  return (
    <>
      <div className="page-intro">
        <h2>ブランドの相場と真贋</h2>
        <p>
          {all.toLocaleString()}ブランド・{(status?.products ?? PRODUCT_COUNT).toLocaleString()}の商品とアーカイブを収録
          {status ? `（うちアプリで確認済み ${status.curated.toLocaleString()}。ほかは Wikipedia・Wikidata・OpenStreetMap などの公開データ）` : ''}
          。区分・定価帯・再販率・人気モデル・真贋の確認ポイントから、判定の相場を計算しています。
        </p>
      </div>
      <label className="search-box">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="例：ノースフェイス、beams、ギャルソン、Barbour" aria-label="ブランドを検索" />
        {q && (
          <button className="icon-btn small" onClick={() => setQ('')} aria-label="検索語を消す">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="chip-row scroll">
        <button className={`chip ${tier === null ? 'active' : ''}`} onClick={() => setTier(null)}>
          すべて {all.toLocaleString()}
        </button>
        {TIER_ORDER.filter((t) => count(t) > 0).map((t) => (
          <button key={t} className={`chip ${tier === t ? 'active' : ''}`} onClick={() => setTier(tier === t ? null : t)}>
            {TIERS[t].label} {count(t).toLocaleString()}
          </button>
        ))}
      </div>
      <p className="fine">
        {total.toLocaleString()}件{loading ? '（検索中…）' : ''}
      </p>
      <ul className="brand-list">
        {[...mine, ...items.filter((x) => !mine.some((m) => m.name === x.name))].map((b) => {
          const isOpen = open === b.id;
          const e = estimate(b, 'Tシャツ', 'B', { month: 3 });
          return (
            <li key={b.id} className={isOpen ? 'open' : ''}>
              <button className="brand-row" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen}>
                <span className="brand-name">
                  <b>{b.name}</b>
                  <small>{b.nameJa && b.nameJa !== b.name ? b.nameJa : b.aliases[0] ?? ''}</small>
                </span>
                <span className="brand-meta">
                  <span className="tier-chip">{TIERS[b.tier].label}</span>
                  {b.tierSrc === 'user' ? <span className="src-chip user">あなたが登録</span> : b.curated !== false ? <span className="src-chip ok">確認済み</span> : <span className="src-chip">公開データ</span>}
                  {b.risk && <ShieldAlert size={14} className={b.risk === 'H' ? 'risk-icon-h' : 'risk-icon-m'} aria-label={RISK[b.risk].label} />}
                  {b.origin && <span className="fine">{ORIGIN_LABEL[b.origin] ?? b.origin}</span>}
                  <span className="fine">T {yen(e.min)}〜</span>
                </span>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {isOpen && <BrandDetail b={b} />}
            </li>
          );
        })}
      </ul>
      {items.length < total && (
        <button className="btn-secondary" onClick={more} disabled={loading}>
          さらに表示（残り{(total - items.length).toLocaleString()}件）
        </button>
      )}
      <UserBrandForm onChange={() => setRev((x) => x + 1)} />
      <p className="fine">
        「確認済み」はアプリで区分・定価帯を調べたブランド、「公開データ」は Wikipedia・Wikidata・OpenStreetMap（Name Suggestion Index）などから取り込んだブランドです。定価帯・再販率は推定値なので、売る前に売り切れ価格で確かめてください。
      </p>
    </>
  );
}


// ------------------------------------------------------------------ 年代の手がかり

const ERA_SRC = { general: 'タグの手がかり', brand: 'このブランドの手がかり', product: 'モデルの時期' } as const;

export function EraSection({ era, brand }: { era: EraResult; brand: Brand | null }) {
  const known = brand ? BRAND_ERA_CLUES[brand.name] ?? [] : [];
  if (!era.hits.length && !known.length) return null;
  return (
    <Section title="年代の手がかり" Icon={History}>
      {era.summary ? (
        <p className="era-summary">
          <b>{era.summary}</b>の可能性
        </p>
      ) : era.conflict ? (
        <p className="notice soft">手がかり同士が食い違っています（復刻品・タグの付け替えの可能性も）。下の内容を見比べてください。</p>
      ) : (
        !era.hits.length && <p className="muted">タグ（洗濯表示・RN番号・製造国）や袖・裾の縫い目を撮ると、年代の手がかりが分かります。</p>
      )}
      {era.hits.length > 0 && (
        <ul className="era-list">
          {era.hits.map((h) => (
            <li key={h.clue.id}>
              <div className="hit-top">
                <span className={`era-chip ${h.clue.strong ? 'strong' : ''}`}>{eraRangeText(h.clue.from, h.clue.to) || '手がかり'}</span>
                <b>{h.clue.label}</b>
                <span className="fine">{ERA_SRC[h.source]}</span>
              </div>
              {h.clue.note && <p className="fine hit-tip">{h.clue.note}</p>}
            </li>
          ))}
        </ul>
      )}
      {known.length > 0 && (
        <Toggle label={`${brand!.name} の年代の見分け方（${known.length}）`}>
          <ul className="dot-list">
            {known.map((c) => (
              <li key={c.id}>
                <b>{c.label}</b>：{eraRangeText(c.from, c.to)}　{c.note}
              </li>
            ))}
          </ul>
        </Toggle>
      )}
      <p className="fine">年代は資料によって数年ずれます。復刻品や、タグだけ古いものもあるため目安として見てください。</p>
    </Section>
  );
}

// ------------------------------------------------------------------ 修理・下取り・リメイク

export function ServicesSection({ s, brand }: { s: ServiceInfo; brand: Brand | null }) {
  if (!s.brand && !s.general.length && !s.remake) return null;
  return (
    <Section title="修理・下取り・リメイクの有無" Icon={Wrench}>
      {s.brand ? (
        <dl className="kv kv-stack">
          {s.brand.repair && (
            <>
              <dt>ブランドの修理</dt>
              <dd>{s.brand.repair}</dd>
            </>
          )}
          {s.brand.resale && (
            <>
              <dt>下取り・中古</dt>
              <dd>{s.brand.resale}</dd>
            </>
          )}
          {s.brand.remake && (
            <>
              <dt>リメイク</dt>
              <dd>{s.brand.remake}</dd>
            </>
          )}
          {s.brand.note && (
            <>
              <dt>メモ</dt>
              <dd>{s.brand.note}</dd>
            </>
          )}
        </dl>
      ) : (
        brand && <p className="muted">{brand.name} の公式の修理・下取りは、アプリのデータには見つかりませんでした。下の方法で直せます。</p>
      )}
      {s.general.length > 0 && (
        <ul className="dot-list">
          {s.general.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}
      {s.remake && <p className="tip">{s.remake}</p>}
      {brand && (
        <div className="link-list">
          <a className="ext-link small" href={searchUrl(`${brand.name} 修理 受付`)} target="_blank" rel="noopener noreferrer">
            <Search size={12} />
            公式の修理を調べる
          </a>
          <a className="ext-link small" href={searchUrl(`${brand.name} 下取り 買取`)} target="_blank" rel="noopener noreferrer">
            <Search size={12} />
            下取り・買取を調べる
          </a>
        </div>
      )}
      <p className="fine">受付の条件・料金は国や時期で変わります。公式で確かめてください。</p>
    </Section>
  );
}

// ------------------------------------------------------------------ 商品・アーカイブ（ブランド辞典）

export function ProductList({ items }: { items: ModelInfo[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 12);
  return (
    <>
      <ul className="product-list">
        {shown.map((m) => (
          <li key={m.label}>
            <div className="hit-top">
              <b>
                {m.label} <Swatches colors={m.colors} />
              </b>
              {m.mult !== 1 && <span className={m.mult >= 1 ? 'mult up' : 'mult down'}>{times(m.mult)}</span>}
            </div>
            <p className="fine">
              {[m.category, m.years, m.code ? `品番 ${m.code}` : null, m.aliases?.length ? `別名 ${m.aliases.slice(0, 3).join('・')}` : null].filter(Boolean).join('　')}
            </p>
            {m.note && <p className="fine">{m.note}</p>}
            {m.image && <CommonsImage file={m.image} alt={m.label} className="product-photo" width={200} />}
          </li>
        ))}
      </ul>
      {items.length > 12 && (
        <button className="link-btn" onClick={() => setAll(!all)}>
          {all ? '閉じる' : `すべて見る（${items.length}件）`}
        </button>
      )}
    </>
  );
}

function BrandServiceBrief({ b }: { b: Brand }) {
  const s = servicesFor(b, 'ジャケット', null);
  if (!s.brand) return null;
  return (
    <>
      <p className="sub-title">修理・下取り（公式）</p>
      <ul className="dot-list">
        {s.brand.repair && <li>修理：{s.brand.repair}</li>}
        {s.brand.resale && <li>下取り・中古：{s.brand.resale}</li>}
        {s.brand.remake && <li>リメイク：{s.brand.remake}</li>}
        {s.brand.note && <li>{s.brand.note}</li>}
      </ul>
    </>
  );
}

// ------------------------------------------------------------------ 状態の基準

const GROUPS: DefectGroup[] = ['汚れ', '生地の傷み', '形・伸び', '付属品', 'におい・衛生', '素材の劣化'];

export function ConditionGuide() {
  return (
    <>
      <div className="page-intro">
        <h2>状態の基準</h2>
        <p>判定ではAIが見つけた傷みをこの辞書（{DEFECTS.length}項目）と照らし合わせ、アプリが状態を決めています。「少し」「軽い」なら1段良く、「大きい」「全体」なら1段悪くします。</p>
      </div>
      <ul className="grade-guide">
        {GRADE_GUIDE.map((g) => (
          <li key={g.grade}>
            <span className={`grade-mini big ${GRADE_CLS[g.grade]}`}>{g.grade}</span>
            <div>
              <b>{g.title}</b>
              <p className="fine">フリマの表記：{GRADE_MARKET[g.grade]}</p>
              <p className="muted">{g.examples}</p>
            </div>
          </li>
        ))}
      </ul>
      {GROUPS.map((grp) => (
        <Section key={grp} title={grp}>
          <ul className="defect-list">
            {DEFECTS.filter((d) => d.group === grp).map((d) => (
              <li key={d.id}>
                <div className="hit-top">
                  <span className={`grade-mini ${GRADE_CLS[d.grade]}`}>{d.grade}</span>
                  <b>{d.label}</b>
                  {d.storeNg && <span className="ng-badge">店頭で断られやすい</span>}
                </div>
                {d.fix && <p className="fine">直す：{d.fix}</p>}
                {d.listing && <p className="fine">出品時：{d.listing}</p>}
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ 修正画面で使う

export function DefectPicker({ damages, onChange }: { damages: string[]; onChange: (d: string[]) => void }) {
  const has = (id: string) => damages.some((t) => DEFECTS.find((d) => d.id === id)!.keys.some((k) => t.includes(k)));
  const toggle = (id: string) => {
    const d = DEFECTS.find((x) => x.id === id)!;
    if (has(id)) onChange(damages.filter((t) => !d.keys.some((k) => t.includes(k))));
    else onChange([...damages, d.label]);
  };
  return (
    <div className="defect-picker">
      {GROUPS.map((g) => (
        <div key={g}>
          <p className="fine">{g}</p>
          <div className="chip-row">
            {DEFECTS.filter((d) => d.group === g).map((d) => (
              <button key={d.id} type="button" className={`chip ${has(d.id) ? 'active' : ''}`} onClick={() => toggle(d.id)}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

