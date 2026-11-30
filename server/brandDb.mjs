// ブランドのデータベース（SQLite、Node 標準の node:sqlite）。読み取り専用で開き、検索・照合の窓口を出す。
//   GET /api/brands/status            件数・出典・作成日
//   GET /api/brands/search?q=&tier=&limit=&offset=
//   GET /api/brands/match?text=       AIが読んだブランド表記 → いちばん近いブランド
//   GET /api/brands/get?id=
// データベースは scripts/brands/build-db.mjs で作る（data/brands.sqlite）。無ければ 503 を返し、アプリは内蔵データだけで動く。
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAscii, norm } from './norm.mjs';

let DatabaseSync = null;
try {
  ({ DatabaseSync } = createRequire(import.meta.url)('node:sqlite'));
} catch {
  // Node 22.5 未満の実行環境でも起動を止めず、内蔵の確認済みブランドデータへフォールバックする
}

const COLS = 'b.id, b.name, b.name_ja, b.aliases, b.tier, b.tier_src, b.p, b.r, b.risk, b.outer, b.country, b.founded, b.parent, b.website, b.wiki_en, b.wiki_ja, b.descr, b.qid, b.links, b.sources, b.curated, b.logo';

function toJson(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    nameJa: row.name_ja,
    aliases: JSON.parse(row.aliases || '[]'),
    tier: row.tier,
    tierSrc: row.tier_src,
    p: row.p,
    r: row.r,
    risk: row.risk || '',
    outer: !!row.outer,
    origin: row.country || '',
    founded: row.founded,
    parent: row.parent,
    website: row.website,
    wikiEn: row.wiki_en,
    wikiJa: row.wiki_ja,
    desc: row.descr,
    qid: row.qid,
    links: row.links,
    sources: JSON.parse(row.sources || '[]'),
    curated: !!row.curated,
    logo: row.logo ?? null,
  };
}

function trigrams(s) {
  const t = new Set();
  for (let i = 0; i + 3 <= s.length; i++) t.add(s.slice(i, i + 3));
  return t;
}
function dice(a, b) {
  const A = trigrams(a);
  const B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return (2 * n) / (A.size + B.size);
}

export function openBrandDb(file) {
  if (!DatabaseSync || !existsSync(file)) return null;
  const db = new DatabaseSync(file, { readOnly: true });
  const q = {
    meta: db.prepare('SELECT k, v FROM meta'),
    byKey: db.prepare(`SELECT ${COLS} FROM brand_key k JOIN brand b ON b.id = k.brand_id WHERE k.key = ? ORDER BY b.curated DESC, b.links DESC LIMIT 1`),
    get: db.prepare(`SELECT ${COLS} FROM brand b WHERE b.id = ?`),
    tierCount: db.prepare('SELECT tier, COUNT(*) n FROM brand GROUP BY tier'),
  };
  const meta = Object.fromEntries(q.meta.all().map((r) => [r.k, r.v]));
  const tiers = Object.fromEntries(q.tierCount.all().map((r) => [r.tier, r.n]));

  function keysIn(list) {
    if (!list.length) return [];
    const ph = list.map(() => '?').join(',');
    return db.prepare(`SELECT k.key, ${COLS} FROM brand_key k JOIN brand b ON b.id = k.brand_id WHERE k.key IN (${ph})`).all(...list);
  }

  return {
    status() {
      return {
        available: true, total: Number(meta.total || 0), curated: Number(meta.curated || 0), products: Number(meta.products || 0),
        productsWikidata: Number(meta.productsWikidata || 0), companies: Number(meta.companies || 0), sources: JSON.parse(meta.sources || '{}'), builtAt: meta.builtAt, tiers,
      };
    },
    products(id) {
      return db
        .prepare('SELECT name, aliases, code, category, years, mult, descr, qid, wiki_en, wiki_ja, source, colors, image FROM product WHERE brand_id = ? ORDER BY source = ? DESC, links DESC, name LIMIT 300')
        .all(Number(id), 'curated')
        .map((p) => ({ ...p, aliases: JSON.parse(p.aliases || '[]') }));
    },
    get(id) {
      return toJson(q.get.get(Number(id)));
    },
    /** AIが読んだ表記から、いちばん近いブランドを探す */
    match(text) {
      const n = norm(text);
      if (!n) return null;
      const exact = q.byKey.get(n);
      if (exact) return { brand: toJson(exact), how: 'exact', score: 1 };
      // 文章の中に含まれるブランド名（長いものを優先）
      const subs = new Set();
      for (let i = 0; i < n.length; i++)
        for (let j = i + 2; j <= Math.min(n.length, i + 40); j++) {
          const s = n.slice(i, j);
          if (s.length >= (isAscii(s) ? 4 : 3)) subs.add(s);
        }
      const hits = [];
      const arr = [...subs];
      for (let i = 0; i < arr.length; i += 400) hits.push(...keysIn(arr.slice(i, i + 400)));
      if (hits.length) {
        hits.sort((a, b) => b.key.length - a.key.length || b.curated - a.curated || b.links - a.links);
        return { brand: toJson(hits[0]), how: 'contains', score: hits[0].key.length / n.length };
      }
      // つづりが少し違う（3文字ずつの一致度）
      if (n.length >= 4) {
        const grams = [...trigrams(n)].map((g) => `"${g.replace(/"/g, '""')}"`);
        if (grams.length) {
          const cands = db
            .prepare(`SELECT k.key, ${COLS} FROM brand_fts f JOIN brand_key k ON k.brand_id = f.rowid JOIN brand b ON b.id = f.rowid WHERE brand_fts MATCH ? LIMIT 400`)
            .all(grams.join(' OR '));
          let best = null;
          for (const c of cands) {
            // 長さが大きく違うもの（hunter と bountyhunter など）は別物として扱う
            const ratio = Math.min(n.length, c.key.length) / Math.max(n.length, c.key.length);
            if (ratio < 0.7) continue;
            const sc = dice(n, c.key) + (c.curated ? 0.03 : 0) + Math.min(0.03, (c.links || 0) / 1000);
            if (!best || sc > best.sc) best = { sc, c };
          }
          // 短い名前は1文字違いでも別ブランドになりやすいので、より厳しく
          const need = n.length <= 5 ? 0.8 : 0.62;
          if (best && best.sc >= need) return { brand: toJson(best.c), how: 'fuzzy', score: Math.min(1, best.sc) };
        }
      }
      return null;
    },
    search(text, tier, limit = 40, offset = 0) {
      const n = norm(text);
      const lim = Math.min(200, Math.max(1, Number(limit) || 40));
      const off = Math.max(0, Number(offset) || 0);
      const tierSql = tier ? 'AND b.tier = ?' : '';
      const tierArg = tier ? [tier] : [];
      if (!n) {
        const total = db.prepare(`SELECT COUNT(*) n FROM brand b WHERE 1=1 ${tierSql}`).get(...tierArg).n;
        const rows = db.prepare(`SELECT ${COLS} FROM brand b WHERE 1=1 ${tierSql} ORDER BY b.curated DESC, b.links DESC, b.name LIMIT ? OFFSET ?`).all(...tierArg, lim, off);
        return { total, items: rows.map(toJson) };
      }
      if (n.length >= 3) {
        const m = `"${n.replace(/"/g, '""')}"`;
        const total = db.prepare(`SELECT COUNT(*) n FROM brand_fts f JOIN brand b ON b.id = f.rowid WHERE brand_fts MATCH ? ${tierSql}`).get(m, ...tierArg).n;
        const rows = db
          .prepare(
            `SELECT ${COLS}, (SELECT MIN(CASE WHEN k.key = ? THEN 0 WHEN k.key LIKE ? THEN 1 ELSE 2 END) FROM brand_key k WHERE k.brand_id = b.id) AS rank
             FROM brand_fts f JOIN brand b ON b.id = f.rowid WHERE brand_fts MATCH ? ${tierSql}
             ORDER BY rank, b.curated DESC, b.links DESC LIMIT ? OFFSET ?`,
          )
          .all(n, `${n}%`, m, ...tierArg, lim, off);
        return { total, items: rows.map(toJson) };
      }
      const rows = db
        .prepare(`SELECT DISTINCT ${COLS} FROM brand_key k JOIN brand b ON b.id = k.brand_id WHERE k.key LIKE ? ${tierSql} ORDER BY b.curated DESC, b.links DESC LIMIT ? OFFSET ?`)
        .all(`${n}%`, ...tierArg, lim, off);
      return { total: rows.length + off, items: rows.map(toJson) };
    },
  };
}

/** /api/brands/* の窓口（Vite の開発サーバーと本番サーバーの両方で使う） */
export function createBrandApi(file) {
  let db = null;
  let error = null;
  // ファイルがあとから作られても使えるよう、無いあいだは毎回開き直しを試す
  const ensure = () => {
    if (db) return db;
    try {
      db = openBrandDb(file);
      error = null;
    } catch (e) {
      error = e;
    }
    return db;
  };
  const send = (res, status, obj) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', status === 200 ? 'public, max-age=300' : 'no-store');
    res.end(JSON.stringify(obj));
  };
  return function brandApi(req, res, next) {
    const url = new URL(req.url || '/', 'http://x');
    if (!url.pathname.startsWith('/api/brands/')) return next ? next() : send(res, 404, { error: 'not found' });
    if (!ensure()) return send(res, 503, { available: false, error: error ? String(error.message) : 'ブランドのデータベースがありません（scripts/brands/build-db.mjs で作成）' });
    try {
      const p = url.pathname.slice('/api/brands/'.length);
      const sp = url.searchParams;
      if (p === 'status') {
        // 件数はデータベースを作り直すと変わるので、キャッシュさせない
        res.setHeader('Cache-Control', 'no-store');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.end(JSON.stringify(db.status()));
      }
      if (p === 'match') return send(res, 200, db.match((sp.get('text') || '').slice(0, 120)));
      if (p === 'search') return send(res, 200, db.search((sp.get('q') || '').slice(0, 80), sp.get('tier') || null, sp.get('limit'), sp.get('offset')));
      if (p === 'get') return send(res, 200, db.get(sp.get('id')));
      if (p === 'products') return send(res, 200, db.products(sp.get('id')));
      return send(res, 404, { error: 'not found' });
    } catch (e) {
      return send(res, 500, { error: String(e.message) });
    }
  };
}
