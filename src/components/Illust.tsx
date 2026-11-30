// 送ってもらったイラスト素材（public/illust/）。どれも白い地の絵なので、色の面の上では「乗算」で地の白を消して置く。
// size と pos は、その絵の中の描かれているところ（白い余白を除いたところ）を枠に合わせるための拡大と位置。
const base = import.meta.env.BASE_URL;

export const ILLUST = {
  /** 表紙：紫・青の形と帽子 */
  cover: { src: 'cover.webp', size: 'cover', pos: '50% 72%', ratio: 16 / 10 },
  /** 縦の RECLUSE ロゴ */
  logotype: { src: 'logotype.webp', size: 'contain', pos: '50% 50%', ratio: 1073 / 2000 },
  /** 考える男の子 */
  thinking: { src: 'thinking.webp', size: '222%', pos: '50% 100%', ratio: 1 },
  /** 光る地球（日本から世界へ） */
  globeGlow: { src: 'globe-glow.webp', size: '182%', pos: '50% 100%', ratio: 1 },
  /** 線の地球 */
  globeLines: { src: 'globe-lines.webp', size: '222%', pos: '50% 93%', ratio: 1 },
  /** 矢印の地球（めぐる） */
  globeLoop: { src: 'globe-loop.webp', size: '182%', pos: '47% 0%', ratio: 4 / 3 },
  /** 地球 */
  globe: { src: 'globe.webp', size: '312%', pos: '47% 0%', ratio: 1 },
  /** 古着のお店とお客さん */
  market: { src: 'market.webp', size: '190%', pos: '52% 100%', ratio: 1 },
  /** 服（Tシャツ・シャツ・ジーンズ・帽子） */
  clothes: { src: 'clothes.webp', size: '118%', pos: '50% 50%', ratio: 4 / 3 },
  /** 帽子を持つ手 */
  capHands: { src: 'cap-hands.webp', size: '154%', pos: '49% 100%', ratio: 4 / 3 },
  /** 服を受け渡す2人 */
  sharing: { src: 'sharing.webp', size: '133%', pos: '50% 0%', ratio: 4 / 3 },
  /** 宇宙を漂う人 */
  floating: { src: 'floating.webp', size: 'contain', pos: '50% 50%', ratio: 1414 / 2000 },
  /** 紫・青の形 */
  blob: { src: 'blob.webp', size: 'cover', pos: '50% 50%', ratio: 16 / 9 },
  // ---- 背景が透けている素材（2026-11-29）
  /** 四すみの服（フレーム） */
  corners: { src: 'corners.webp', size: '100% 100%', pos: '50% 50%', ratio: 16 / 9 },
  /** きらきら星 */
  sparkles: { src: 'sparkles.webp', size: 'contain', pos: '50% 50%', ratio: 16 / 9 },
  /** 机で考える3人 */
  peopleDesk: { src: 'people-desk.webp', size: '125%', pos: '50% 100%', ratio: 16 / 8 },
  /** 服を思い浮かべる吹き出し */
  thought: { src: 'thought.webp', size: '190%', pos: '0% 0%', ratio: 16 / 10 },
  /** お店だけ */
  stall: { src: 'stall.webp', size: '200%', pos: '50% 45%', ratio: 1 },
  /** 女の子だけ */
  girl: { src: 'girl.webp', size: '420%', pos: '64% 100%', ratio: 0.6 },
} as const;
export type IllustName = keyof typeof ILLUST;
export const illustUrl = (n: IllustName) => `${base}illust/${ILLUST[n].src}`;

/** 絵を枠いっぱいに置く（地の白は乗算で消える） */
export function Illust({ name, className = '', ratio, blend = true }: { name: IllustName; className?: string; ratio?: number; blend?: boolean }) {
  const x = ILLUST[name];
  return (
    <div
      className={`illust ${blend ? 'blend' : ''} ${className}`}
      aria-hidden="true"
      style={{ backgroundImage: `url(${illustUrl(name)})`, backgroundSize: x.size, backgroundPosition: x.pos, aspectRatio: String(ratio ?? x.ratio) }}
    />
  );
}

/** ヘッダーの横書きロゴ（縦のロゴを左へ90度回す） */
export function Logotype({ height = 16 }: { height?: number }) {
  // 縦のロゴ（1073×2000）の文字の範囲：横 345〜760・縦 295〜1720
  const k = height / 415;
  const w = 1073 * k;
  const h = 2000 * k;
  const boxW = 1425 * k;
  // 文字の真ん中が枠の真ん中に来るように
  const cx = 552.5 * k - w / 2;
  const cy = 1007.5 * k - h / 2;
  const left = boxW / 2 - cy - w / 2;
  const top = height / 2 + cx - h / 2;
  return (
    <span className="logotype" style={{ width: boxW, height }} aria-label="RECLUSE" role="img">
      <img src={illustUrl('logotype')} alt="" style={{ width: w, height: h, left, top }} />
    </span>
  );
}
