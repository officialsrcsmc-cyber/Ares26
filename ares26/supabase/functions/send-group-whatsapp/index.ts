// ADMIN ONLY: sends the WhatsApp group link through the official WhatsApp Business (Cloud) API to registrations whose status is APPROVED
// (nobody else, ever: filtered here on the server). One message per person. Skips anyone already sent unless resend=true.
// Needs these secrets (see README): WA_TOKEN (permanent access token), WA_PHONE_ID (phone number ID), WA_TEMPLATE (approved template name),
// optional WA_LANG (template language code, default "en").
// The template body must have exactly two variables, e.g.:  "Hello {{1}}, you are approved for ARES'26. Join the participants' group: {{2}}"
//   {{1}} = first name, {{2}} = group link. Meta must approve the template before it can be sent to people who have not messaged you.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// same rules as waNum() in the website
function waNum(raw: unknown): string {
  const r = String(raw ?? "").trim();
  const d = r.replace(/\D/g, "");
  if (!d) return "";
  if (r.startsWith("+")) return d;
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("0")) return "92" + d.slice(1);
  if (d.startsWith("92") && d.length >= 12) return d;
  if (d.length === 10 && d[0] === "3") return "92" + d;
  return d;
}

async function sendOne(to: string, name: string, link: string) {
  const r = await fetch(`https://graph.facebook.com/v20.0/${Deno.env.get("WA_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: Deno.env.get("WA_TEMPLATE"),
        language: { code: Deno.env.get("WA_LANG") || "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: name || "there" }, { type: "text", text: link }] }],
      },
    }),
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
    const { data: me } = await sb.from("profiles").select("is_admin,phone,first_name").eq("id", u.user.id).maybeSingle();
    if (!me?.is_admin) return json({ error: "Admins only." }, 403);

    if (!Deno.env.get("WA_TOKEN") || !Deno.env.get("WA_PHONE_ID") || !Deno.env.get("WA_TEMPLATE"))
      return json({ error: "WhatsApp API is not set up yet: set WA_TOKEN, WA_PHONE_ID and WA_TEMPLATE secrets (see README)." }, 500);

    // 2. Inputs
    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: unknown) => typeof x === "string") : [];
    const resend = body.resend === true;
    const link = String(body.link || "").trim();
    if (!/^https:\/\/chat\.whatsapp\.com\/\S+$/i.test(link)) return json({ error: "Enter a valid WhatsApp group link (https://chat.whatsapp.com/...)." }, 400);

    // 3. Test mode: one sample message to the admin's own WhatsApp number, nothing is saved
    if (body.test === true) {
      const to = waNum(me.phone);
      if (!to) return json({ error: "Your admin account has no WhatsApp number to send the test to." }, 400);
      const r = await sendOne(to, me.first_name || "Admin", link);
      return r.ok ? json({ test: true, to }) : json({ error: "WhatsApp refused the test message: " + r.text.slice(0, 300) }, 502);
    }

    // 4. Who gets a message: registrations with status Approved ONLY
    let q = sb.from("profiles").select("id,first_name,phone,group_wa_sent_at").eq("status", "Approved");
    if (ids.length) q = q.in("id", ids);
    if (!resend) q = q.is("group_wa_sent_at", null);
    const { data: people, error: pe } = await q;
    if (pe) return json({ error: pe.message }, 500);

    const skipped: { name: string; reason: string }[] = [];
    const list: { id: string; name: string; to: string }[] = [];
    for (const p of people || []) {
      const to = waNum(p.phone);
      if (!to) { skipped.push({ name: String(p.first_name || "(unknown)"), reason: "no WhatsApp number" }); continue; }
      list.push({ id: p.id, name: String(p.first_name || "").trim(), to });
    }
    if (!list.length) return json({ sent: 0, failed: [], skipped, updated: [] });

    // 5. Send 10 at a time; save the sent time only for messages WhatsApp accepted
    const now = new Date().toISOString();
    const failed: { name: string; error: string }[] = [];
    const doneIds: string[] = [];
    for (let i = 0; i < list.length; i += 10) {
      const chunk = list.slice(i, i + 10);
      const res = await Promise.all(chunk.map((p) => sendOne(p.to, p.name, link)));
      res.forEach((r, k) => {
        if (r.ok) doneIds.push(chunk[k].id);
        else failed.push({ name: `${chunk[k].name || "(unknown)"} (+${chunk[k].to})`, error: r.text.slice(0, 160) });
      });
    }
    const updated: { id: string; group_wa_sent_at: string }[] = [];
    if (doneIds.length) {
      const { error } = await sb.from("profiles").update({ group_wa_sent_at: now }).in("id", doneIds);
      if (error) failed.push({ name: "(saving sent-time)", error: "Messages were sent but could not be marked as sent: " + error.message });
      else for (const id of doneIds) updated.push({ id, group_wa_sent_at: now });
    }
    return json({ sent: doneIds.length, failed, skipped, updated });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
