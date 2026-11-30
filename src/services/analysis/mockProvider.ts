// デモ用の分析プロバイダ（APIキー未設定時）。写真の中身は見ず、事情と写真の有無から決まった結果を返す。
import { colorsIn } from '../../data/appraisal/visual';
import type { AnalysisInput, AnalysisResult, CollectTraits, DestinationId } from '../../types';
import type { AnalysisProvider } from './provider';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 97) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const traits = (t: Partial<CollectTraits>, material: string | null): CollectTraits => ({
  dirty: false, wet: false, torn: false, padded: false, leather: false,
  underwear: false, uniform: false, synthetic: false, knit: false, material, ...t,
});

const ALL: DestinationId[] = ['sell', 'repair', 'remake', 'give', 'collect'];

const WHY_NOT: Record<DestinationId, string> = {
  sell: '相場に対して出品の手間が大きい',
  repair: '直しても着る予定が少なそう',
  remake: '作業時間に対して得られるものが少ない',
  give: '状態的に、譲るより価値を活かせる道がある',
  collect: 'まだ服として使える状態',
};

function alternatives(rec: DestinationId, order: DestinationId[], overrides: Partial<Record<DestinationId, string>> = {}) {
  const rest = [...order, ...ALL].filter((d, i, a) => d !== rec && a.indexOf(d) === i);
  return rest.map((d) => ({ destination: d, whyNot: overrides[d] ?? WHY_NOT[d] }));
}

const BASE_REMAKE: AnalysisResult['remake'] = [
  {
    title: 'トートバッグにする',
    work: '身頃を四角く裁ち、袖を持ち手にして縫い合わせる',
    difficulty: '中',
    minutes: 90,
    tools: ['裁ちばさみ', '針と糸（またはミシン）', 'まち針', 'チャコペン'],
  },
  {
    title: 'クッションカバーにする',
    work: '前身頃と後身頃を40cm角に裁ち、三辺を縫って口をボタンで留める',
    difficulty: '低',
    minutes: 60,
    tools: ['裁ちばさみ', '針と糸', 'メジャー'],
  },
];

function scenario(input: AnalysisInput): AnalysisResult {
  const { reason, photos } = input;
  const seed = hash(photos.whole ?? 'x');
  const hasTag = !!photos.tag;
  const hasDamage = !!photos.damage;
  const categories = ['シャツ', 'ニット', 'ジャケット', 'Tシャツ', 'パンツ', 'コート'] as const;
  const category = categories[seed % categories.length];
  const colors = ['ネイビー', 'ライトグレー', 'ベージュ', 'ブラック', 'オリーブ'];
  const item: AnalysisResult['item'] = {
    category,
    color: colors[seed % colors.length],
    brand: hasTag ? 'BEAMS' : null,
    material: hasTag ? (category === 'ニット' ? 'ウール 70%・ナイロン 30%' : '綿 100%') : null,
    size: hasTag ? 'M' : null,
    colors: colorsIn(colors[seed % colors.length]),
    pattern: '無地',
    marks: [],
  };

  if (reason === 'damaged') {
    const heavy = hasDamage && seed % 2 === 0;
    if (heavy) {
      return {
        item,
        condition: { grade: 'D', damages: ['縫い目のほつれ', '広いシミ', '全体の色あせ'] },
        price: { min: 0, max: 300, basis: '傷みが大きく、中古市場ではほぼ値がつかない状態' },
        recommendation: 'collect',
        reasons: ['傷みが複数あり、直す費用が服の価値を上回る', 'シミが広く、譲る・売るのは難しい', '素材は資源として再生できる'],
        alternatives: alternatives('collect', ['remake', 'repair', 'give', 'sell'], { remake: 'シミが広く、使える布の面積が少ない', repair: '直す箇所が多く、費用と手間が大きい', sell: 'ほぼ値がつかない' }),
        repair: null,
        remake: [BASE_REMAKE[1]],
        collect: traits({ dirty: true, torn: true, knit: category === 'ニット', padded: category === 'コート' }, item.material ?? '綿と思われる'),
      };
    }
    return {
      item,
      condition: { grade: 'C', damages: hasDamage ? ['裾のほつれ（約3cm）', '軽い毛玉'] : ['軽い毛玉'] },
      price: { min: 800, max: 2000, basis: '同程度の状態の古着の取引例から。傷みにより相場の下側' },
      recommendation: 'repair',
      reasons: ['傷みは一部だけで、家で直せる範囲', '直せばまだ十分に着られる', '直す費用がほぼかからない'],
      alternatives: alternatives('repair', ['remake', 'give', 'sell', 'collect'], { sell: '傷みがあり値が下がる' }),
      repair: {
        steps: ['ほつれた部分の糸を裏側で結んで止める', '同じ色の糸で、まつり縫いで3cm分を縫い直す', '毛玉は毛玉取り器で表面をなでるように取る', 'アイロンで縫い目を落ち着かせる'],
        difficulty: '低',
        minutes: 30,
        tools: ['手縫い針', '同色の糸', '糸切りばさみ', '毛玉取り器', 'アイロン'],
      },
      remake: BASE_REMAKE,
      collect: traits({ torn: hasDamage, knit: category === 'ニット', padded: category === 'コート' }, item.material ?? '綿と思われる'),
    };
  }

  if (reason === 'attached') {
    return {
      item,
      condition: { grade: 'B', damages: ['襟元の軽い黄ばみ'] },
      price: { min: 1000, max: 2500, basis: '同じ種類・状態の古着の相場から' },
      recommendation: 'remake',
      reasons: ['思い入れがあるので、形を変えて手元に残せる', '生地はまだしっかりしている', '小物なら毎日使える'],
      alternatives: alternatives('remake', ['repair', 'give', 'sell', 'collect'], { sell: '手放すと思い入れが残らない', give: '手放すより手元に残す方が合っている' }),
      repair: {
        steps: ['襟元の黄ばみに酸素系漂白剤を塗る', '40℃ほどのお湯に30分つけ置く', 'いつも通り洗濯する'],
        difficulty: '低',
        minutes: 50,
        tools: ['酸素系漂白剤', '洗面器', '古い歯ブラシ'],
      },
      remake: BASE_REMAKE,
      collect: traits({ knit: category === 'ニット', padded: category === 'コート' }, item.material ?? '綿と思われる'),
    };
  }

  if (reason === 'taste') {
    // 相場が低いので、売ると時給が最低時給を下回るケース（コード側で切り替えが起きる例）
    return {
      item,
      condition: { grade: 'B', damages: ['軽い毛玉'] },
      price: { min: 600, max: 1400, basis: 'ノーブランドの同種の古着の取引例から' },
      recommendation: 'sell',
      reasons: ['目立つ傷みがない', 'まだ流行の範囲の形', 'サイズMは需要が多い'],
      alternatives: alternatives('sell', ['give', 'remake', 'repair', 'collect'], { give: '売れる可能性があるため2番手', repair: '直す必要がない' }),
      repair: null,
      remake: BASE_REMAKE,
      collect: traits({ knit: category === 'ニット', padded: category === 'コート' }, item.material ?? '綿と思われる'),
    };
  }

  // size: サイズが合わない
  return {
    item: hasTag ? { ...item, brand: 'THE NORTH FACE' } : item,
    condition: { grade: 'A', damages: [] },
    price: { min: 3000, max: 6000, basis: hasTag ? 'ブランドの同型・同程度の状態の取引例から' : 'タグが読めないため、同種の一般的な相場から' },
    recommendation: 'sell',
    reasons: ['目立つ傷みがなく、ほぼ新品の状態', 'サイズが合う人には十分に需要がある', '手間を引いても手取りが見込める'],
    alternatives: alternatives('sell', ['give', 'repair', 'remake', 'collect'], { repair: 'サイズ直しは費用が高く、形が崩れやすい', give: '値がつくので、まずは売るのがおすすめ' }),
    repair: {
      steps: ['お直し店で裾上げ・幅詰めの見積もりをとる', '費用が相場の半分以下なら依頼する'],
      difficulty: '高',
      minutes: 20,
      tools: ['（お直し店に依頼）'],
    },
    remake: BASE_REMAKE,
    collect: traits({ knit: category === 'ニット', padded: category === 'コート' }, item.material ?? '綿と思われる'),
  };
}

export const mockAnalysisProvider: AnalysisProvider = {
  name: 'demo',
  async analyze(input) {
    await wait(1600);
    const res = scenario(input);
    return {
      ...res,
      aiSearch: {
        summary: `デモ表示：本番（Gemini API 有効時）では、ブランド有無を問わず「${res.item.category}・状態${res.condition.grade}」の特徴や傷みから Google 検索（AIサーチ）を行い、市場需要や最適な活用法をリアルタイム調査します。`,
        queries: [`${res.item.brand ?? 'ノーブランド'} ${res.item.category} 中古相場`, `${res.item.category} ${res.condition.damages[0] ?? '手放し方'} 活用`],
        sources: [],
      },
    };
  },
};
