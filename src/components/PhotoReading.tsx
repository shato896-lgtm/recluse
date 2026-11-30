// 写真から読み取ったこと（AIなし）。色・柄・おおまかな種類・傷みの場所を、写真の上の枠と文で見せる。
// 画像はこの端末のメモリの中で読むだけで、どこにも送らない・保存しない。
import { useEffect, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import { analyzePhoto, placeWord, type VisionDefect, type VisionResult } from '../lib/vision';
import { pxFromDataUrl } from '../lib/vision/load';
import { damageTextOf, isSure } from '../lib/vision/text';
import type { PhotoSet } from '../types';

export interface PhotoReadingResult {
  whole: VisionResult | null;
  damage: VisionResult | null;
}

/** 写真を読み取る（読み終わったら onDone） */
export function usePhotoReading(photos: PhotoSet): PhotoReadingResult | null {
  const [res, setRes] = useState<PhotoReadingResult | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const read = async (url: string | null, closeUp: boolean) => {
        if (!url) return null;
        try {
          return analyzePhoto(await pxFromDataUrl(url), { closeUp });
        } catch {
          return null;
        }
      };
      // 画面の表示を止めないよう、一呼吸おいてから読む
      await new Promise((r) => setTimeout(r, 30));
      const whole = await read(photos.whole, false);
      const damage = await read(photos.damage, true);
      if (alive) setRes({ whole, damage });
    })();
    return () => {
      alive = false;
    };
  }, [photos.whole, photos.damage]);
  return res;
}

/** 傷みの辞書に入れる言葉（「穴（写真から・右下）」） */
export const damageText = damageTextOf;

const level = (c: number) => (c >= 0.7 ? '高め' : c >= 0.5 ? 'ふつう' : '低め');

function Boxes({ src, r, start }: { src: string; r: VisionResult; start: number }) {
  return (
    <div className="reading-photo">
      <img src={src} alt="読み取った写真" />
      {r.defects.map((d, i) => (
        <span
          key={i}
          className={`reading-box ${isSure(d) ? 'sure' : ''}`}
          style={{ left: `${d.box[0] * 100}%`, top: `${d.box[1] * 100}%`, width: `${Math.max(4, d.box[2] * 100)}%`, height: `${Math.max(4, d.box[3] * 100)}%` }}
        >
          <b>{start + i + 1}</b>
        </span>
      ))}
    </div>
  );
}

export function PhotoReading({
  photos,
  reading,
  added,
  onAdd,
}: {
  photos: PhotoSet;
  reading: PhotoReadingResult | null;
  /** すでに状態に入っている言葉 */
  added: string[];
  onAdd: (text: string) => void;
}) {
  if (!reading) {
    return (
      <section className="card reading">
        <p className="sub-title">
          <ScanSearch size={16} /> 写真を読み取っています…
        </p>
      </section>
    );
  }
  const { whole, damage } = reading;
  if (!whole && !damage) return null;
  const rows: { d: VisionDefect; closeUp: boolean; n: number }[] = [];
  let n = 0;
  for (const d of whole?.defects ?? []) rows.push({ d, closeUp: false, n: ++n });
  const wholeCount = n;
  for (const d of damage?.defects ?? []) rows.push({ d, closeUp: true, n: ++n });
  const tips = [...new Set([...(whole?.tips ?? []), ...(damage?.tips ?? [])])].slice(0, 2);
  const ms = (whole?.ms ?? 0) + (damage?.ms ?? 0);
  return (
    <section className="card reading">
      <p className="sub-title">
        <ScanSearch size={16} /> 写真から読み取ったこと（AIなし）
      </p>
      <div className="reading-photos">
        {photos.whole && whole && <Boxes src={photos.whole} r={whole} start={0} />}
        {photos.damage && damage && <Boxes src={photos.damage} r={damage} start={wholeCount} />}
      </div>
      <dl className="reading-facts">
        {whole?.category && (
          <>
            <dt>種類</dt>
            <dd>
              {whole.category.id}
              <span className="fine">（形から・{level(whole.category.conf)}）</span>
            </dd>
          </>
        )}
        {whole && whole.colors.length > 0 && (
          <>
            <dt>色</dt>
            <dd>{whole.colors.join('・')}</dd>
          </>
        )}
        {whole?.pattern && (
          <>
            <dt>柄</dt>
            <dd>{whole.pattern}</dd>
          </>
        )}
      </dl>
      {rows.length ? (
        <ul className="reading-defects">
          {rows.map(({ d, closeUp, n }) => {
            const text = damageText(d, closeUp);
            const on = added.some((a) => a.startsWith(d.label));
            return (
              <li key={n}>
                <span className="reading-num">{n}</span>
                <span>
                  <b>{d.label}</b>
                  {isSure(d) ? '' : 'かもしれない'}（{closeUp ? 'アップの写真' : placeWord(d.box)}・確からしさ{level(d.conf)}）
                  <span className="fine"> {d.note}</span>
                </span>
                {on ? <span className="pill">状態に入れました</span> : <button className="link-btn" onClick={() => onAdd(text)}>状態に入れる</button>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">写真からは、穴・シミ・色あせなどは見つかりませんでした。</p>
      )}
      <p className="fine">
        写真の色の違いから探した目安です。違っていたら下の「状態」で外してください。画像はこの端末の中で読み取り、どこにも送っていません（{ms}ミリ秒）。
      </p>
      {tips.map((t) => (
        <p key={t} className="fine reading-tip">
          {t}
        </p>
      ))}
    </section>
  );
}
