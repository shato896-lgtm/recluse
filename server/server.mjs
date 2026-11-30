// 本番用の小さなサーバー（依存なし）。dist/ を配信し、/api/ai/* を Gemini に中継する。
// Cloud Run などで `node server/server.mjs` として動かす。APIキーは環境変数 GEMINI_API_KEY で渡す。
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAiProxy } from './aiProxy.mjs';
import { createBrandApi } from './brandDb.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT || 3000);
const aiProxy = createAiProxy(process.env);
const brandApi = createBrandApi(process.env.BRAND_DB_PATH || fileURLToPath(new URL('../data/brands.sqlite', import.meta.url)));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

async function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = normalize(join(root, urlPath));
  if (!file.startsWith(root)) {
    res.statusCode = 403;
    return res.end();
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(root, 'index.html'); // SPA
  }
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    if (file.includes(`${join('dist', 'assets')}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
}

createServer((req, res) => {
  if ((req.url || '').startsWith('/api/brands/')) return brandApi(req, res);
  if ((req.url || '').startsWith('/api/')) return aiProxy(req, res);
  return serveStatic(req, res);
}).listen(port, () => {
  console.log(`RECLUSE: http://localhost:${port}  (AI: ${process.env.GEMINI_API_KEY ? 'on' : 'off'})`);
});
