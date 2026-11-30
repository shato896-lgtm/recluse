// Wikimedia Commons の画像（ブランドのロゴ・商品の写真）。画像はアプリに保存せず、Commons の縮小画像をその場で表示する。
// どの画像も出典ページ（作者・ライセンスが書いてある）へのリンクを添える。

/** 縮小画像の URL（width は表示する幅のピクセル） */
export const commonsThumb = (file: string, width = 160) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, '_'))}?width=${width}`;

/** 画像の出典ページ（作者・ライセンス） */
export const commonsPage = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;
