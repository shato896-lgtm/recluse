import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Database } from 'lucide-react';
import { DefectPicker } from '../components/Appraisal';
import { PhotoReading, damageText, usePhotoReading } from '../components/PhotoReading';
import { isSure } from '../lib/vision/text';
import { ColorPicker, MarksInput, PatternPicker } from '../components/Look';
import { yen } from '../components/Layout';
import { GRADE_MARKET } from '../data/appraisal/tiers';
import { appraise, modelsOf } from '../lib/appraise';
import { brandTotal, useBrandLookup, useDbStatus } from '../lib/brandDb';
import { MATERIALS, type ManualInput as Input } from '../services/analysis/ruleProvider';
import { CATEGORIES, type AnalysisResult, type GarmentCategory, type PhotoSet } from '../types';

const EMPTY: Input = {
  category: 'Tシャツ', brand: null, model: null, material: null, size: null, color: null, colors: [], pattern: null, marks: [],
  damages: [], unused: false, underwear: false, uniform: false, wet: false,
};

/** AIを使わず、自分で入力して判定する */
export function ManualInput({ photos, notice, onSubmit }: { photos: PhotoSet; notice: string | null; onSubmit: (i: Input) => void }) {
  const [v, setV] = useState<Input>(EMPTY);
  const [picked, setPicked] = useState(false);
  const set = <K extends keyof Input>(k: K, x: Input[K]) => setV((p) => ({ ...p, [k]: x }));
  const text = (k: 'brand' | 'model' | 'size' | 'color', x: string) => set(k, x.trim() ? x : null);
  const { options, brand } = useBrandLookup(v.brand);
  const status = useDbStatus();
  // 写真から読み取ったこと（AIなし）を、まだ選んでいない欄に入れる
  const reading = usePhotoReading(photos);
  const applied = useRef(false);
  useEffect(() => {
    if (!reading || applied.current) return;
    applied.current = true;
    const w = reading.whole;
    const sure = [
      ...(w?.defects ?? []).filter(isSure).map((d) => damageText(d, false)),
      ...(reading.damage?.defects ?? []).filter(isSure).map((d) => damageText(d, true)),
    ];
    setV((p) => ({
      ...p,
      category: !picked && w?.category ? w.category.id : p.category,
      colors: p.colors?.length ? p.colors : w?.colors ?? [],
      pattern: p.pattern ?? w?.pattern ?? null,
      // 同じ種類の傷みは1つだけ入れる
      damages: [...p.damages, ...sure.filter((t, i, a) => a.findIndex((x) => x.split('（')[0] === t.split('（')[0]) === i && !p.damages.some((d) => d.startsWith(t.split('（')[0])))],
      unused: sure.length ? false : p.unused,
    }));
    if (!picked && w?.category) setPicked(true);
  }, [reading, picked]);

  // 入力中にその場で状態と相場を見せる
  const preview = useMemo(() => {
    const r: AnalysisResult = {
      item: { category: v.category, color: v.color, brand: v.brand, material: v.material, size: v.size, model: v.model, colors: v.colors, pattern: v.pattern, marks: v.marks },
      condition: { grade: v.unused && !v.damages.length ? 'A' : 'B', damages: v.damages },
      price: { min: 0, max: 0, basis: '' }, recommendation: 'give', reasons: [], alternatives: [], repair: null, remake: [],
      collect: { dirty: false, wet: false, torn: false, padded: false, leather: false, underwear: false, uniform: false, synthetic: false, knit: false, material: null },
    };
    return appraise(r);
    // brand：データベースで照合できたら計算し直す
  }, [v, brand]);

  return (
    <div className="screen manual">
      {notice && <div className="notice soft">{notice}</div>}
      <div className="manual-head">
        {photos.whole && <img className="hero-thumb" src={photos.whole} alt="撮影した服" />}
        <p className="muted">
          AIを使わずに、写真の読み取り（この端末の中だけ）と入力した内容、アプリのデータ（{brandTotal(status).toLocaleString()}ブランド・{'商品'}・傷みの辞書・記事）で判定します。品番が分かればモデル名の欄に入れてください。
        </p>
      </div>

      <PhotoReading
        photos={photos}
        reading={reading}
        added={v.damages}
        onAdd={(t) => setV((p) => ({ ...p, damages: [...p.damages, t], unused: false }))}
      />

      <section className="card">
        <p className="sub-title">種類{reading?.whole?.category ? '（写真から選びました。違えば選び直してください）' : ''}</p>
        <div className="chip-row">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${v.category === c && picked ? 'active' : ''}`}
              onClick={() => {
                set('category', c as GarmentCategory);
                setPicked(true);
              }}
            >
              {c}
            </button>
          ))}
        </div>

        <label className="field">
          <span>ブランド</span>
          <input value={v.brand ?? ''} placeholder="タグのブランド名" list="manual-brands" onChange={(e) => text('brand', e.target.value)} />
        </label>
        <datalist id="manual-brands">
          {options.map((b) => (
            <option key={b.id} value={b.name}>
              {b.nameJa ?? b.aliases[0] ?? ''}
            </option>
          ))}
        </datalist>
        <p className="fine field-note">{brand ? `データの「${brand.name}」（${preview.tier?.label}）で査定します` : v.brand ? 'データにないブランドです（ノーブランドの目安で査定）' : '分からなければ空欄でOK'}</p>

        <label className="field">
          <span>モデル名</span>
          <input value={v.model ?? ''} placeholder="例：ヌプシ、501、品番 NP91841（任意）" list="manual-models" onChange={(e) => text('model', e.target.value)} />
        </label>
        <datalist id="manual-models">
          {modelsOf(brand).map((m) => (
            <option key={m.label} value={m.label} />
          ))}
        </datalist>

        <p className="sub-title">素材</p>
        <div className="chip-row">
          {MATERIALS.map((m) => (
            <button key={m} type="button" className={`chip ${v.material === m ? 'active' : ''}`} onClick={() => set('material', v.material === m ? null : m)}>
              {m}
            </button>
          ))}
        </div>

        <p className="sub-title">色（任意・カラーリングの候補を出します）</p>
        <ColorPicker value={v.colors ?? []} onChange={(c) => set('colors', c)} />
        <p className="sub-title">柄（任意）</p>
        <PatternPicker value={v.pattern ?? null} onChange={(p) => set('pattern', p)} />
        <MarksInput value={v.marks ?? []} onChange={(m) => set('marks', m)} />

        <label className="field">
          <span>サイズ</span>
          <input value={v.size ?? ''} placeholder="例：M、100（任意）" onChange={(e) => text('size', e.target.value)} />
        </label>
      </section>

      <section className="card">
        <p className="sub-title">状態（あてはまる傷みを選ぶ）</p>
        <label className="check">
          <input type="checkbox" checked={v.unused} onChange={(e) => setV((p) => ({ ...p, unused: e.target.checked, damages: e.target.checked ? [] : p.damages }))} />
          新品・未使用に近い（傷みなし）
        </label>
        <DefectPicker damages={v.damages} onChange={(d) => setV((p) => ({ ...p, damages: d, unused: d.length ? false : p.unused }))} />
        <p className="sub-title">あてはまるもの</p>
        <div className="check-grid">
          <label className="check">
            <input type="checkbox" checked={v.underwear} onChange={(e) => set('underwear', e.target.checked)} />
            下着・靴下・水着
          </label>
          <label className="check">
            <input type="checkbox" checked={v.uniform} onChange={(e) => set('uniform', e.target.checked)} />
            制服・作業着
          </label>
          <label className="check">
            <input type="checkbox" checked={v.wet} onChange={(e) => set('wet', e.target.checked)} />
            濡れている
          </label>
        </div>
      </section>

      <div className="manual-preview">
        <Database size={16} />
        <span>
          状態 <b>{preview.grade}</b>（{GRADE_MARKET[preview.grade]}）・相場の目安 <b>{yen(preview.min)}〜{yen(preview.max)}</b>
        </span>
      </div>

      <div className="sticky-cta">
        <button className="btn-primary" disabled={!picked} onClick={() => onSubmit(v)}>
          {picked ? 'この内容で判定する' : '種類を選んでください'}
          {picked && <ChevronRight size={20} />}
        </button>
      </div>
    </div>
  );
}
