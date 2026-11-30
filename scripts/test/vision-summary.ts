// 写真の読み取りテストのまとめ（本物の写真 data/test-results/vision-real.json と、描いた服 vision-synth.json）
import { existsSync, readFileSync } from 'node:fs';

interface Row {
  from: string;
  variant: string;
  truth: { color?: string; pattern?: string; category?: string; defect?: string };
  got: Record<string, unknown>;
  ok: Record<string, boolean | null>;
}
const rate = (xs: Row[], k: string) => {
  const v = xs.map((x) => x.ok[k]).filter((x) => x !== null && x !== undefined);
  const yes = v.filter(Boolean).length;
  return v.length ? `${((yes / v.length) * 100).toFixed(1)}% (${yes}/${v.length})` : '-';
};
if (existsSync('data/test-results/vision-real.json')) {
  const j = JSON.parse(readFileSync('data/test-results/vision-real.json', 'utf8'));
  const rows: Row[] = j.rows;
  const clean = rows.filter((x) => x.variant === 'clean');
  const inj = rows.filter((x) => x.variant !== 'clean');
  console.log(`本物の写真：${clean.length}枚・${rows.length}回（${(j.ms / 1000).toFixed(0)}秒・読めなかった画像 ${j.errors}）`);
  console.log(`  服の形を見つけた ${rate(clean, 'found')}`);
  console.log(`  主な色（色のカテゴリ） ${rate(clean, 'color')} / 色のどれかに入る ${rate(clean, 'colorAny')}`);
  const colors = [...new Set(clean.filter((x) => x.truth.color).map((x) => x.truth.color!))];
  console.log('   ' + colors.map((c) => `${c} ${rate(clean.filter((x) => x.truth.color === c), 'color')}`).join(' / '));
  console.log(`  柄 ${rate(clean, 'pattern')}`);
  for (const p of ['ボーダー', '縞', 'チェック', 'ドット', '迷彩']) console.log(`   ${p} ${rate(clean.filter((x) => x.truth.pattern === p), 'pattern')}`);
  console.log(`  種類 ${rate(clean, 'category')}`);
  for (const c of ['Tシャツ', 'シャツ', 'パンツ', 'ニット', 'ジャケット', 'コート']) console.log(`   ${c} ${rate(clean.filter((x) => x.truth.category === c), 'category')}`);
  console.log(`  傷みのない写真で誤って傷みあり ${rate(clean, 'falseAlarm')}（服の形が見つかった写真だけ ${rate(clean.filter((x) => x.ok.found), 'falseAlarm')}）`);
  console.log(`  本物の傷みの写真：穴・破れ ${rate(clean.filter((x) => x.truth.defect === 'hole'), 'realDefect')} / 色あせ ${rate(clean.filter((x) => x.truth.defect === 'fade'), 'realDefect')}`);
  for (const d of ['hole', 'tear', 'stain', 'fade', 'yellow']) {
    const xs = inj.filter((x) => x.variant === d);
    console.log(`  足した${d} ${xs.length}: 見つけた ${rate(xs, 'defect')} / 場所も合う ${rate(xs, 'defectPlace')} / 上位3件に直し方 ${rate(xs, 'top3Fix')}`);
  }
}
if (existsSync('data/test-results/vision-synth.json')) {
  const j = JSON.parse(readFileSync('data/test-results/vision-synth.json', 'utf8'));
  console.log('\n描いた服：');
  console.log(j.summary.join('\n'));
}
