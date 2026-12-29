// Saves sign-ups, set results and (only when the person agreed) videos. Nothing here lets anyone read data back:
// the team reads it in the Cloudflare dashboard (D1 and R2).
const MAX_VIDEO = 90 * 1024 * 1024;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const bad = (why, status = 400) => json({ error: why }, status);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

async function person(env, id, key) {
  if (typeof id !== 'string' || typeof key !== 'string') return null;
  return env.DB.prepare('SELECT id FROM people WHERE id = ? AND key = ?').bind(id, key).first();
}

async function body(req) {
  if (Number(req.headers.get('content-length')) > 20000) return null;
  try { const b = await req.json(); return b && typeof b === 'object' ? b : null; } catch { return null; }
}

async function api(req, env, url) {
  const origin = req.headers.get('origin');
  if (origin && origin !== url.origin) return bad('origin', 403);
  if (env.LIMIT) {
    const { success } = await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'x' });
    if (!success) return bad('slow down', 429);
  }
  const route = req.method + ' ' + url.pathname;

  if (route === 'POST /api/start') {
    const b = await body(req); if (!b) return bad('body');
    const name = String(b.name || '').trim().slice(0, 80), phone = String(b.phone || '').replace(/\D/g, '');
    if (!name || phone.length < 8 || phone.length > 15) return bad('name or phone');
    const id = crypto.randomUUID(), key = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO people (id, key, name, phone, source) VALUES (?, ?, ?, ?, ?)')
      .bind(id, key, name, phone, String(b.source || '').slice(0, 40)).run();
    return json({ id, key });
  }

  if (route === 'POST /api/set') {
    const b = await body(req); if (!b) return bad('body');
    if (!(await person(env, b.id, b.key))) return bad('unknown', 401);
    const counted = int(b.counted, 0, 200), exercise = String(b.exercise || ''), name = String(b.name || '').slice(0, 100), tool = b.tool ? String(b.tool) : null;
    // counted is empty for the exercises that a video cannot be analysed for yet
    if (!/^[a-z0-9]{1,40}$/.test(exercise) || !name || (tool && !/^[a-z_]{1,40}$/.test(tool))) return bad('set');
    const times = Array.isArray(b.times) ? b.times.slice(0, 200).map(Number).filter(Number.isFinite) : [], values = [exercise, name, tool, counted, int(b.actual, 0, 200), JSON.stringify(times), int(b.zone, 0, 3)];
    // the same video again: the person corrected the exercise or the count
    if (b.set) {
      const done = await env.DB.prepare('UPDATE sets SET exercise = ?, name = ?, tool = ?, counted = ?, actual = ?, times = ?, zone = ? WHERE id = ? AND person = ?').bind(...values, String(b.set), b.id).run();
      return done.meta.changes ? json({ set: String(b.set) }) : bad('set', 404);
    }
    const set = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO sets (id, person, exercise, name, tool, counted, actual, times, zone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(set, b.id, ...values).run();
    return json({ set });
  }

  if (route === 'PUT /api/video') {
    const id = req.headers.get('x-id'), set = url.searchParams.get('set'), type = req.headers.get('content-type') || '', size = Number(req.headers.get('content-length'));
    if (!(await person(env, id, req.headers.get('x-key')))) return bad('unknown', 401);
    if (!type.startsWith('video/')) return bad('type', 415);
    if (!(size > 0 && size <= MAX_VIDEO)) return bad('size', 413);
    const row = await env.DB.prepare('SELECT id, video FROM sets WHERE id = ? AND person = ?').bind(set, id).first();
    if (!row) return bad('set', 404);
    if (row.video) return bad('already saved', 409);
    const name = id + '/' + set;
    await env.VIDEOS.put(name, req.body, { httpMetadata: { contentType: type } });
    await env.DB.prepare('UPDATE sets SET video = ? WHERE id = ?').bind(name, set).run();
    return json({ ok: true });
  }

  if (route === 'POST /api/delete') {
    const b = await body(req); if (!b || !(await person(env, b.id, b.key))) return bad('unknown', 401);
    for (let cursor; ;) {
      const list = await env.VIDEOS.list({ prefix: b.id + '/', cursor });
      if (list.objects.length) await env.VIDEOS.delete(list.objects.map(o => o.key));
      if (!list.truncated) break; cursor = list.cursor;
    }
    await env.DB.batch([env.DB.prepare('DELETE FROM sets WHERE person = ?').bind(b.id), env.DB.prepare('DELETE FROM people WHERE id = ?').bind(b.id)]);
    return json({ ok: true });
  }
  return bad('not found', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); } catch (e) { console.error(e); return bad('server', 500); }
  }
};
