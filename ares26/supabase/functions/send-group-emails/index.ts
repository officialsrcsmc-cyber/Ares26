// ADMIN ONLY: emails the WhatsApp group link to registrations whose status is APPROVED (nobody else, ever: filtered here on the server).
// - One email per person. Skips anyone already emailed unless resend=true.
// - body.link = the WhatsApp group invite link, body.message = text with {name} and {link} placeholders.
// Needs the same Resend setup as the other email functions (RESEND_API_KEY, MAIL_FROM). Setup steps are in README.md.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function build(name: string, message: string, link: string) {
  const subject = "ARES'26: join the participants' WhatsApp group";
  const fill = (s: string) => s.replaceAll("{name}", name || "there");
  const text = fill(message).replaceAll("{link}", link);
  const html = fill(message).split(/\n{2,}/).map((para) =>
    "<p>" + esc(para).replaceAll("{link}", `<a href="${esc(link)}">${esc(link)}</a>`).replace(/\n/g, "<br/>") + "</p>").join("");
  return { subject, html, text };
}

async function sendBatch(payload: unknown[]) {
  const r = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return { ok: r.ok, text: await r.text() };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // 1. Must be a signed-in admin
    const auth = req.headers.get("Authorization") || "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!u?.user) return json({ error: "Please sign in again." }, 401);
    const { data: me } = await sb.from("profiles").select("is_admin,email,first_name").eq("id", u.user.id).maybeSingle();
    if (!me?.is_admin) return json({ error: "Admins only." }, 403);

    if (!Deno.env.get("RESEND_API_KEY") || !Deno.env.get("MAIL_FROM"))
      return json({ error: "Email is not set up yet: set RESEND_API_KEY and MAIL_FROM secrets (see README)." }, 500);

    // 2. Inputs
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: unknown) => typeof x === "string") : [];
    const resend = body.resend === true;
    const link = String(body.link || "").trim();
    const message = String(body.message || "").slice(0, 3000);
    if (!/^https:\/\/chat\.whatsapp\.com\/\S+$/i.test(link)) return json({ error: "Enter a valid WhatsApp group link (https://chat.whatsapp.com/...)." }, 400);
    if (!message.includes("{link}")) return json({ error: "The message must contain {link} so the group link is included." }, 400);
    const from = Deno.env.get("MAIL_FROM")!;
    const reply_to = Deno.env.get("REPLY_TO") || undefined;

    // 3. Test mode: one sample email to the admin who clicked, nothing is saved
    if (body.test === true) {
      const m = build(me.first_name || "Admin", message, link);
      const r = await sendBatch([{ from, to: [me.email], subject: "[TEST] " + m.subject, html: m.html, text: m.text, reply_to }]);
      return r.ok ? json({ test: true, to: me.email }) : json({ error: "Resend refused the test email: " + r.text.slice(0, 300) }, 502);
    }

    // 4. Who gets an email: registrations with status Approved ONLY
    let q = sb.from("profiles").select("id,email,first_name,group_email_sent_at").eq("status", "Approved");
    if (ids.length) q = q.in("id", ids);
    if (!resend) q = q.is("group_email_sent_at", null);
    const { data: people, error: pe } = await q;
    if (pe) return json({ error: pe.message }, 500);

    const skipped: { email: string; reason: string }[] = [];
    const list = (people || []).filter((p) => {
      if (!String(p.email || "").trim()) { skipped.push({ email: "(none)", reason: "no email on the account" }); return false; }
      return true;
    });
    if (!list.length) return json({ sent: 0, failed: [], skipped, updated: [] });

    // 5. Send in batches of 50; save the sent time only after Resend accepts the batch
    const now = new Date().toISOString();
    const failed: { email: string; error: string }[] = [];
    const updated: { id: string; group_email_sent_at: string }[] = [];
    let sent = 0;
    for (let i = 0; i < list.length; i += 50) {
      const chunk = list.slice(i, i + 50);
      const payload = chunk.map((p) => {
        const m = build(String(p.first_name || "").trim(), message, link);
        return { from, to: [p.email], subject: m.subject, html: m.html, text: m.text, reply_to };
      });
      const r = await sendBatch(payload);
      if (!r.ok) { for (const p of chunk) failed.push({ email: p.email, error: r.text.slice(0, 200) }); continue; }
      const { error } = await sb.from("profiles").update({ group_email_sent_at: now }).in("id", chunk.map((p) => p.id));
      if (error) failed.push({ email: "(saving sent-time)", error: "Emails were sent but could not be marked as sent: " + error.message });
      sent += chunk.length;
      for (const p of chunk) updated.push({ id: p.id, group_email_sent_at: now });
    }
    return json({ sent, failed, skipped, updated });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
