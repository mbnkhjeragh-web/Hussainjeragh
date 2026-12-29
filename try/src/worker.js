// The server of the public tool on Cloudflare: results in D1, videos in R2, in pieces of 3 MB (person/set/0000, 0001, ...).
// Same addresses and answers as the Netlify version (web/netlify/functions/api.mjs), so the pages are the same.
const PIECE = 5 * 1024 * 1024;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const bad = (why, status = 400) => json({ error: why }, status);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const isId = s => typeof s === 'string' && /^[a-f0-9-]{36}$/.test(s);
const piece = (person, set, i) => person + '/' + set + '/' + String(i).padStart(4, '0');

async function person(env, id, key) {
  if (!isId(id) || !isId(key)) return null;
  return env.DB.prepare('SELECT id FROM people WHERE id = ? AND key = ?').bind(id, key).first();
}
async function body(req) {
  if (Number(req.headers.get('content-length')) > 20000) return null;
  try { const b = await req.json(); return b && typeof b === 'object' ? b : null; } catch { return null; }
}
// The password of admin.html is the secret ADMIN_TOKEN (npx wrangler secret put ADMIN_TOKEN). It is never in the code: this repository is public.
async function admin(req, env) {
  const want = env.ADMIN_TOKEN, got = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (typeof want !== 'string' || want.length < 16) return false;
  const [a, b] = await Promise.all([want, got].map(t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
  return crypto.subtle.timingSafeEqual(a, b);
}
async function wipe(env, prefix) {
  for (let cursor; ;) {
    const list = await env.VIDEOS.list({ prefix, cursor });
    if (list.objects.length) await env.VIDEOS.delete(list.objects.map(o => o.key));
    if (!list.truncated) return; cursor = list.cursor;
  }
}

async function api(req, env, url) {
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return bad('origin', 403);
  if (env.LIMIT) {
    const { success } = await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'x' });
    if (!success) return bad('slow down', 429);
  }
  const route = req.method + ' ' + url.pathname.replace(/\/+$/, ''), q = url.searchParams;

  if (route === 'POST /api/start') {
    const b = await body(req); if (!b) return bad('body');
    const id = crypto.randomUUID(), key = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO people (id, key, source, created) VALUES (?, ?, ?, ?)').bind(id, key, String(b.source || '').slice(0, 40), new Date().toISOString()).run();
    return json({ id, key });
  }

  if (route === 'POST /api/set') {
    const b = await body(req); if (!b) return bad('body');
    if (!(await person(env, b.id, b.key))) return bad('unknown', 401);
    const exercise = String(b.exercise || ''), name = String(b.name || '').slice(0, 100), tool = b.tool ? String(b.tool) : null;
    if (!/^[a-z0-9]{1,40}$/.test(exercise) || !name || (tool && !/^[a-z_]{1,40}$/.test(tool))) return bad('set');
    // counted is empty for the exercises that a video cannot be analysed for yet
    const times = Array.isArray(b.times) ? b.times.slice(0, 200).map(Number).filter(Number.isFinite) : [];
    const values = [exercise, name, tool, int(b.counted, 0, 200), int(b.actual, 0, 200), JSON.stringify(times), int(b.zone, 0, 3)];
    // the same video again: the person corrected the exercise or the count
    if (b.set) {
      const done = await env.DB.prepare('UPDATE sets SET exercise = ?, name = ?, tool = ?, counted = ?, actual = ?, times = ?, zone = ? WHERE id = ? AND person = ?').bind(...values, String(b.set), b.id).run();
      return done.meta.changes ? json({ set: String(b.set) }) : bad('set', 404);
    }
    const set = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO sets (exercise, name, tool, counted, actual, times, zone, id, person, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...values, set, b.id, new Date().toISOString()).run();
    return json({ set });
  }

  if (route === 'PUT /api/chunk') {
    const id = q.get('id'), set = q.get('set'), i = Number(q.get('i') || NaN), n = Number(q.get('n') || NaN), size = Number(req.headers.get('content-length'));
    if (!(await person(env, id, q.get('key')))) return bad('unknown', 401);
    if (!isId(set) || !Number.isInteger(i) || !Number.isInteger(n) || i < 0 || n < 1 || n > 400 || i >= n) return bad('args');
    if (!(size > 0 && size <= PIECE)) return bad('chunk', 413);
    const mine = () => env.DB.prepare('SELECT id FROM sets WHERE id = ? AND person = ?').bind(set, id).first();
    if (!(await mine())) return bad('set', 404);
    const name = piece(id, set, i);
    await env.VIDEOS.put(name, req.body);
    // the person may have deleted everything while this piece was on its way
    if (!(await mine())) { await env.VIDEOS.delete(name); return bad('set', 404); }
    if (i === n - 1) {
      const { objects } = await env.VIDEOS.list({ prefix: id + '/' + set + '/' });
      if (objects.length < n) return bad('missing', 409);
      await env.DB.prepare('UPDATE sets SET chunks = ? WHERE id = ? AND person = ?').bind(n, set, id).run();
    }
    return json({ ok: true });
  }

  if (route === 'POST /api/delete') {
    const b = await body(req); if (!b || !(await person(env, b.id, b.key))) return bad('unknown', 401);
    // the rows go first, so that a piece still on its way finds no set and is removed too
    await env.DB.prepare('DELETE FROM sets WHERE person = ?').bind(b.id).run();
    await wipe(env, b.id + '/');
    await env.DB.prepare('DELETE FROM people WHERE id = ?').bind(b.id).run();
    return json({ ok: true });
  }

  if (route === 'GET /api/admin' || route === 'GET /api/admin/chunk') {
    if (!(await admin(req, env))) return bad('no', 401);
    if (route === 'GET /api/admin') {
      const { results } = await env.DB.prepare('SELECT sets.*, people.source FROM sets LEFT JOIN people ON people.id = sets.person ORDER BY sets.created DESC').all();
      return json({ rows: results.map(({ id, person, times, ...r }) => ({ key: person + '/' + id, ...r, times: JSON.parse(times || '[]'), video: r.chunks > 0 })) });
    }
    if (!isId(q.get('person')) || !isId(q.get('set'))) return bad('args');
    const got = await env.VIDEOS.get(piece(q.get('person'), q.get('set'), Number(q.get('i'))));
    return got ? new Response(got.body, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : bad('missing', 404);
  }
  return bad('not found', 404);
}

// Only when the site was put online with publish.mjs: the pages are inside the Worker then (PAGES), the large tracker files in R2 (FILES).
async function file(req, env, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  let path; try { path = decodeURIComponent(url.pathname); } catch { path = ''; }
  if (path.endsWith('/')) path += 'index.html'; else if (!path.includes('.')) path += '.html';
  const page = Object.hasOwn(globalThis.PAGES, path) ? globalThis.PAGES[path] : null;
  if (!page) return new Response('Not found', { status: 404 });
  const headers = { 'content-type': page.type, etag: `"${page.hash}"`, 'cache-control': /^\/(mp|photos)\//.test(path) ? 'public, max-age=604800' : 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' };
  if ((req.headers.get('if-none-match') || '').includes(page.hash)) return new Response(null, { status: 304, headers });
  if (req.method === 'HEAD') return new Response(null, { headers });
  if (page.text !== undefined) return new Response(page.text, { headers });
  if (page.base64) return new Response(Uint8Array.from(atob(page.base64), c => c.charCodeAt(0)), { headers });
  const big = await env.FILES.get(page.hash);
  return big ? new Response(big.body, { headers }) : new Response('Not found', { status: 404 });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : file(req, env, url);
    try { return await api(req, env, url); } catch (e) { console.error(e); return bad('server', 500); }
  }
};
