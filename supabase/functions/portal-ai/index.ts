// portal-ai: writing help for رائد النشاط (activity reports) and the principal (WhatsApp duty message).
//. Called only when a person presses a button, with their own code. Keys live in Supabase secrets
// (DEEPSEEK_API_KEY, OPENROUTER_API_KEY), set by whoever runs the portal; they never reach the browser or the repository.
// The model only ever fills text fields: it returns JSON, and anything outside the allowed keys is dropped here.
import { createClient } from "npm:@supabase/supabase-js@2";

const DAILY_LIMIT = 50;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });
const cut = (v: unknown, n: number) => String(v ?? "").slice(0, n);

// field -> max length. when / dur / sup / photos are never the model's to write: they come from the activity.
const FIELDS: Record<string, number> = { target: 120, goals: 1200, method: 1200, caps: 120 };
const SLOTS = ["{الاسم}", "{اليوم}", "{الحصة}", "{الفصل}"];

const PROVIDERS = [
  { name: "DeepSeek", url: "https://api.deepseek.com/chat/completions", key: "DEEPSEEK_API_KEY", model: "deepseek-chat" },
  { name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", key: "OPENROUTER_API_KEY", model: "deepseek/deepseek-chat" },
];

// DeepSeek first. No credit, an error, a block, a timeout or a reply that is not JSON all move on to OpenRouter.
// The answer carries `by`, the provider that actually replied, for the status line in the page.
type Reply = { out: Record<string, unknown>; by: string };
async function ask(system: string, user: string): Promise<Reply | null> {
  for (const p of PROVIDERS) {
    const key = Deno.env.get(p.key);
    if (!key) continue;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(p.url, {
        method: "POST",
        signal: ctl.signal,
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: p.model, temperature: 0.4, max_tokens: 900, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      });
      if (!r.ok) continue;
      const out = JSON.parse((await r.json()).choices[0].message.content);
      if (out && typeof out === "object") return { out, by: p.name };
    } catch (_) { /* timeout, network or a reply that is not JSON: try the next provider */ } finally { clearTimeout(timer); }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const kind = String(b.kind ?? "");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: w } = await db.rpc("portal_who", { p_code: String(b.code ?? "") });
    const role = Array.isArray(w) ? w[0]?.o_role : w?.o_role;
    const allowed = kind === "wa" ? ["principal", "raid"] : ["raid"];
    if (!["report", "edit", "wa"].includes(kind) || !allowed.includes(role)) return json({ ok: false, error: "auth" }, 403);
    // counts requests per day, nothing else is logged
    const { data: under } = await db.rpc("portal_ai_tick", { p_limit: DAILY_LIMIT });
    if (under !== true) return json({ ok: false, error: "limit" });

    if (kind === "wa") {
      const text = cut(b.text, 600);
      if (!SLOTS.every((s) => text.includes(s))) return json({ ok: false, error: "slots" });
      const got = await ask(
        'أنت تساعد مدير مدرسة ابتدائية سعودية في ترتيب رسالة واتساب قصيرة لمعلم عن تكليف انتظار. رتّب الرسالة وصحّح الإملاء فقط، وحافظ على أسلوب المدير ومعناه وطولها تقريبًا. أبقِ الرموز {الاسم} و{اليوم} و{الحصة} و{الفصل} كما هي حرفيًا. أرجع JSON بهذا الشكل فقط: {"text":"..."}',
        text,
      );
      const t = cut(got?.out.text, 600);
      if (!t || !SLOTS.every((s) => t.includes(s))) return json({ ok: false, error: "ai" });
      return json({ ok: true, text: t, by: got!.by });
    }

    const a = b.act ?? {};
    const cur = b.fields ?? {};
    const facts = "بيانات النشاط:\n- المدرسة: " + cut(a.school, 80) + "\n- النوع: " + cut(a.k, 40) + "\n- العنوان: " + cut(a.t, 200) + "\n- التاريخ: " + (cut(a.d, 40) || "غير محدد") +
      "\n- الفصول: " + (Array.isArray(a.cls) && a.cls.length ? a.cls.slice(0, 10).map((c: unknown) => cut(c, 20)).join("، ") : "جميع طلاب المدرسة");
    const rules = "أنت تساعد رائد النشاط الطلابي في مدرسة ابتدائية سعودية على كتابة محتوى تقرير نشاط بالعربية الفصحى المبسطة. لا تذكر أسماء طلاب أو معلمين، ولا تخترع تواريخ أو أرقامًا أو معلومات لم ترد في البيانات. " +
      "الحقول: target الفئة المستهدفة (جملة قصيرة)، goals الأهداف (4 إلى 6 أسطر، كل هدف في سطر يبدأ بمصدر مثل تعزيز أو تنمية أو غرس، بلا ترقيم)، method طريقة التنفيذ (3 إلى 4 أسطر، كل سطر عنوان قصير ثم نقطتان ثم جملة واحدة)، caps ثلاثة تعليقات للصور من كلمتين تفصل بينها فاصلة عربية. " +
      "أرجع JSON فقط بمفاتيح من هذه الأربعة دون أي مفتاح آخر.";
    const got = kind === "report"
      ? await ask(rules + " اكتب الحقول الأربعة كلها.", facts)
      : await ask(rules + " عدّل فقط ما يطلبه المستخدم وأرجع الحقل أو الحقول التي تغيّرت فقط.", facts + "\n\nالمحتوى الحالي:\n" + Object.keys(FIELDS).map((k) => k + ": " + cut(cur[k], FIELDS[k])).join("\n") + "\n\nطلب التعديل: " + cut(b.ask, 300));
    if (!got) return json({ ok: false, error: "ai" });
    const out = got.out;
    const fields: Record<string, string> = {};
    for (const k of Object.keys(FIELDS)) if (typeof out[k] === "string" && out[k]) fields[k] = cut(out[k], FIELDS[k]);
    if (!Object.keys(fields).length) return json({ ok: false, error: "ai" });
    return json({ ok: true, fields, by: got.by });
  } catch (_) {
    return json({ ok: false, error: "ai" }, 500);
  }
});
