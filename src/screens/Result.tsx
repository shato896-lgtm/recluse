import { useMemo, useState } from 'react';
import { AppraisalBox, AuthSection, ConditionHits, DefectPicker, EraSection, needsAuth } from '../components/Appraisal';
import { GRADE_MARKET } from '../data/appraisal/tiers';
import { appraise, assessCondition, modelsOf } from '../lib/appraise';
import { useBrandLookup } from '../lib/brandDb';
import { ChevronRight, ExternalLink, Globe, Info, Pencil, ScanSearch, Search, Shirt, JapaneseYen, Sparkles } from 'lucide-react';
import { ColorPicker, LookSection, MarksInput, PatternPicker, Swatches } from '../components/Look';
import { ProposalSection } from '../components/Proposals';
import { Section, yen } from '../components/Layout';
import { ShareButton } from '../components/PlanSheet';
import { RULE_LABEL, type CollectRule } from '../data/collectionSites';
import { DESTINATIONS, reasonLabel } from '../data/destinations';
import { searchUrl } from '../data/fleaVenues';
import type { Decision } from '../lib/decision';
import type { AiMode } from '../services/analysis';
import { CATEGORIES, type AnalysisResult, type Area, type DestinationId, type GarmentCategory, type PhotoSet, type Reason } from '../types';

const GRADE_TEXT = { A: 'ほぼ新品', B: '使用感が少ない', C: '目立つ傷みあり', D: '傷みが大きい' } as const;

function Editor({ result, onSave, onClose }: { result: AnalysisResult; onSave: (r: AnalysisResult) => void; onClose: () => void }) {
  const [r, setR] = useState(result);
  const item = (k: 'brand' | 'material' | 'size' | 'model', v: string) => setR({ ...r, item: { ...r.item, [k]: v.trim() ? v : null } });
  const { options: brandOptions, brand } = useBrandLookup(r.item.brand);
  const preview = assessCondition(r.condition.damages, r.condition.grade).grade;
  const unused = r.condition.grade === 'A' && r.condition.damages.length === 0;
  return (
    <div className="card editor">
      <p className="sub-title">AIの読み取りを修正（回収先の判定に反映されます）</p>
      <label className="field">
        <span>種類</span>
        <select value={r.item.category} onChange={(e) => setR({ ...r, item: { ...r.item, category: e.target.value as GarmentCategory } })}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>ブランド</span>
        <input value={r.item.brand ?? ''} placeholder="不明" list="brand-options" onChange={(e) => item('brand', e.target.value)} />
      </label>
      <datalist id="brand-options">
        {brandOptions.map((b) => (
          <option key={b.id} value={b.name}>
            {b.nameJa ?? b.aliases[0] ?? ''}
          </option>
        ))}
      </datalist>
      <p className="fine field-note">{brand ? `データの「${brand.name}」で査定します` : r.item.brand ? 'データにないブランドです（ノーブランドの目安で査定）' : '候補から選ぶと査定に使われます'}</p>
      <label className="field">
        <span>モデル名</span>
        <input value={r.item.model ?? ''} placeholder="例：ヌプシ、501" list="model-options" onChange={(e) => item('model', e.target.value)} />
      </label>
      <datalist id="model-options">
        {modelsOf(brand).map((m) => (
          <option key={m.label} value={m.label} />
        ))}
      </datalist>
      <p className="sub-title">色（見た目からカラーリングの候補を出します）</p>
      <ColorPicker value={r.item.colors ?? []} onChange={(c) => setR({ ...r, item: { ...r.item, colors: c, color: c.length ? c.join('×') : r.item.color } })} />
      <p className="sub-title">柄</p>
      <PatternPicker value={r.item.pattern ?? null} onChange={(p) => setR({ ...r, item: { ...r.item, pattern: p } })} />
      <MarksInput value={r.item.marks ?? []} onChange={(m) => setR({ ...r, item: { ...r.item, marks: m } })} />
      {(['material', 'size'] as const).map((k) => (
        <label key={k} className="field">
          <span>{{ material: '素材', size: 'サイズ' }[k]}</span>
          <input value={r.item[k] ?? ''} placeholder="不明" onChange={(e) => item(k, e.target.value)} />
        </label>
      ))}
      <p className="sub-title">状態（傷みを選ぶと状態が決まります）</p>
      <label className="check">
        <input
          type="checkbox"
          checked={unused}
          onChange={(e) => setR({ ...r, condition: { grade: e.target.checked ? 'A' : 'B', damages: e.target.checked ? [] : r.condition.damages } })}
        />
        新品・未使用に近い（傷みなし）
      </label>
      <DefectPicker damages={r.condition.damages} onChange={(d) => setR({ ...r, condition: { grade: d.length ? 'B' : r.condition.grade, damages: d } })} />
      <p className="grade-preview">
        状態 <b>{preview}</b>：{GRADE_MARKET[preview]}
      </p>
      <p className="sub-title">あてはまるもの</p>
      <div className="check-grid">
        {(Object.keys(RULE_LABEL) as CollectRule[]).map((k) => (
          <label key={k} className="check">
            <input type="checkbox" checked={r.collect[k]} onChange={(e) => setR({ ...r, collect: { ...r.collect, [k]: e.target.checked } })} />
            {RULE_LABEL[k]}
          </label>
        ))}
      </div>
      <div className="btn-row">
        <button className="btn-secondary" onClick={onClose}>
          やめる
        </button>
        <button
          className="btn-primary"
          onClick={() => {
            onSave({ ...r, collect: { ...r.collect, material: r.item.material ?? r.collect.material } });
            onClose();
          }}
        >
          保存
        </button>
      </div>
    </div>
  );
}

export function Result({
  result,
  decision,
  photos,
  reason,
  selected,
  mode,
  fallbackNotice,
  onOpenSettings,
  onSelect,
  onNext,
  onEdit,
  area,
}: {
  result: AnalysisResult;
  decision: Decision;
  photos: PhotoSet;
  reason: Reason | null;
  selected: DestinationId;
  mode: AiMode;
  fallbackNotice?: string | null;
  onOpenSettings?: () => void;
  onSelect: (d: DestinationId) => void;
  onNext: () => void;
  onEdit: (r: AnalysisResult) => void;
  area: Area | null;
}) {
  const [editing, setEditing] = useState(false);
  const meta = DESTINATIONS[selected];
  const isTop = selected === decision.recommended;
  const whyNot = result.alternatives.find((a) => a.destination === selected)?.whyNot;
  const showReasons = selected === result.recommendation;
  const { item, condition } = result;
  const UNREAD = mode === 'manual' ? '未入力' : '読み取れませんでした';
  const a = useMemo(() => appraise(result), [result]);
  const shareMsg = [
    isTop ? `この服、「${meta.label}」がいいと判定されたんだけど、どう思う？` : `この服、「${meta.label}」にしようか迷ってるんだけど、どう思う？`,
    `${[item.brand, item.color, item.category].filter(Boolean).join(' ')}・状態：${GRADE_TEXT[condition.grade]}・相場の目安 ${yen(a.min)}〜${yen(a.max)}`,
    `（RECLUSE で判定）`,
  ].join(String.fromCharCode(10));

  return (
    <div className="screen">
      {mode === 'demo' && (
        <div className="notice soft">
          <Info size={18} />
          デモ判定です（写真の内容は見ていません）。
        </div>
      )}
      {mode === 'manual' && (
        <div className="notice soft" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              {fallbackNotice ?? '端末内の画像読み取りとアプリの内蔵データベース（7,654ブランド・傷みの辞書・提案カタログ）のみで判定しました。'}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', paddingLeft: '26px' }}>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setEditing(true);
                setTimeout(() => document.querySelector('.editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
              }}
            >
              ブランド名・素材を入力して精度を上げる
            </button>
            {onOpenSettings && (
              <button type="button" className="link-btn" onClick={onOpenSettings}>
                自分の Gemini API キーを設定
              </button>
            )}
          </div>
        </div>
      )}

      <div className="dest-hero" style={{ background: meta.soft }}>
        <div className="dest-hero-top">
          {photos.whole && <img className="hero-thumb" src={photos.whole} alt="撮影した服" />}
          <div>
            <p className="dest-hero-tag">
              {isTop ? (
                <>
                  <Sparkles size={15} />
                  おすすめの行き先
                </>
              ) : (
                'ほかの行き先'
              )}
            </p>
            <p className="dest-hero-label">
              <meta.Icon size={30} strokeWidth={2} />
              {meta.label}
            </p>
          </div>
        </div>
        <div className="hero-facts">
          <div>
            <small>相場の目安</small>
            <b>
              {yen(a.min)}〜{yen(a.max)}
            </b>
          </div>
          <div>
            <small>状態</small>
            <b>{a.grade}</b>
          </div>
          <div>
            <small>店頭買取</small>
            <b>{a.store.ng ? '断られやすい' : a.store.max <= 100 ? '〜100円' : `${yen(a.store.min)}〜`}</b>
          </div>
        </div>
        {showReasons ? (
          <ul className="reasons">
            {result.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : (
          whyNot && <p className="whynot">1番にしなかった理由：{whyNot}</p>
        )}
        <button className="btn-primary" onClick={onNext}>
          {meta.label}の行き先を見る
          <ChevronRight size={20} />
        </button>
        <div className="center-row">
          <ShareButton text={shareMsg} photo={photos.whole} label="家族に聞いてみる" />
        </div>
      </div>

      <div className="alt-block">
        <p className="sub-title">ほかの行き先</p>
        <div className="alt-row">
          {decision.ranking
            .filter((d) => d !== selected)
            .map((d) => {
              const m = DESTINATIONS[d];
              return (
                <button key={d} className="alt-chip" style={{ background: m.soft }} onClick={() => onSelect(d)} aria-label={`${m.label}に切り替える`}>
                  <m.Icon size={22} strokeWidth={1.9} />
                  {m.label}
                  {d === decision.recommended && <span className="mini-badge">おすすめ</span>}
                </button>
              );
            })}
        </div>
      </div>

      {result.aiSearch && (
        <Section title="AIサーチ診断（状態・特徴から調査）" Icon={Globe}>
          <div className="ai-search-box">
            {result.aiSearch.summary && <p className="body-text">{result.aiSearch.summary}</p>}
            {result.aiSearch.queries.length > 0 && (
              <div className="ai-search-block">
                <small className="fine">AIが調べた観点（タップで検索結果を表示）</small>
                <div className="search-queries">
                  {result.aiSearch.queries.map((q) => (
                    <a key={q} className="query-pill" href={searchUrl(q)} target="_blank" rel="noopener noreferrer">
                      <Search size={12} />
                      {q}
                    </a>
                  ))}
                </div>
              </div>
            )}
            {result.aiSearch.sources.length > 0 && (
              <div className="ai-search-block">
                <small className="fine">参照したWeb情報源</small>
                <div className="link-list">
                  {result.aiSearch.sources.map((src) => (
                    <a key={src.url} className="ext-link small" href={src.url} target="_blank" rel="noopener noreferrer">
                      {src.title.length > 28 ? `${src.title.slice(0, 28)}…` : src.title}
                      <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      <ProposalSection
        result={result}
        appraisal={a}
        reason={reason}
        ranking={decision.ranking}
        area={area}
        onSelect={(d) => {
          onSelect(d);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {editing ? (
        <Editor result={result} onSave={onEdit} onClose={() => setEditing(false)} />
      ) : (
        <Section
          title="この服について"
          Icon={Shirt}
          aside={
            <button className="link-btn strong" onClick={() => setEditing(true)}>
              <Pencil size={14} />
              修正
            </button>
          }
        >
          <div className="fact-grid">
            <div>
              <small>種類</small>
              <b>{item.category}</b>
            </div>
            <div>
              <small>ブランド</small>
              <b className={item.brand ? '' : 'unread'}>{item.brand ?? UNREAD}</b>
            </div>
            <div>
              <small>素材</small>
              <b className={item.material ? '' : 'unread'}>{item.material ?? UNREAD}</b>
            </div>
            <div>
              <small>サイズ</small>
              <b className={item.size ? '' : 'unread'}>{item.size ?? UNREAD}</b>
            </div>
            <div>
              <small>色</small>
              <b className={item.color ? '' : 'unread'}>
                {item.colors?.length ? <Swatches colors={item.colors} /> : null} {item.color ?? UNREAD}
              </b>
            </div>
            {item.model && (
              <div>
                <small>モデル</small>
                <b>{item.model}</b>
              </div>
            )}
            <div>
              <small>理由</small>
              <b className={reason ? '' : 'unread'}>{reason ? reasonLabel(reason) : '記録なし'}</b>
            </div>
          </div>

          <div className="divider" />
          <p className="sub-title">
            <ScanSearch size={16} /> 状態
          </p>
          <div className="grade-row">
            {(['A', 'B', 'C', 'D'] as const).map((g) => (
              <span key={g} className={`grade ${g === condition.grade ? 'active' : ''}`}>
                {g}
              </span>
            ))}
            <span className="grade-text">{GRADE_TEXT[condition.grade]}</span>
          </div>
          <p className="fine">フリマの表記：{GRADE_MARKET[condition.grade]}（AIが見つけた傷みを、アプリの傷みの辞書で判定）</p>
          <ConditionHits c={a.condition} />

          <div className="divider" />
          <p className="sub-title">
            <JapaneseYen size={16} /> 相場の目安
          </p>
          <AppraisalBox a={a} />
        </Section>
      )}

      <LookSection result={result} brand={a.brand} model={a.model} onEdit={onEdit} />

      <EraSection era={a.era} brand={a.brand} />

      {needsAuth(a) && <AuthSection auth={a.auth} brand={a.brand} spelling={a.spelling} />}
    </div>
  );
}
