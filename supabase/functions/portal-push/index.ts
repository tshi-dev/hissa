import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const PUB = Deno.env.get("VAPID_PUBLIC_KEY")!;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { code, name, period, cls, title, body } = await req.json();
    // the page builds the wording; older pages send only period and class

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: w, error: e1 } = await db.rpc("portal_who", { p_code: String(code ?? "") });
    if (e1) return json({ ok: false, error: e1.message }, 500);
    const role = Array.isArray(w) ? w[0]?.o_role : w?.o_role;
    if (role !== "principal" && role !== "raid") return json({ ok: false }, 403);
    // the page builds the wording; a page opened before an update sends only period and class, so the full wording is built here from the saved duty
    const ORD = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة"];
    const DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    let msg = { title: String(title ?? "").slice(0, 80), body: String(body ?? "").slice(0, 240), tag: "duty-" + Date.now() };
    if (!msg.title || !msg.body) {
      const { data: d } = await db.from("portal_duty").select("day,period,cls,absent").eq("cover", name).eq("period", period).order("id", { ascending: false }).limit(1).maybeSingle();
      const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
      const day = !d ? "اليوم" : d.day === today ? "اليوم" : "يوم " + DAY[new Date(d.day + "T12:00:00Z").getUTCDay()];
      const c = d?.cls || cls, a = d?.absent;
      msg = { title: "تكليف انتظار · الحصة " + (ORD[Number(period) - 1] ?? period), body: day + (c ? " بفصل " + c : "") + (a ? " بدل " + a : "") + ".\nاضغط لعرض التفاصيل أو للاعتذار.", tag: msg.tag };
    }
    const { data: cfg } = await db.from("portal_cfg").select("v").eq("k", "vapid_priv").single();
    webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, PUB, cfg!.v);
    const { data: subs } = await db.from("portal_subs").select("endpoint,sub").eq("name", name);
    let sent = 0;
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 86400, urgency: "high" });
        sent++;
      } catch (e) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("portal_subs").delete().eq("endpoint", s.endpoint);
      }
    }
    return json({ ok: true, sent });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});
