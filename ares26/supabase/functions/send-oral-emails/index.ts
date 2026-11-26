// ADMIN ONLY: emails authors of Accepted ORAL abstracts (fee Approved) who have not uploaded their slides yet.
// - One email PER ABSTRACT. Skips abstracts whose slides are already uploaded, and (unless resend=true) ones already emailed.
// - Optional body.deadline (free text, e.g. "28 Nov 2026") is shown in the email.
// Needs the same Resend setup as send-fee-emails and send-poster-emails (RESEND_API_KEY, MAIL_FROM). Setup steps are in README.md.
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
const ref = (n: number | string) => "ARES26-ABS-" + n;

type Item = { ref: string; title: string; link: string; guide: string; deadline: string };

function build(name: string, i: Item) {
  const subject = `ARES'26: please upload your slides (${i.ref})`;
  const dl = i.deadline ? ` Please upload it by <b>${esc(i.deadline)}</b>.` : "";
  const dlText = i.deadline ? ` Please upload it by ${i.deadline}.` : "";
  const html =
    `<p>Hello ${esc(name || "there")},</p>` +
    `<p>Thank you for completing your abstract fee payment. You can now upload the final slides for your oral presentation at ARES'26.</p>` +
    `<p><b>${esc(i.title)}</b><br/>${esc(i.ref)} &middot; Oral presentation</p>` +
    `<p>Log in, open your dashboard and use the <b>Oral presentation slides</b> box under <i>Abstract acceptance status</i>: ` +
    `<a href="${esc(i.link)}">${esc(i.link)}</a><br/>Accepted files: PowerPoint (.pptx or .ppt) or PDF, up to 25 MB.${dl}</p>` +
    `<p>Please read the presenter guidelines before you finalise your slides: <a href="${esc(i.guide)}">${esc(i.guide)}</a></p>` +
    `<p>Regards,<br/>ARES'26 Organizing Committee<br/>Sargodha Medical College</p>`;
  const text =
    `Hello ${name || "there"},\n\nThank you for completing your abstract fee payment. You can now upload the final slides for your oral presentation at ARES'26.\n\n` +
    `${i.title}\n${i.ref} - Oral presentation\n\n` +
    `Log in, open your dashboard and use the "Oral presentation slides" box under "Abstract acceptance status": ${i.link}\n` +
    `Accepted files: PowerPoint (.pptx or .ppt) or PDF, up to 25 MB.${dlText}\n\n` +
    `Please read the presenter guidelines before you finalise your slides: ${i.guide}\n\nRegards,\nARES'26 Organizing Committee\nSargodha Medical College`;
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
    const deadline = String(body.deadline || "").trim().slice(0, 60);
    const guide = String(body.guide || "https://drive.google.com/file/d/1kQegs2RKC7Y_Dajh6aou8fG7m-vBm8Ja/view?usp=drivesdk");
    let site = String(Deno.env.get("SITE_URL") || body.baseUrl || "").split("#")[0];
    if (!/^https?:\/\//i.test(site)) return json({ error: "Missing site address for the dashboard link." }, 400);
    if (!site.endsWith("/")) site += "/";
    const link = `${site}#dashboard`;
    const from = Deno.env.get("MAIL_FROM")!;
    const reply_to = Deno.env.get("REPLY_TO") || undefined;

    // 3. Test mode: one sample email to the admin who clicked, nothing is saved
    if (body.test === true) {
      const m = build(me.first_name || "Admin", { ref: ref(1001), title: "Sample oral presentation title", link, guide, deadline });
      const r = await sendBatch([{ from, to: [me.email], subject: "[TEST] " + m.subject, html: m.html, text: m.text, reply_to }]);
      return r.ok ? json({ test: true, to: me.email }) : json({ error: "Resend refused the test email: " + r.text.slice(0, 300) }, 502);
    }

    // 4. Who gets an email: Accepted oral abstracts, fee Approved, slides not uploaded yet
    let q = sb.from("abstracts")
      .select("id,ref_no,title,category,oral_path,oral_email_sent_at,profiles(first_name,last_name,email)")
      .eq("status", "Accepted").ilike("category", "oral").eq("fee_status", "Approved").is("oral_path", null).not("ref_no", "is", null);
    if (ids.length) q = q.in("id", ids);
    if (!resend) q = q.is("oral_email_sent_at", null);
    const { data: rows, error: qe } = await q;
    if (qe) return json({ error: qe.message }, 500);

    const skipped: { ref: string; reason: string }[] = [];
    const list: { name: string; email: string; row: any }[] = [];
    for (const r of rows || []) {
      const p: any = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      const email = String(p?.email || "").trim();
      if (!email) { skipped.push({ ref: ref(r.ref_no), reason: "no email on the author's account" }); continue; }
      list.push({ name: String(p.first_name || "").trim(), email, row: r });
    }
    if (!list.length) return json({ sent: 0, abstracts: 0, failed: [], skipped, updated: [] });

    // 5. Send in batches of 50; mark each abstract as emailed only after Resend accepts its batch
    const now = new Date().toISOString();
    const failed: { email: string; error: string }[] = [];
    const updated: { id: string; oral_email_sent_at: string }[] = [];
    let sent = 0, abstracts = 0;
    for (let i = 0; i < list.length; i += 50) {
      const chunk = list.slice(i, i + 50);
      const payload = chunk.map((g) => {
        const m = build(g.name, { ref: ref(g.row.ref_no), title: g.row.title, link, guide, deadline });
        return { from, to: [g.email], subject: m.subject, html: m.html, text: m.text, reply_to };
      });
      const r = await sendBatch(payload);
      if (!r.ok) { for (const g of chunk) failed.push({ email: `${g.email} (${ref(g.row.ref_no)})`, error: r.text.slice(0, 200) }); continue; }
      const doneIds = chunk.map((g) => g.row.id);
      const { error } = await sb.from("abstracts").update({ oral_email_sent_at: now }).in("id", doneIds);
      if (error) failed.push({ email: "(saving sent-time)", error: "Emails were sent but could not be marked as sent: " + error.message });
      sent += chunk.length; abstracts += doneIds.length;
      for (const g of chunk) updated.push({ id: g.row.id, oral_email_sent_at: now });
    }
    return json({ sent, abstracts, failed, skipped, updated });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
