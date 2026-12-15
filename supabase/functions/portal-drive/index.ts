// portal-drive: copies of reports, photos, register files and weekly state backups in the school's Google Drive.
// Only رائد النشاط's code may call it. Secrets (set by whoever runs the portal, never in the repository): GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, GDRIVE_REFRESH_TOKEN.
// Scope is drive.file: this function sees only what it created, under one root folder it makes itself.
// Layout, by fixed rule (no AI):  ROOT / <school> / <date - activity> / التقرير.pdf  and  .../الصور/<id>.jpg  (deleted photos move to .../أرشيف)
//                                 ROOT / <school> / السجل / <file>.xlsx  (previous copy moves to السجل/أرشيف/<name> <timestamp>.xlsx)
//                                 ROOT / نسخ احتياطية / <date>.json
import { createClient } from "npm:@supabase/supabase-js@2";

const ROOT = Deno.env.get("DRIVE_ROOT") ?? "بوابة النشاط";
const FOLDER = "application/vnd.google-apps.folder";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });
const clean = (v: unknown, n = 120) => String(v ?? "").replace(/[\\/\u0000-\u001f]/g, "-").trim().slice(0, n) || "بدون اسم";
const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function token(): Promise<string | null> {
  const id = Deno.env.get("GDRIVE_CLIENT_ID"), secret = Deno.env.get("GDRIVE_CLIENT_SECRET"), refresh = Deno.env.get("GDRIVE_REFRESH_TOKEN");
  if (!id || !secret || !refresh) return null;
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }) });
  return r.ok ? (await r.json()).access_token : null;
}

function api(tok: string) {
  const H = { Authorization: "Bearer " + tok };
  const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  async function find(name: string, parent: string): Promise<string | null> {
    const u = "https://www.googleapis.com/drive/v3/files?fields=files(id)&q=" + encodeURIComponent(`name='${q(name)}' and '${parent}' in parents and trashed=false`);
    const r = await fetch(u, { headers: H });
    if (!r.ok) throw new Error("find " + r.status);
    return (await r.json()).files?.[0]?.id ?? null;
  }
  // finds a folder; if earlier parallel uploads left several with the same name here, merges them into the oldest
  async function folder(name: string, parent: string): Promise<string> {
    const u = "https://www.googleapis.com/drive/v3/files?orderBy=createdTime&fields=files(id)&q=" + encodeURIComponent(`name='${q(name)}' and '${parent}' in parents and mimeType='${FOLDER}' and trashed=false`);
    const lr = await fetch(u, { headers: H });
    if (!lr.ok) throw new Error("list " + lr.status);
    const all: string[] = ((await lr.json()).files ?? []).map((f: { id: string }) => f.id);
    if (all.length) {
      for (const dup of all.slice(1)) {
        const cr = await fetch("https://www.googleapis.com/drive/v3/files?fields=files(id,name,mimeType)&q=" + encodeURIComponent(`'${dup}' in parents and trashed=false`), { headers: H });
        for (const c of cr.ok ? (await cr.json()).files ?? [] : []) {
          const there = await find(c.name, all[0]);
          if (there && c.mimeType === FOLDER) await merge(c.id, there);
          else if (!there) await fetch(`https://www.googleapis.com/drive/v3/files/${c.id}?addParents=${all[0]}&removeParents=${dup}&fields=id`, { method: "PATCH", headers: H });
        }
        await fetch(`https://www.googleapis.com/drive/v3/files/${dup}?fields=id`, { method: "PATCH", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ trashed: true }) });
      }
      return all[0];
    }
    const r = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) });
    if (!r.ok) throw new Error("folder " + r.status);
    return (await r.json()).id;
  }
  // moves everything from one folder into another of the same name (recursively), then trashes the emptied one; duplicates of files are left in the trash
  async function merge(from: string, into: string): Promise<void> {
    const cr = await fetch("https://www.googleapis.com/drive/v3/files?fields=files(id,name,mimeType)&q=" + encodeURIComponent(`'${from}' in parents and trashed=false`), { headers: H });
    for (const c of cr.ok ? (await cr.json()).files ?? [] : []) {
      const there = await find(c.name, into);
      if (there && c.mimeType === FOLDER) await merge(c.id, there);
      else if (!there) await fetch(`https://www.googleapis.com/drive/v3/files/${c.id}?addParents=${into}&removeParents=${from}&fields=id`, { method: "PATCH", headers: H });
    }
    await fetch(`https://www.googleapis.com/drive/v3/files/${from}?fields=id`, { method: "PATCH", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ trashed: true }) });
  }
  async function path(names: string[]): Promise<string> {
    let p = "root";
    for (const n of names) p = await folder(n, p);
    return p;
  }
  // same name in the same folder is replaced, never duplicated
  async function put(name: string, parent: string, mime: string, data: Uint8Array): Promise<string> {
    const old = await find(name, parent);
    const meta = old ? {} : { name, parents: [parent] };
    const body = new FormData();
    body.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
    body.append("file", new Blob([data], { type: mime }));
    const r = await fetch("https://www.googleapis.com/upload/drive/v3/files" + (old ? "/" + old : "") + "?uploadType=multipart&fields=id", { method: old ? "PATCH" : "POST", headers: H, body });
    if (!r.ok) throw new Error("put " + r.status);
    return (await r.json()).id;
  }
  async function move(id: string, from: string, to: string, name?: string) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?addParents=${to}&removeParents=${from}&fields=id`, { method: "PATCH", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify(name ? { name } : {}) });
    if (!r.ok) throw new Error("move " + r.status);
  }
  // unique names of the sub-folders of a folder (for the tidy walk)
  async function names(parent: string): Promise<string[]> {
    const r = await fetch("https://www.googleapis.com/drive/v3/files?fields=files(name)&q=" + encodeURIComponent(`'${parent}' in parents and mimeType='${FOLDER}' and trashed=false`), { headers: H });
    return r.ok ? [...new Set<string>(((await r.json()).files ?? []).map((f: { name: string }) => f.name))] : [];
  }
  return { find, path, put, move, names };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: w } = await db.rpc("portal_who", { p_code: String(b.code ?? "") });
    if ((Array.isArray(w) ? w[0]?.o_role : w?.o_role) !== "raid") return json({ ok: false, error: "auth" }, 403);
    const tok = await token();
    if (!tok) return json({ ok: false, error: "setup" }); // not linked yet, or the link expired
    const d = api(tok);
    const kind = String(b.kind ?? ""), school = clean(b.school, 80), act = clean(b.folder);
    if (String(b.b64 ?? "").length > 6_000_000) return json({ ok: false, error: "size" });

    if (kind === "report") {
      await d.put("التقرير.pdf", await d.path([ROOT, school, act]), "application/pdf", bytes(b.b64));
    } else if (kind === "photo") {
      await d.put(clean(b.name, 60), await d.path([ROOT, school, act, "الصور"]), "image/jpeg", bytes(b.b64));
    } else if (kind === "photo_del") {
      const dir = await d.path([ROOT, school, act, "الصور"]);
      const id = await d.find(clean(b.name, 60), dir);
      if (id) await d.move(id, dir, await d.path([ROOT, school, act, "أرشيف"]));
    } else if (kind === "register") {
      const dir = await d.path([ROOT, school, "السجل"]), name = clean(b.name, 100);
      const old = await d.find(name, dir);
      if (old) {
        const stamp = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ").replace(":", "-");
        await d.move(old, dir, await d.path([ROOT, school, "السجل", "أرشيف"]), name.replace(/\.xlsx$/, "") + " " + stamp + ".xlsx");
      }
      await d.put(name, dir, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes(b.b64));
    } else if (kind === "tidy") {
      // walks the tree once so every duplicated folder gets merged
      for (const sc of await d.names(await d.path([ROOT]))) {
        for (const a of await d.names(await d.path([ROOT, sc]))) {
          for (const sub of await d.names(await d.path([ROOT, sc, a]))) await d.path([ROOT, sc, a, sub]);
        }
      }
    } else if (kind === "backup") {
      // the state only: no codes, no keys, no photos (Drive already holds the photos)
      const { data: st } = await db.from("portal_private").select("data").eq("id", 2).single();
      const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
      await d.put(day + ".json", await d.path([ROOT, "نسخ احتياطية"]), "application/json", new TextEncoder().encode(JSON.stringify(st?.data ?? {})));
    } else return json({ ok: false, error: "kind" }, 400);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: "drive", detail: String(e).slice(0, 120) }, 500);
  }
});
