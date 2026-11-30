// 記事ライブラリ（直す・リメイク・売る・譲る・お手入れ・知る）。2026-11 に調査・作成。
// refs は参考にした記事・公式ページ。services は外部サービス（services.ts の id）。
import type { Difficulty, GarmentCategory } from '../types';
import { ARTICLES } from './articles';

export type GuideKind = 'repair' | 'remake' | 'sell' | 'give' | 'care' | 'learn';

export const KIND_LABEL: Record<GuideKind, string> = {
  repair: '直す',
  remake: 'リメイク',
  sell: '売る',
  give: '譲る・寄付',
  care: 'お手入れ',
  learn: '知る',
};

export interface Guide {
  id: string;
  kind: GuideKind;
  title: string;
  summary: string;
  categories: GarmentCategory[] | 'all';
  solves: string[]; // この方法で対処できる傷み・悩み（判定結果の傷みと部分一致で照合）
  difficulty?: Difficulty;
  minutes?: number;
  tools: string[];
  steps: string[];
  tips?: string[];
  noSew?: boolean;
  services?: string[]; // 外部サービス（services.ts の id）
  refs: { label: string; url: string }[];
}

const BASE: Guide[] = [
  // ───────── 直す ─────────
  {
    id: 'darning', kind: 'repair', title: 'ダーニングで穴・すり切れを直す',
    summary: '穴の上に縦糸と横糸を織るように渡してふさぐ、イギリス発祥の補修。縫い目が模様になる。',
    categories: ['ニット', 'Tシャツ', 'パンツ', 'その他'], solves: ['穴', 'すり切れ', '虫食い', '薄く'],
    difficulty: '低', minutes: 30,
    tools: ['毛糸用とじ針（細い糸ならクロスステッチ針）', '補修用の毛糸・刺しゅう糸', 'ダーニングマッシュルーム（電球・おたま・ボールで代用可）', 'ヘアゴム', 'はさみ'],
    steps: [
      '穴の裏にダーニングマッシュルームを入れ、ヘアゴムで布を張って固定する',
      '穴より5mmほど外側を囲むように、ぐし縫いで下準備の枠を作る',
      '縦方向に、穴の端から端まで糸を平行に渡していく（布の健康な部分をすくう）',
      '横方向に、縦糸を1本おきに上・下とくぐらせて織る。次の段は互い違いに',
      '最後まで織ったら裏側で糸端を数目くぐらせて止め、スチームアイロンで整える',
    ],
    tips: ['補修糸は元の生地と同じくらいの太さを選ぶ', 'あえて色を変えると模様として楽しめる'],
    services: ['kakehagi'],
    refs: [
      { label: '家電Watch：ダーニングのやり方', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1162319.html' },
      { label: 'キナリノ：ダーニングで補修', url: 'https://kinarino.jp/cat6/38651' },
    ],
  },
  {
    id: 'sashiko', kind: 'repair', title: '刺し子・刺しゅうでシミや穴を隠す',
    summary: '当て布を裏から重ね、並縫いで模様を描くように縫って補強と装飾を兼ねる。',
    categories: 'all', solves: ['シミ', '穴', 'すり切れ', '破れ'],
    difficulty: '中', minutes: 60,
    tools: ['刺し子針', '刺し子糸または刺しゅう糸', '当て布（綿の端切れ）', 'チャコペン', 'まち針'],
    steps: [
      'シミや穴より一回り大きい当て布を裏側に当て、まち針で留める',
      'チャコペンで縫う線（平行線、十字、格子など）を下書きする',
      '線に沿って並縫いで縫う。表に出る針目と裏の針目をそろえると美しい',
      '縫い終わったら裏で玉止めし、余った当て布を切りそろえる',
    ],
    tips: ['伸びる生地（Tシャツ等）は接着芯で裏打ちすると縫いやすい', '店舗で刺しゅうリペアを頼む方法もある（RE.UNIQLO STUDIO：一部店舗・有料）'],
    services: ['reuniqlo-studio'],
    refs: [
      { label: 'BE-PAL：簡単にできる服のリペア術', url: 'https://www.bepal.net/archives/525311' },
      { label: 'RE.UNIQLO STUDIO（刺しゅうリペアサービス）', url: 'https://www.uniqlo.com/jp/ja/special-feature/sustainability/re-uniqlo-studio' },
    ],
  },
  {
    id: 'patch', kind: 'repair', title: 'アイロン接着パッチ・アップリケで直す',
    summary: '針と糸を使わず、アイロンで貼る補修布やワッペンで穴・シミをふさぐ。',
    categories: 'all', solves: ['穴', 'シミ', '破れ', 'すり切れ'],
    difficulty: '低', minutes: 15, noSew: true,
    tools: ['アイロン接着の補修布またはワッペン', 'アイロン', '当て布', 'はさみ'],
    steps: [
      '補修布を穴より1cmほど大きく、角を丸く切る（角が丸いとはがれにくい）',
      '裏から貼る場合は裏返し、補修布ののり面を生地に当てる',
      '当て布をして、中温〜高温のアイロンで体重をかけて20〜30秒押さえる',
      '冷めるまで動かさず、はがれやすい端は数針縫い留めると長持ちする',
    ],
    refs: [{ label: 'Flow Magazine：刺しゅうとパッチで服を直す（英語）', url: 'https://flowmagazine.com/flow-magazine/repair-your-worn-out-clothes-with-embroidery' }],
  },
  {
    id: 'hem', kind: 'repair', title: '裾・袖のほつれをまつり縫いで直す',
    summary: '表に縫い目が目立たない「まつり縫い」で、ほどけた裾や袖口を戻す。',
    categories: ['パンツ', 'シャツ', 'ジャケット', 'コート', 'その他'], solves: ['ほつれ', '裾', '袖口', 'ほどけ'],
    difficulty: '低', minutes: 20,
    tools: ['手縫い針', '生地と同じ色の糸', 'まち針', 'アイロン'],
    steps: [
      'ほどけた部分の残り糸を裏側で結び、これ以上ほどけないようにする',
      '折り目をアイロンで元の位置に戻し、まち針で留める',
      '折り山の裏から針を出し、表布の織り糸を1〜2本だけすくって、また折り山に戻る',
      '5mm間隔でくり返し、元の縫い目に1cm重ねてから玉止めする',
    ],
    services: ['repair-shop'],
    refs: [],
  },
  {
    id: 'button', kind: 'repair', title: 'ボタンを付け直す',
    summary: '取れたボタンを、足（糸の根元）をつけてしっかり縫い付ける。',
    categories: ['シャツ', 'ジャケット', 'コート', 'パンツ'], solves: ['ボタン'],
    difficulty: '低', minutes: 10,
    tools: ['手縫い針', 'ボタン付け糸（または2本どりの普通糸）', 'はさみ'],
    steps: [
      '元の位置（糸の跡）に表から針を入れて小さく1針すくう',
      'ボタン穴に糸を3〜4回通す。生地とボタンの間に2〜3mmのすき間を残す',
      'すき間に糸を3〜4回巻きつけて「足」を作る',
      '裏へ針を出して玉止めする',
    ],
    refs: [],
  },
  {
    id: 'pill', kind: 'repair', title: '毛玉を取ってきれいに戻す',
    summary: '毛玉取り器やブラシで表面を整えると、見た目の印象が大きく変わる。',
    categories: ['ニット', 'Tシャツ', 'その他', 'コート'], solves: ['毛玉', '毛羽立ち'],
    difficulty: '低', minutes: 15,
    tools: ['電動毛玉取り器（またはカミソリ・毛玉取りブラシ）', '洋服ブラシ'],
    steps: [
      '平らな台の上に服を広げ、しわを伸ばす',
      '毛玉取り器を生地に軽く当て、力を入れずに円を描くように動かす',
      '取れた毛くずを洋服ブラシで払う',
      '着るときにこすれる部分（脇・袖）を重点的に。予防は裏返して洗濯ネットで洗う',
    ],
    tips: ['やりすぎると生地が薄くなるので軽く何回かに分ける'],
    refs: [],
  },
  {
    id: 'dye', kind: 'repair', title: '染め直しで色あせを戻す',
    summary: '家庭用染料（ダイロン等）で色あせた服を濃い色に染め直す。',
    categories: 'all', solves: ['色あせ', '日焼け', '黄ばみ', 'くすみ'],
    difficulty: '中', minutes: 90,
    tools: ['家庭用染料（80℃用「ダイロンマルチ」または40℃用「プレミアムダイ」など）', '塩', 'ゴム手袋', 'バケツ・ボウル', 'トング', '色止め剤（任意）'],
    steps: [
      '服を洗剤で洗い、汚れや糊を落としておく（ムラ防止）',
      '染料と塩を説明書の分量どおりお湯に溶かす',
      '服を濡らしてから染料液に入れ、ムラにならないよう撹拌しながら指定時間つける',
      '水が透明になるまですすぎ、脱水して陰干しする',
    ],
    tips: ['シミ・日焼け・漂白剤の色抜けは隠しきれないことがある', '綿・麻・レーヨンは染まりやすく、ポリエステルは染まりにくい', '元より濃い色にしか染められない'],
    services: ['rewear'],
    refs: [{ label: '染め直しの実践記録（ダイロン）', url: 'https://blog.skeg.jp/archives/2018/11/gramicci-dye-review.html' }],
  },

  // ───────── リメイク ─────────
  {
    id: 'tshirt-bag', kind: 'remake', title: 'Tシャツを切るだけエコバッグ',
    summary: '袖と首回りを切り落とし、裾を結ぶだけ。縫わずに10分で作れる。',
    categories: ['Tシャツ'], solves: ['首回り', '袖', '伸び', 'シミ'],
    difficulty: '低', minutes: 15, noSew: true,
    tools: ['はさみ', '定規', 'チャコペン'],
    steps: [
      'Tシャツを裏返して平らに置き、両袖を縫い目の内側で切り落とす',
      '首回りを大きくU字に切り取り、持ち手の形にする',
      '裾から8〜10cmの位置まで、2〜3cm幅で切り込みを入れてフリンジにする',
      '前後のフリンジを2本ずつ固結びし、隣同士をさらに結んで底をふさぐ',
      '表に返せば、結び目が内側に隠れたバッグになる',
    ],
    refs: [
      { label: 'ライフハッカー：Tシャツからエコバッグ', url: 'https://www.lifehacker.jp/article/091208_ecobag/' },
      { label: '家電Watch：古いTシャツをリメイク', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1161344.html' },
    ],
  },
  {
    id: 'tshirt-yarn', kind: 'remake', title: 'Tシャツヤーンで編み小物',
    summary: 'Tシャツをひも状に切った「Tシャツヤーン」で、かぎ針編みのポーチやマットを作る。',
    categories: ['Tシャツ'], solves: ['シミ', '首回り', '伸び', '色あせ'],
    difficulty: '中', minutes: 120,
    tools: ['はさみ（ロータリーカッター）', 'かぎ針（10〜15mm）', '定規'],
    steps: [
      '袖と首回りを切り落とし、胴体の筒だけにする',
      '筒を平らにして、片側の端を3cmほど残して2〜3cm幅で切り込みを入れる',
      '筒を開き、残した部分を斜めにつなぐように切ると1本の長いひもになる',
      'ひもを軽く引っぱると端が丸まり、糸のようになる',
      'かぎ針で鎖編み→細編みでポーチやコースター、マットを編む',
    ],
    refs: [
      { label: 'Oggi：Tシャツヤーンの作り方', url: 'https://oggi.jp/7697651' },
      { label: 'キナリノ：Tシャツヤーンで小物作り', url: 'https://kinarino.jp/cat6/10408' },
    ],
  },
  {
    id: 'saki-ori', kind: 'remake', title: '裂き織り・織りマット',
    summary: '古布を細く裂いて横糸にし、織り機や厚紙の織り台でマットを織る。',
    categories: ['Tシャツ', 'シャツ', 'その他'], solves: ['シミ', '色あせ', '穴'],
    difficulty: '中', minutes: 180,
    tools: ['はさみ', '手織り機（厚紙＋たこ糸の簡易織り台でも可）', 'たこ糸などの縦糸'],
    steps: [
      '布を1.5〜2cm幅に裂く（Tシャツは切る）。端を斜めに縫う・結ぶなどしてつなぐ',
      '織り台に縦糸を張る',
      '裂いた布を縦糸に上・下と交互にくぐらせ、1段ごとに詰める',
      '好きな長さまで織ったら縦糸を2本ずつ結んで房にする',
    ],
    refs: [
      { label: 'クローバー：キッチンマットのレシピ（PDF）', url: 'https://clover.co.jp/wp-content/uploads/2022/10/recipe_weave_kitchenmat.pdf' },
      { label: 'クローバー：チェアマットのレシピ（PDF）', url: 'https://clover.co.jp/wp-content/uploads/2022/12/recipe_sdgs_chairmat.pdf' },
    ],
  },
  {
    id: 'nunozori', kind: 'remake', title: '布ぞうり（ルームシューズ）',
    summary: '裂いた布を編んで作る室内ばき。シーツ程度の薄い布が初心者向き。',
    categories: ['Tシャツ', 'シャツ', 'その他'], solves: ['シミ', '色あせ', '穴'],
    difficulty: '中', minutes: 150,
    tools: ['はさみ', '布ぞうり編み台（吸盤フック＋針金ハンガーで代用可）', '芯にするひも'],
    steps: [
      '布を3〜4cm幅に裂き、つないで長いひもにする',
      '芯ひもを編み台にかけ、4本の縦芯を作る',
      '布ひもを縦芯に8の字に通しながら、かかとからつま先へ編み詰める',
      '鼻緒を布で作って取り付け、芯ひもを引いて形を整える',
    ],
    refs: [
      { label: 'All About：布ぞうりの作り方', url: 'https://allabout.co.jp/gm/gc/60543/' },
      { label: 'キナリノ：古布で布ぞうり', url: 'https://kinarino.jp/cat2/20522' },
    ],
  },
  {
    id: 'denim-tote', kind: 'remake', title: 'ジーンズをトートバッグに',
    summary: '脚の部分を筒のまま使い、ポケットや持ち手も同じ生地で作る丈夫なバッグ。',
    categories: ['パンツ'], solves: ['すり切れ', '膝', '形', 'サイズ'],
    difficulty: '中', minutes: 120,
    tools: ['裁ちばさみ', 'ミシン（デニム用針14〜16番）', 'まち針', 'チャコペン', 'リッパー'],
    steps: [
      '股下から脚を切り離し、硬い縫い目を避けて必要なパーツを切り出す',
      '脚の筒を好みの高さで切り、底になる側を縫い合わせてマチを作る',
      '残りの生地を細長く切り、四つ折りにして持ち手を2本作る',
      '後ろポケットをリッパーで外し、バッグの外側に縫い付ける',
      '入れ口を三つ折りにして縫い、持ち手を付ける',
    ],
    refs: [{ label: 'ねとらぼ：ジーンズからバッグを作る', url: 'https://nlab.itmedia.co.jp/cont/articles/3448333/' }],
  },
  {
    id: 'denim-shorts', kind: 'remake', title: 'ジーンズを切りっぱなしショートパンツに',
    summary: '膝の破れや丈の古さを、カットして解決。縫わずにできる。',
    categories: ['パンツ'], solves: ['膝', '裾', 'すり切れ', '丈', '形'],
    difficulty: '低', minutes: 20, noSew: true,
    tools: ['裁ちばさみ', 'チャコペン', '定規'],
    steps: [
      'はいて、好みの丈より3〜4cm長い位置にチャコで印をつける',
      '脱いで平らに置き、内股側が少し長くなるように斜めに線を引く',
      '片脚を切ったら半分に折って、もう片脚を同じ形で切る',
      '一度洗濯すると裾がほつれて自然なフリンジになる',
    ],
    refs: [],
  },
  {
    id: 'shirt-apron', kind: 'remake', title: 'シャツをエプロンに',
    summary: '前身頃のボタンやポケットを生かして、袖を腰ひもにする。',
    categories: ['シャツ'], solves: ['襟', '袖口', '形', 'サイズ'],
    difficulty: '中', minutes: 60,
    tools: ['裁ちばさみ', '針と糸（またはミシン）', 'まち針', 'チャコペン'],
    steps: [
      '両袖を付け根から切り離す（あとで腰ひもに使う）',
      '後ろ身頃を切り離し、前身頃だけにする。ボタンは留めたまま',
      '前身頃の上端をカーブに切り、端を三つ折りにして縫う',
      '袖を縦に切り開いて細長い布にし、四つ折りで縫って腰ひもと首ひもを作る',
      'ひもを身頃の脇と上端に縫い付ける',
    ],
    refs: [],
  },
  {
    id: 'knit-felt', kind: 'remake', title: 'ウールのニットを縮絨（フェルト化）して小物に',
    summary: 'ウール100%のニットをお湯でもんで縮め、切ってもほつれない生地にする。',
    categories: ['ニット'], solves: ['穴', '虫食い', '毛玉', '伸び', '縮み'],
    difficulty: '中', minutes: 120,
    tools: ['ウール（毛）80%以上のニット', '洗剤', '洗濯機またはバケツ', 'はさみ', '針と毛糸'],
    steps: [
      '洗濯表示で素材がウール（毛）中心か確認する（化学繊維が多いと縮まない）',
      '40〜60℃のお湯と洗剤でもみ洗いする（洗濯機なら通常コースで数回）',
      '目が詰まって編み目が見えにくくなるまでくり返し、形を整えて干す',
      '乾いたら型紙に合わせて切り、コースター・ミトン・ポーチなどに仕立てる',
    ],
    tips: ['縮めすぎると戻せないので様子を見ながら'],
    refs: [{ label: 'All About：ウールが縮む理由と洗い方', url: 'https://allabout.co.jp/gm/gc/372484/' }],
  },
  {
    id: 'cushion', kind: 'remake', title: 'クッションカバー',
    summary: '前後の身頃を正方形に裁ち、シャツならボタンを開け口に生かす。',
    categories: ['シャツ', 'ニット', 'Tシャツ', 'その他'], solves: ['襟', '袖口', '形', 'サイズ'],
    difficulty: '低', minutes: 60,
    tools: ['裁ちばさみ', '針と糸（またはミシン）', 'メジャー', 'まち針'],
    steps: [
      '中身のクッションより縫い代分（各1cm）大きい正方形を2枚切り出す',
      'シャツならボタンが中央に来るように1枚を取る',
      '中表に合わせて四辺を縫い、角を斜めに切る',
      'ボタンを外して表に返し、クッションを入れる',
    ],
    refs: [],
  },
  {
    id: 'rag', kind: 'remake', title: 'ウエス（掃除用の布）にする',
    summary: 'ほかに使い道がない服の最終手段。綿の服は吸水性が高く、掃除に向く。',
    categories: 'all', solves: ['シミ', '穴', '破れ', '色あせ', '汚れ'],
    difficulty: '低', minutes: 10, noSew: true,
    tools: ['はさみ'],
    steps: [
      '洗濯して乾かす',
      'ボタン・ファスナー・タグなど硬い部分を切り取る',
      '20cm角ほどに切り分ける（綿のTシャツやシャツが最適）',
      '使い捨てで油汚れや窓拭きに使う',
    ],
    refs: [],
  },
  // ───────── 直す（追加） ─────────
  {
    id: 'stain', kind: 'repair', title: '酸素系漂白剤でシミを落とす',
    summary: '食べこぼしや皮脂のシミに、酸素系漂白剤をペースト状にして部分的に使う。',
    categories: 'all', solves: ['シミ', '汚れ', '食べこぼし', 'くすみ'],
    difficulty: '低', minutes: 30,
    tools: ['酸素系漂白剤（粉末または液体）', 'ぬるま湯', '古い歯ブラシまたは綿棒', 'タオル'],
    steps: [
      '洗濯表示を確認する（三角に2本線なら酸素系のみ可、×印なら漂白不可）',
      '目立たない場所に少量つけて、色落ちしないか確かめる',
      '粉末なら少量のぬるま湯で溶いてペースト状にし、シミに塗る',
      '裏にタオルを当て、歯ブラシで表から軽くたたいて汚れをタオルに移す',
      '10分ほど置いてからすすぎ、いつも通り洗濯する。落ちなければくり返す',
    ],
    tips: ['色柄物は10分以上つけ置きしない', 'ウール・シルクには使えない製品が多い。表示を確認', '時間が経ったシミほど落ちにくい'],
    services: ['stain-pro'],
    refs: [{ label: 'All About：酸素系漂白剤のシミ抜き', url: 'https://allabout.co.jp/gm/gc/483246/' }],
  },
  {
    id: 'yellowing', kind: 'repair', title: '襟・脇の黄ばみをつけ置きで落とす',
    summary: '皮脂や汗が酸化した黄ばみを、40℃前後のお湯と酸素系漂白剤のつけ置きで薄くする。',
    categories: ['シャツ', 'Tシャツ', 'その他'], solves: ['黄ばみ', '汗ジミ', '襟', 'くすみ'],
    difficulty: '低', minutes: 60,
    tools: ['酸素系漂白剤', '洗濯用洗剤', '洗面器', 'ゴム手袋'],
    steps: [
      '黄ばんだ部分に洗濯用洗剤を直接つけ、指でなじませる',
      '洗面器に40〜50℃のお湯をはり、表示どおりの量の酸素系漂白剤を溶かす',
      '服を沈めて30分〜1時間つけ置く（色柄物は短めに）',
      'よくすすいでから、いつも通り洗濯する',
    ],
    tips: ['お湯の温度は洗濯表示の上限を超えない', '予防は着たらすぐ洗うこと'],
    services: ['stain-pro'],
    refs: [{ label: 'アイリスプラザ：黄ばみ・シミの落とし方', url: 'https://www.irisplaza.co.jp/media/A13896177220' }],
  },
  {
    id: 'unshrink', kind: 'repair', title: '縮んだニットをトリートメントで戻す',
    summary: '洗濯で縮んだウールのニットを、ヘアトリートメントで繊維をほぐして伸ばす。',
    categories: ['ニット'], solves: ['縮み', '縮んだ', 'サイズ', '硬く'],
    difficulty: '低', minutes: 60,
    tools: ['ヘアトリートメント（ジメチコン・アモジメチコン入り）', '洗面器', 'バスタオル', 'スチームアイロン'],
    steps: [
      '洗面器に約2Lのぬるま湯をはり、トリートメントを約15g溶かす',
      'ニットを30分ほど浸す',
      '軽く押して水を切り、バスタオルで挟んで水気を取る',
      '元の形に手で引っぱって整え、平らに置いて陰干しする',
      '8割ほど乾いたら、スチームを当てながら少しずつ伸ばして形を整える',
    ],
    tips: ['フェルト化が進んだものは完全には戻らない', 'すすがずにそのまま干してよい'],
    refs: [
      { label: 'KOMEHYO：縮んだニットの戻し方', url: 'https://komehyo.jp/komeru/829' },
      { label: '週刊女性PRIME：縮んだセーターを戻す方法', url: 'https://www.jprime.jp/articles/print/25732' },
    ],
  },
  {
    id: 'elastic', kind: 'repair', title: 'ウエストのゴムを入れ替える',
    summary: '伸びたウエストゴムを新しいゴムに交換して、ずり落ちを直す。',
    categories: ['パンツ', 'その他'], solves: ['ゴム', 'ウエスト', '伸び', 'ゆるい'],
    difficulty: '低', minutes: 30,
    tools: ['平ゴム（元と同じ幅）', 'ゴム通し（大きめの安全ピンで代用可）', 'リッパー', '洗濯ばさみ', '針と糸'],
    steps: [
      'ゴム通し口を探す。なければ脇の縫い目をゴム幅＋1〜1.5cmだけリッパーでほどく',
      '古いゴムを少し引き出して切り、端に新しいゴムを縫い付けておく',
      '古いゴムを引き抜きながら新しいゴムを通す（端は洗濯ばさみで止めておく）',
      'はいて長さを決め、両端を1.5cm重ねてしっかり縫う',
      'ほどいた縫い目を手縫いで閉じる',
    ],
    tips: ['ゴムは短すぎるより少し長めにして調整する', '縫うときはゴムと布を伸ばしながら縫うとしわが寄らない'],
    refs: [{ label: '家電Watch：ウエストゴムの交換方法', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1162353.html' }],
  },
  {
    id: 'shorten', kind: 'repair', title: 'パンツの裾上げ（丈を短くする）',
    summary: 'サイズが合わない丈を、手縫いのまつり縫いで短くする。',
    categories: ['パンツ'], solves: ['丈', 'サイズ', '長い', '裾'],
    difficulty: '中', minutes: 60,
    tools: ['裁ちばさみ', 'チャコペン', 'メジャー', 'まち針', '手縫い針と同色の糸', 'アイロン'],
    steps: [
      '靴をはいてパンツをはき、仕上がりの丈にまち針で印をつける',
      '脱いで裏返し、仕上がり線をチャコで引く。その下4cmを残して切る（元の裾が残せる場合は折り上げだけでもよい）',
      '端から1cmを折り、さらに仕上がり線で折ってアイロンで押さえる',
      'まつり縫いで一周縫い、表から縫い目が目立たないか確かめる',
    ],
    tips: ['ジーンズは厚くて手縫いが大変なので、お直し店に頼むのも手（1,000円前後が目安）'],
    services: ['repair-shop'],
    refs: [],
  },
  {
    id: 'collar', kind: 'repair', title: 'よれた首回りを整える',
    summary: '伸びて波打ったTシャツの首回りを、スチームと手で縮めて整える。',
    categories: ['Tシャツ', 'ニット'], solves: ['首回り', '襟', 'よれ', '伸び'],
    difficulty: '低', minutes: 15,
    tools: ['スチームアイロン', 'タオル'],
    steps: [
      '首回りを指で寄せるようにして、元の形より少し小さくまとめる',
      'アイロンを浮かせたまま、スチームをたっぷり当てる',
      '熱いうちに手で形を整え、平らな場所で冷めるまで置く',
      '直らないときは襟ぐりを細く折り返してまつる（見た目が変わる）',
    ],
    tips: ['ゴムが入っていないTシャツは完全には戻らないことがある', '予防は首を伸ばさない脱ぎ方と、ハンガーを首から入れないこと'],
    refs: [],
  },

  // ───────── リメイク（追加） ─────────
  {
    id: 'legwarmer', kind: 'remake', title: 'セーターの袖をレッグウォーマーに',
    summary: '袖を切り落として、切り口を処理するだけ。ニットの伸縮でずり落ちにくい。',
    categories: ['ニット'], solves: ['穴', '毛玉', '形', '虫食い', 'サイズ'],
    difficulty: '低', minutes: 30,
    tools: ['裁ちばさみ', 'ほつれ止め液または針と糸', 'まち針'],
    steps: [
      '袖を付け根から切り離す（片袖ずつ同じ長さに）',
      '切り口がほどけないよう、ほつれ止め液を塗るか、端を2cm折ってかがり縫いする',
      '袖口側を足首側にして履く',
      '余った身頃はネックウォーマーやクッションカバーに使える',
    ],
    tips: ['ニットは切るとほどけやすいので、切る前にミシンで2本線を縫っておくと安心'],
    refs: [
      { label: 'BE-PAL：袖を切ってレッグウォーマーに（読者投稿）', url: 'https://www.bepal.net/archives/210007' },
      { label: 'ねとらぼ：カシミヤセーターをマフラーとネックウォーマーに', url: 'https://nlab.itmedia.co.jp/cont/articles/4056846/' },
    ],
  },
  {
    id: 'neckwarmer', kind: 'remake', title: 'セーターの胴をネックウォーマーに',
    summary: '胴回りを輪のまま切り出し、上下の端を折り返して縫う。',
    categories: ['ニット'], solves: ['袖', '形', 'サイズ', '毛玉'],
    difficulty: '低', minutes: 40,
    tools: ['裁ちばさみ', '針と糸', 'まち針'],
    steps: [
      '胴回りを、高さ25〜30cmの輪になるように切り出す（裾のゴム編み部分を使うと楽）',
      '輪のまま頭が通るか確かめ、大きすぎるときは脇で幅を詰めて縫う',
      '切り口を2cm内側に折り、かがり縫いでほどけないよう止める',
    ],
    refs: [{ label: 'ねとらぼ：カシミヤセーターのリメイク', url: 'https://nlab.itmedia.co.jp/cont/articles/4056846/' }],
  },
  {
    id: 'kids-tee', kind: 'remake', title: '大人のTシャツを子ども服に',
    summary: '手持ちの子ども服を型紙がわりに、大人のTシャツから小さく切り出す。裾の始末をそのまま使える。',
    categories: ['Tシャツ'], solves: ['サイズ', '形', '首回り'],
    difficulty: '中', minutes: 90,
    tools: ['子ども服（型紙がわり）', '裁ちばさみ', 'チャコペン', 'ミシン（ニット用針・糸）', 'まち針'],
    steps: [
      '大人のTシャツを平らに置き、子ども服の裾をTシャツの裾に合わせて重ねる',
      '子ども服の形に1cmの縫い代をつけて、前後2枚を切り出す（袖も同様）',
      '肩→袖付け→脇の順に中表で縫う',
      '首回りは残りの生地で細い帯を作って付けるか、折り返して縫う',
    ],
    tips: ['元の裾の縫い目を残すと、裾の始末がいらない', '伸びる生地はニット用の針と糸で縫う'],
    refs: [],
  },
  {
    id: 'kurumi', kind: 'remake', title: '端切れでくるみボタンのヘアゴム・ブローチ',
    summary: '服の気に入っている柄の部分を小さく残す。100円ショップのキットで作れる。',
    categories: 'all', solves: ['シミ', '穴', '色あせ', '形', '思い出'],
    difficulty: '低', minutes: 20,
    tools: ['くるみボタンキット（打ち具つき）', 'はさみ', 'ヘアゴムまたはブローチピン', '手芸用ボンド'],
    steps: [
      'キットの型紙に合わせて、柄のきれいな部分を円く切る',
      '打ち具に布とボタンの表パーツをセットして押し込み、裏パーツをはめる',
      'ボタンの足にヘアゴムを通すか、裏にブローチピンをボンドで付ける',
    ],
    tips: ['薄手の綿や麻が作りやすい。厚手のニットは不向き'],
    refs: [
      { label: 'キナリノ：くるみボタンで作るアクセサリー', url: 'https://kinarino.jp/cat2/8578' },
      { label: '家電Watch：ハギレで作る花のブローチ', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1163046.html' },
    ],
  },
  {
    id: 'flower', kind: 'remake', title: '端切れで布花のブローチ',
    summary: '円く切った布を花びらにして重ね、中心にボタンを付ける。',
    categories: 'all', solves: ['シミ', '穴', '形', '思い出'],
    difficulty: '低', minutes: 40,
    tools: ['はさみ', '針と糸', 'ボタンまたはくるみボタン', 'ブローチピン'],
    steps: [
      '直径7cmほどの円を5枚切る',
      '1枚を半分、さらに半分に折り、角を並縫いでつなぐ。5枚続けて糸を通す',
      '糸を引き絞って花の形にし、輪にして止める',
      '中心にボタンを縫い付け、裏にブローチピンを付ける',
    ],
    refs: [{ label: '家電Watch：ハギレで作る花のブローチ', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1162981.html' }],
  },
  {
    id: 'tie-shushu', kind: 'remake', title: 'ネクタイをシュシュに',
    summary: '光沢のあるネクタイ生地を、輪にしてゴムを通すだけのシュシュにする。',
    categories: ['その他'], solves: ['形', '思い出', '使わない'],
    difficulty: '低', minutes: 40,
    tools: ['ネクタイ1本', '平ゴムまたはヘアゴム', 'リッパー', '針と糸', '安全ピン'],
    steps: [
      'ネクタイの幅の広い部分を40〜50cm切り出し、裏の縫い目をほどいて芯を抜く',
      '筒状に戻して縫い、表に返す',
      'ゴムを安全ピンで通し、ゴムの端どうしを結ぶ',
      '筒の両端を中に折り込んでまつり縫いでつなぎ、輪にする',
    ],
    refs: [{ label: 'All About：シュシュの基本の作り方', url: 'https://allabout.co.jp/gm/gl/21324/2' }],
  },
  {
    id: 'kimono', kind: 'remake', title: '着物をほどいて小物に',
    summary: '着物は直線の布の組み合わせなので、ほどくと大きな布になる。まず小物から。',
    categories: ['その他'], solves: ['思い出', '形', 'シミ', '虫食い'],
    difficulty: '中', minutes: 180,
    tools: ['リッパー', '裁ちばさみ', 'アイロン', '針と糸（またはミシン）', '接着芯（薄い生地の補強用）'],
    steps: [
      '縫い目をリッパーでほどき、袖・身頃・衿などのパーツに分ける',
      '手洗いかドライで洗い、アイロンで縫い目の跡を伸ばす',
      'シミや虫食いを避けて、使える部分を切り出す',
      '巾着、ポーチ、コースターなど直線縫いの小物から作る',
    ],
    tips: ['正絹は洗うと縮むことがある。はじめは木綿やウールの着物が扱いやすい', '袋帯は芯を抜くとバッグやジャケットにも使える'],
    services: ['remake-order'],
    refs: [
      { label: 'All About：不要な服で作る小物', url: 'https://allabout.co.jp/gm/gc/53236' },
      { label: 'ねとらぼ：帯のリメイク', url: 'https://nlab.itmedia.co.jp/nl/articles/2503/27/news039.html' },
    ],
  },
  {
    id: 'denim-coaster', kind: 'remake', title: 'ジーンズの端切れでコースター・鍋つかみ',
    summary: '厚くて丈夫なデニムは、重ねて縫うだけで熱に強い台所小物になる。',
    categories: ['パンツ'], solves: ['膝', '穴', 'すり切れ', '形'],
    difficulty: '低', minutes: 40,
    tools: ['裁ちばさみ', 'ミシン（デニム用針）または太めの手縫い糸', '定規', 'チャコペン'],
    steps: [
      '傷んだ部分を避けて、12cm角（コースター）や18cm角（鍋つかみ）を切り出す',
      '2〜3枚重ね、縁から5mm内側を一周縫う',
      '縁を少しほつれさせてフリンジにするか、バイアステープでくるむ',
      '鍋つかみは角に布ループを付けると掛けられる',
    ],
    refs: [],
  },
  {
    id: 'scarf-bag', kind: 'remake', title: 'スカーフ・大判の布を結ぶだけバッグに',
    summary: '正方形の布の角を結ぶだけ。縫わずにエコバッグになる。',
    categories: ['その他'], solves: ['使わない', '形', '色'],
    difficulty: '低', minutes: 5, noSew: true,
    tools: ['正方形のスカーフ・大判ハンカチ（70cm角以上）'],
    steps: [
      '布を裏を上にして広げ、三角に折る',
      '左右の角をそれぞれ固結びする（ここが底のマチになる）',
      '内側に返し、残った2つの角を結んで持ち手にする',
    ],
    tips: ['薄い布は重い物に向かない'],
    refs: [],
  },
  {
    id: 'zipper', kind: 'repair', title: '閉まらない・かむファスナーを直す',
    summary: '交換の前に、潤滑・布のかみ込み除去・スライダーの締め直しで直ることが多い。',
    categories: ['パンツ', 'ジャケット', 'コート', 'その他'], solves: ['ファスナー', 'チャック', '閉まらない'],
    difficulty: '低', minutes: 15,
    tools: ['鉛筆（芯の黒鉛）または固形石けん', 'ラジオペンチ', '当て布'],
    steps: [
      '布や糸をかんでいないか確認し、ゆっくり逆方向に動かして外す',
      'ムシ（かみ合う部分）に鉛筆の芯や固形石けんをこすりつけて滑りを良くする',
      '閉めても後ろから開いてしまう場合は、スライダーの左右を当て布ごとペンチで少しずつ挟んで締める',
      '下止めが外れている・ムシが欠けている場合は、お直し店でファスナー交換を頼む',
    ],
    tips: ['締めすぎると動かなくなるので少しずつ', 'ズボンのファスナー交換は店で1,200〜1,800円前後が目安'],
    services: ['repair-shop'],
    refs: [
      { label: 'ライフハッカー：動かないファスナーの直し方', url: 'https://www.lifehacker.jp/article/how-to-fix-a-stuck-zipper/' },
      { label: 'iFixit：ファスナーの修理', url: 'https://jp.ifixit.com/Topic/Zipper' },
    ],
  },
  {
    id: 'down-tape', kind: 'repair', title: 'ダウンの穴を補修テープでふさぐ',
    summary: '羽毛が出てくる小さな穴を、ナイロン用の補修テープで止める。',
    categories: ['ジャケット', 'コート'], solves: ['穴', '破れ', '羽毛', 'ダウン'],
    difficulty: '低', minutes: 10, noSew: true,
    tools: ['ナイロン用補修テープ（ダウン・アウトドア用）', 'はさみ', 'アルコールまたは中性洗剤（汚れ落とし）'],
    steps: [
      '飛び出した羽毛は引き抜かず、内側に押し戻す',
      '穴のまわりの汚れや油分をふき取り、乾かす',
      'テープを穴より1cm大きく、角を丸く切る',
      '空気を抜くように中心から外へ押さえて貼り、しばらく手で温めて密着させる',
    ],
    tips: ['テープは応急処置。大きな破れはメーカーや専門店のリペアへ', '洗濯するとはがれやすくなる'],
    services: ['brand-repair'],
    refs: [{ label: 'iFixit：ダウンジャケットを補修テープで直す', url: 'https://jp.ifixit.com/Guide/Patch+a+Patagonia+Down+Jacket+with+Repair+Tape/19431' }],
  },
  {
    id: 'repellent', kind: 'repair', title: '撥水を復活させる',
    summary: '水を吸うようになったアウターに、撥水剤と熱処理で撥水性を戻す。',
    categories: ['ジャケット', 'コート'], solves: ['撥水', '水を吸う', '雨'],
    difficulty: '低', minutes: 60,
    tools: ['衣類用撥水剤（洗濯機用またはスプレー）', '乾燥機または低温のアイロン', '当て布'],
    steps: [
      '表面に水をかけ、玉にならずにしみ込むか確かめる',
      '汚れがあると撥水剤がつきにくいので、表示どおりに洗う',
      '撥水剤を表示どおりに使う（洗濯機で浸すタイプか、スプレーを均一にかける）',
      '乾燥機の標準温度、またはあて布をして低温のアイロンで熱を加えて定着させる',
    ],
    tips: ['洗濯表示で乾燥機・アイロンが使えるか必ず確認'],
    services: ['brand-repair'],
    refs: [{ label: 'iFixit：撥水加工のやり直し', url: 'https://jp.ifixit.com/Guide/How+to+Reapply+Durable+Water+Repellent+Finish+to+a+Waterproof+Jacket/24190' }],
  },
  {
    id: 'fukin', kind: 'remake', title: '刺し子ふきんを作る',
    summary: '綿のTシャツやシャツの布を重ね、並縫いの刺し子で丈夫な台ふきんにする。',
    categories: ['Tシャツ', 'シャツ', 'その他'], solves: ['シミ', '色あせ', '穴', '形'],
    difficulty: '低', minutes: 90,
    tools: ['刺し子針', '刺し子糸', 'チャコペン', '定規', '裁ちばさみ'],
    steps: [
      '綿の薄い布を約35cm角に2枚切り、中表に合わせて返し口を残して縫い、表に返す',
      'チャコペンで1〜2cm間隔の線や格子を下書きする',
      '線に沿って並縫いで刺していく。糸は引きすぎない',
      '一周縫って返し口をとじ、洗って下書きを消す',
    ],
    tips: ['綿100%が吸水が良い', '布が歪むので刺しゅう枠は使わない'],
    refs: [
      { label: 'キナリノ：刺し子ふきんの作り方', url: 'https://kinarino.jp/cat6/44345' },
      { label: 'YOKKA：100円ショップで刺し子', url: 'https://www.veltra.com/jp/yokka/article/100yen-shop-sashiko-handmade/' },
    ],
  },
  {
    id: 'patchwork', kind: 'remake', title: '思い出の服をパッチワークのブランケットに',
    summary: 'サイズアウトした子ども服などを四角に切ってつなぎ、1枚の布にする。',
    categories: 'all', solves: ['思い出', 'サイズ', 'シミ', '穴'],
    difficulty: '高', minutes: 600,
    tools: ['裁ちばさみ（ロータリーカッター）', '定規', 'ミシン', '裏布', 'アイロン', 'まち針'],
    steps: [
      '服をほどいて平らな布にし、アイロンで整える',
      '同じ大きさ（例：12cm角＋縫い代1cm）の四角に切りそろえる',
      '色の並びを決め、横一列ずつ縫い合わせてから、列どうしを縫い合わせる',
      '縫い代をアイロンで割り、裏布と中表に合わせて周りを縫い、表に返して返し口をとじる',
      '表と裏がずれないよう、つなぎ目の上を数か所縫い止める',
    ],
    tips: ['伸びる生地は接着芯を貼ってから切ると扱いやすい', 'はじめは小さめ（60cm角）が完成しやすい'],
    services: ['remake-order'],
    refs: [
      { label: 'ねとらぼ：子ども服をパッチワークで作り直す', url: 'https://nlab.itmedia.co.jp/cont/articles/3951728/' },
      { label: 'All About：端切れで作るブランケット', url: 'https://allabout.co.jp/gm/gc/446587/' },
    ],
  },
  {
    id: 'shirt-dress', kind: 'remake', title: '大人のワイシャツを子どものワンピースに',
    summary: 'ワイシャツの前立て・ボタンをそのまま生かして、子ども用の服に仕立て直す。',
    categories: ['シャツ'], solves: ['サイズ', '形', '襟', '袖口'],
    difficulty: '高', minutes: 180,
    tools: ['子ども服の型紙（または手持ちの服）', '裁ちばさみ', 'ミシン', 'チャコペン', 'まち針', 'アイロン'],
    steps: [
      'ワイシャツをほどかずに平らに置き、前立てが中心に来るよう型紙を当てる',
      '身頃・袖を縫い代をつけて切り出す（裾はシャツの裾を生かすと始末がいらない）',
      '肩→袖→脇の順に縫い、襟ぐりをバイアステープで始末する',
      'ボタンはシャツのものをそのまま使う',
    ],
    refs: [{ label: '家電Watch：ワイシャツを子ども服にリメイク', url: 'https://kaden.watch.impress.co.jp/docs/column/lifestyle/1163259.html' }],
  },
  {
    id: 'pincushion', kind: 'remake', title: '小さな端切れでピンクッション（針刺し）',
    summary: '手のひらサイズの布で作れる、もっとも簡単な小物。',
    categories: 'all', solves: ['シミ', '穴', '思い出', '形'],
    difficulty: '低', minutes: 20,
    tools: ['はさみ', '針と糸', '手芸綿（古いTシャツの切れ端でも可）'],
    steps: [
      '10×20cmほどの布を中表に二つ折りにする',
      '返し口を残して周りを縫い、表に返す',
      '綿をかたく詰め、返し口をまつり縫いでとじる',
    ],
    refs: [{ label: 'キナリノ：手縫いの小物', url: 'https://kinarino.jp/cat6/40582' }],
  },
  {
    id: 'mini-basket', kind: 'remake', title: 'シャツの布テープで小物入れを編む',
    summary: 'シャツを細く裂いてテープにし、編んで小物入れにする。',
    categories: ['シャツ', 'Tシャツ'], solves: ['シミ', '色あせ', '形'],
    difficulty: '中', minutes: 120,
    tools: ['はさみ', 'クリップ', '厚紙（底板）'],
    steps: [
      'シャツを2〜3cm幅のテープ状に切り、端を斜めに縫ってつなぐ',
      '縦になるテープを放射状に置き、中心を留める',
      '横のテープを上下交互にくぐらせて底を編み、立ち上げて側面を編む',
      '最後に縦テープを内側に折り込んで留める',
    ],
    refs: [{ label: 'クローバー：古着リメイクの小物入れ（PDF）', url: 'https://clover.co.jp/wp-content/uploads/2023/06/SDGs_minikago.pdf' }],
  },
];

export const GUIDES: Guide[] = [...BASE, ...ARTICLES];

/** 判定結果に合う方法を探す（種類が合うもの → 傷みに効くものを優先） */
export function matchGuides(kind: GuideKind, category: GarmentCategory | null, damages: string[], limit = 3): Guide[] {
  return GUIDES.filter((g) => g.kind === kind && (!category || g.categories === 'all' || g.categories.includes(category)))
    .map((g) => ({ g, score: g.solves.filter((s) => damages.some((d) => d.includes(s))).length * 2 + (g.categories === 'all' ? 0 : 1) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.g);
}
