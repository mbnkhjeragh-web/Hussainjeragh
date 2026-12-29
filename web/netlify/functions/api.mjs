import { getStore } from "@netlify/blobs";

// The password of admin.html. It is kept in the project's environment variables on Netlify (ADMIN_TOKEN), never in the code: this repository is public.
const admin = (pw) => { const t = Netlify.env.get("ADMIN_TOKEN"); return typeof t === "string" && t.length >= 16 && pw === t; };

const people = () => getStore({ name: "ft_people", consistency: "strong" });
const sets = () => getStore({ name: "ft_sets", consistency: "strong" });
const vids = () => getStore({ name: "ft_videos", consistency: "strong" });

const json = (b, status = 200) => Response.json(b, { status, headers: { "cache-control": "no-store" } });
const bad = (w, s = 400) => json({ error: w }, s);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const isId = s => typeof s === "string" && /^[a-f0-9-]{36}$/.test(s);

async function person(id, key) {
  if (!isId(id) || typeof key !== "string") return false;
  const p = await people().get(id, { type: "json" });
  return !!p && p.key === key;
}

export default async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\//, "").replace(/\/+$/, "");
  try {
    if (req.method === "POST" && path === "start") {
      const b = await req.json().catch(() => null); if (!b) return bad("body");
      const id = crypto.randomUUID(), key = crypto.randomUUID();
      await people().setJSON(id, { key, source: String(b.source || "").slice(0, 40), created: new Date().toISOString() });
      return json({ id, key });
    }

    if (req.method === "POST" && path === "set") {
      const b = await req.json().catch(() => null); if (!b) return bad("body");
      if (!(await person(b.id, b.key))) return bad("unknown", 401);
      const exercise = String(b.exercise || ""), name = String(b.name || "").slice(0, 100), tool = b.tool ? String(b.tool) : null;
      if (!/^[a-z0-9]{1,40}$/.test(exercise) || !name || (tool && !/^[a-z_]{1,40}$/.test(tool))) return bad("set");
      const times = Array.isArray(b.times) ? b.times.slice(0, 200).map(Number).filter(Number.isFinite) : [];
      const setId = isId(b.set) ? b.set : crypto.randomUUID();
      const prev = await sets().get(`${b.id}/${setId}`, { type: "json" });
      const rec = {
        exercise, name, tool, counted: int(b.counted, 0, 200), actual: int(b.actual, 0, 200), times, zone: int(b.zone, 0, 3),
        video: prev ? prev.video : false, chunks: prev ? prev.chunks : 0, source: prev ? prev.source : null,
        created: prev ? prev.created : new Date().toISOString()
      };
      await sets().setJSON(`${b.id}/${setId}`, rec);
      return json({ set: setId });
    }

    if (req.method === "PUT" && path === "chunk") {
      const id = url.searchParams.get("id"), key = url.searchParams.get("key");
      const set = url.searchParams.get("set"), i = Number(url.searchParams.get("i")), n = Number(url.searchParams.get("n"));
      if (!(await person(id, key))) return bad("unknown", 401);
      if (!isId(set) || !Number.isInteger(i) || i < 0 || !Number.isInteger(n) || n < 1 || n > 400 || i >= n) return bad("args");
      const rec = await sets().get(`${id}/${set}`, { type: "json" }); if (!rec) return bad("set", 404);
      const buf = await req.arrayBuffer(); if (buf.byteLength > 5 * 1024 * 1024) return bad("chunk", 413);
      await vids().set(`${id}/${set}/${String(i).padStart(4, "0")}`, buf);
      if (i === n - 1) { rec.video = true; rec.chunks = n; await sets().setJSON(`${id}/${set}`, rec); }
      return json({ ok: true });
    }

    if (req.method === "POST" && path === "delete") {
      const b = await req.json().catch(() => null); if (!b || !(await person(b.id, b.key))) return bad("unknown", 401);
      for (const store of [sets(), vids()]) {
        const { blobs } = await store.list({ prefix: `${b.id}/` });
        await Promise.all(blobs.map(x => store.delete(x.key)));
      }
      await people().delete(b.id);
      return json({ ok: true });
    }

    // ---- admin (token-gated; used by admin.html) ----
    if (path === "admin" || path === "admin/chunk") {
      if (!admin(url.searchParams.get("pw"))) return bad("no", 401);
      if (path === "admin") {
        const { blobs } = await sets().list();
        const rows = [];
        for (const { key } of blobs) { const r = await sets().get(key, { type: "json" }); if (r) rows.push({ key, ...r }); }
        rows.sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")));
        return json({ rows });
      }
      const pid = url.searchParams.get("person"), set = url.searchParams.get("set"), i = Number(url.searchParams.get("i"));
      const data = await vids().get(`${pid}/${set}/${String(i).padStart(4, "0")}`, { type: "arrayBuffer" });
      if (!data) return bad("missing", 404);
      return new Response(data, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
    }

    return bad("not found", 404);
  } catch (e) {
    return json({ error: "server", detail: String(e && e.message || e) }, 500);
  }
};

export const config = { path: "/api/*" };
