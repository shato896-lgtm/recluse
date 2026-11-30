/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'mock' にすると常にデモ判定。APIキーはクライアントに置かない（サーバー側の GEMINI_API_KEY を使う） */
  readonly VITE_ANALYSIS_PROVIDER?: 'mock' | 'gemini';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
