// 見た目（色・柄・ロゴやマーク）の入力と、見た目から出した候補の表示。
import { useMemo, useState } from 'react';
import { Palette } from 'lucide-react';
import { COLOR_INFO, PATTERN_HINT } from '../data/appraisal/visual';
import type { Brand, ModelInfo } from '../lib/appraise';
import { lookAt, type CueHit } from '../lib/look';
import { useBrandLogo } from '../lib/brandDb';
import { commonsPage, commonsThumb } from '../lib/commons';
import { COLOR_IDS, PATTERN_IDS, type AnalysisResult, type ColorId, type PatternId } from '../types';
import { Section } from './Layout';

/** Wikimedia Commons の画像（出典ページへのリンクつき） */
export function CommonsImage({ file, alt, className, width = 240 }: { file: string; alt: string; className?: string; width?: number }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <figure className={`commons ${className ?? ''}`}>
      <img src={commonsThumb(file, width)} alt={alt} loading="lazy" onError={() => setOk(false)} />
      <figcaption>
        <a href={commonsPage(file)} target="_blank" rel="noreferrer">
          画像：Wikimedia Commons（作者・ライセンス）
        </a>
      </figcaption>
    </figure>
  );
}

export function Swatch({ c, size = 14 }: { c: ColorId; size?: number }) {
  const hex = COLOR_INFO[c].hex;
  return <span className="swatch" title={c} style={{ width: size, height: size, background: hex }} aria-label={c} />;
}

export function Swatches({ colors, label = false }: { colors: ColorId[] | undefined; label?: boolean }) {
  if (!colors?.length) return null;
  return (
    <span className="swatches">
      {colors.map((c) => (
        <span key={c} className="swatch-item">
          <Swatch c={c} />
          {label && <small>{c}</small>}
        </span>
      ))}
    </span>
  );
}

/** 色を面積の大きい順に選ぶ（最大4つ。押した順に並ぶ） */
export function ColorPicker({ value, onChange }: { value: ColorId[]; onChange: (v: ColorId[]) => void }) {
  return (
    <>
      <div className="chip-row color-row">
        {COLOR_IDS.map((c) => {
          const i = value.indexOf(c);
          return (
            <button
              key={c}
              type="button"
              className={`chip color-chip ${i >= 0 ? 'active' : ''}`}
              onClick={() => onChange(i >= 0 ? value.filter((x) => x !== c) : [...value, c].slice(0, 4))}
              aria-pressed={i >= 0}
            >
              <Swatch c={c} />
              {c}
              {i >= 0 && <small className="order">{i + 1}</small>}
            </button>
          );
        })}
      </div>
      <p className="fine field-note">面積の大きい色から順に、4つまで（押した順に並びます）</p>
    </>
  );
}

export function PatternPicker({ value, onChange }: { value: PatternId | null; onChange: (v: PatternId | null) => void }) {
  return (
    <div className="chip-row">
      {PATTERN_IDS.map((p) => (
        <button key={p} type="button" title={PATTERN_HINT[p]} className={`chip ${value === p ? 'active' : ''}`} onClick={() => onChange(value === p ? null : p)}>
          {p}
        </button>
      ))}
    </div>
  );
}

/** 見えるロゴ・マークを「、」区切りで入力 */
export function MarksInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join('、'));
  return (
    <label className="field">
      <span>見えるロゴ・マーク</span>
      <input
        value={text}
        placeholder="例：胸のワニのワッペン、側面の3本線"
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.split(/[、,，\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 8));
        }}
      />
    </label>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** 候補のブランドのロゴ（あれば）。写真と見比べられるように */
function CandidateLogo({ h }: { h: CueHit }) {
  const logo = useBrandLogo(h.brand);
  return logo ? <CommonsImage file={logo} alt={`${h.brand.name} のロゴ`} className="brand-logo" width={160} /> : null;
}
const level = (x: number) => (x >= 0.8 ? '近い' : x >= 0.6 ? 'やや近い' : '違う色');

/** 判定結果の「見た目から」：色・柄・マークと、そこから出したブランド・カラーリングの候補 */
export function LookSection({
  result,
  brand,
  model,
  onEdit,
}: {
  result: AnalysisResult;
  brand: Brand | null;
  model: ModelInfo | null;
  onEdit: (r: AnalysisResult) => void;
}) {
  const look = useMemo(() => lookAt(result, brand, model), [result, brand, model]);
  const hasAny = look.colors.length || look.pattern || look.marks.length;
  if (!hasAny) return null;
  const setItem = (patch: Partial<AnalysisResult['item']>) => onEdit({ ...result, item: { ...result.item, ...patch } });
  return (
    <Section title="見た目から" Icon={Palette}>
      <div className="look-facts">
        {look.colors.length > 0 && (
          <p>
            <small>色</small>
            <Swatches colors={look.colors} label />
          </p>
        )}
        {look.pattern && (
          <p>
            <small>柄</small>
            <b>{look.pattern}</b>
          </p>
        )}
        {look.marks.length > 0 && (
          <p>
            <small>見えるマーク</small>
            <span>{look.marks.join('、')}</span>
          </p>
        )}
      </div>

      {look.sameBrand.length > 0 && (
        <>
          <p className="sub-title">{brand?.name} の見た目の特徴と一致</p>
          <ul className="dot-list">
            {look.sameBrand.map((h) => (
              <li key={h.text}>
                {h.product ? `${h.product}：` : ''}
                {h.text}（写真：{h.word}）
              </li>
            ))}
          </ul>
        </>
      )}

      {look.brandCandidates.length > 0 && (
        <>
          <p className="sub-title">見た目から考えられるブランド</p>
          <ul className="look-list">
            {look.brandCandidates.map((h) => (
              <li key={h.brand.id + (h.product ?? '')}>
                <div>
                  <b>{h.brand.name}</b>
                  {h.product && <span className="muted">　{h.product}</span>}
                  <p className="fine">
                    {h.text}（写真：{h.word}）
                  </p>
                  <CandidateLogo h={h} />
                </div>
                <button className="link-btn strong" onClick={() => setItem({ brand: h.brand.name, model: h.product ?? result.item.model })}>
                  このブランドで判定
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {look.otherBrand.length > 0 && (
        <p className="fine">
          ほかのブランドの特徴にも見えます：{look.otherBrand.map((h) => `${h.brand.name}（${h.word}）`).join('、')}。コラボや付属品のこともあるので、タグの表記を確かめてください。
        </p>
      )}

      {model && look.modelColorMatch !== null && (
        <p className="fine">
          {model.label} のカラーリング <Swatches colors={model.colors} /> と写真の色：<b>{level(look.modelColorMatch)}</b>（{pct(look.modelColorMatch)}）
        </p>
      )}

      {look.candidates.length > 0 && (
        <>
          <p className="sub-title">色が近いカラーリング</p>
          {look.sameColor > 5 && <p className="fine">同じような色の商品が {look.sameColor} 件あります。色だけでは決められないので、ロゴ・文字・形で確かめてください。</p>}
          <ul className="look-list">
            {look.candidates.map((c) => (
              <li key={c.model.label}>
                <div>
                  <b>{c.model.label}</b>
                  <p className="fine">
                    <Swatches colors={c.model.colors} /> 色の近さ {pct(c.score)}
                    {c.model.years ? `　${c.model.years}` : ''}
                  </p>
                </div>
                <button className="link-btn strong" onClick={() => setItem({ model: c.model.label })}>
                  このモデルにする
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="fine">
        色・柄・マークとアプリの知識（ロゴの見分け方・有名なカラーリング・チームの色）を照らし合わせた候補です。タグやロゴの文字が読めたときはそちらを優先し、候補は選んだときだけ相場に反映します。真贋の判定ではありません。
      </p>
    </Section>
  );
}
