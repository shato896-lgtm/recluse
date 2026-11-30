import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error: プレーンな ESM モジュール（型定義なし）
import { createAiProxy } from './server/aiProxy.mjs';
// @ts-expect-error: プレーンな ESM モジュール（型定義なし）
import { createBrandApi } from './server/brandDb.mjs';

/** 開発中も本番と同じ /api/ai/* と /api/brands/* を使えるようにする。キーは .env.local の GEMINI_API_KEY（VITE_ なし＝ブラウザに出ない） */
function aiProxyPlugin(env: Record<string, string>): Plugin {
  const proxy = createAiProxy(env);
  // ブランドのデータベース（data/brands.sqlite）。無ければ /api/brands/* は 503 で、アプリは内蔵データだけで動く
  const brands = createBrandApi(env.BRAND_DB_PATH || 'data/brands.sqlite');
  return {
    name: 'recluse-ai-proxy',
    configureServer(server) {
      server.middlewares.use(brands);
      server.middlewares.use(proxy);
    },
    configurePreviewServer(server) {
      server.middlewares.use(brands);
      server.middlewares.use(proxy);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') } as Record<string, string>;
  const port = Number(env.PORT) || 3000;
  return {
    plugins: [react(), aiProxyPlugin(env)],
    server: { port, host: '0.0.0.0' },
    preview: { port, host: '0.0.0.0' },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const p = id.split(String.fromCharCode(92)).join('/');
            if (/node_modules\/(react|react-dom|scheduler)\//.test(p)) return 'react';
            if (p.includes('node_modules/lucide-react')) return 'icons';
            if (p.includes('/src/data/appraisal/')) return 'appraisal';
            return undefined;
          },
        },
      },
    },
  };
});
