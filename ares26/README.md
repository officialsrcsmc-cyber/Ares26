# ARES’26 website (React + Vite + Supabase)

Registration with email confirmation, payment-proof upload, abstract submission, real admin login, and CSV export.

## 1. Create the Supabase project
1. Sign up at supabase.com and click **New project** (pick a region near Pakistan if offered, set a database password).
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, click **Run**. This creates the tables, security rules and two private file buckets.

## 2. Emails (important)
Open **Authentication** in Supabase:
- **Sign In / Providers → Email**: keep **Confirm email** switched ON.
- **URL Configuration**: set **Site URL** to your live address (for example `https://ares26.netlify.app`). Under **Redirect URLs** add that address and `http://localhost:5173`.
- **Emails → SMTP Settings**: turn on **custom SMTP** and enter details from an email service (Resend, Brevo, Mailgun or Gmail app password). Supabase's built-in sender only delivers to your own team members and has very low limits, so real participants will not receive emails without this.
- **Emails → Templates**: edit the “Confirm signup” and “Reset password” wording and add the ARES’26 name.

## 3. Connect the site
1. Copy `.env.example` to `.env`.
2. In Supabase open **Project Settings → API**. Paste **Project URL** and the **anon public** key into `.env`. (Never use the `service_role` key in this project.)
3. `npm install` then `npm run dev`.

## 4. Make yourself admin
1. Register on the site with your own email and click the confirmation link.
2. In the SQL Editor run (with your email):
   `update public.profiles set is_admin = true where email = 'you@example.com';`
3. Open `/#ares-admin` and sign in. Admins can review payments, change status, read abstracts, edit dates/team/FAQs, and download CSVs.

## Managing admins and people
- In the admin panel, **Registrations** tab: **Make admin** / **Remove admin** promotes or demotes a person, and **Remove** permanently deletes a non-admin person (account, payment details, abstracts and uploaded files). You cannot demote or delete yourself, and an admin must be demoted before being removed.
- **Abstracts** tab: **Accept** / **Reject** buttons (plus the full status dropdown). Participants see the result on their dashboard under **Abstract acceptance status**.
- **Existing database?** Run the *ADMIN MANAGEMENT* section at the bottom of `supabase/schema.sql` once in the SQL Editor. Without it, Make admin and Remove will show an error.

## 5. Put it online
Netlify, Vercel or Cloudflare Pages all work: build command `npm run build`, output folder `dist`, and add the two `VITE_` variables in the host's environment settings. Then make sure that final address is in Supabase **Site URL** and **Redirect URLs**.

## How registration works
1. Participant fills in account and academic details and gets a confirmation email.
2. After clicking the link and logging in, the dashboard asks for transaction details and the payment proof (stored privately; only the participant and admins can open it).
3. Admin checks the proof and sets Approved or Rejected. A rejected participant can upload a new proof.

## Optional: status emails (proof received, approved, rejected)
Uses Resend (resend.com). Install the Supabase CLI, then:
1. `supabase functions deploy status-email`
2. `supabase secrets set RESEND_API_KEY=... MAIL_FROM="ARES’26 <noreply@yourdomain.com>"` (the domain must be verified in Resend).
3. In Supabase **Database → Webhooks**, create a webhook on table `profiles`, event **Update**, type **Supabase Edge Functions**, function `status-email`.

## Notes
- Edit the bank details text (`BANK`) in `src/shared.js`.
- Passwords are handled by Supabase Auth; the site never stores them.
- Free-tier projects pause after a week of no activity. Open the dashboard occasionally, or upgrade before the event.
- **Ambassador codes:** the codes are hard-coded in `src/shared.js` (the `AMB` list). Run `supabase/ambassador.sql` once in the SQL Editor so the entered code can be saved with the payment.
- **UHS / SMC ID:** run `supabase/uhs_id.sql` once in the SQL Editor so the ID entered by SMC students is saved.
- **Workshop enrolment:** run `supabase/workshops.sql` once in the SQL Editor (already included at the bottom of `schema.sql` for new installs). Only people with an **Approved** registration can request a workshop seat. Requests appear in **Admin > Workshop approvals**; approving one issues the ticket card on the participant's dashboard. Add each workshop's date, time and venue in **Admin > Content > Workshops** (then Save changes).
- **Abstract submission:** only people with an **Approved** registration (account verified, fee paid) can submit an abstract. Run `supabase/abstracts_approved.sql` once in the SQL Editor (already included at the bottom of `schema.sql` for new installs) so the rule is enforced in the database too, not just on the page.
- **Abstract printing & setup fee (PKR 500):** run `supabase/abstract_fee.sql` once in the SQL Editor (after `abstracts_approved.sql`). Every abstract gets a reference number (from 1001). Use **Admin > Abstract fees**: every **Accepted** abstract is listed there. Click **Generate link** (or **Generate all missing links**) to open the payment page `/ares26/#abstract-submission-<number>` for that author, then send it with **Copy link**, **WhatsApp** or **Email**. The page stays closed until you generate the link, and **Close link** shuts it again. The author logs in, opens the link and uploads the transfer proof; you then **Approve fee** / **Reject fee** in the same tab. Re-run `abstract_fee.sql` if you ran an earlier version. The page and database only allow payment for Accepted abstracts, and only by the abstract's owner. Change the amount in `ABS_FEE` in `src/shared.js`.
- **Poster upload:** run `supabase/poster_upload.sql` once in the SQL Editor (after `abstract_fee.sql` and `abstract_fee_email.sql`). Authors with an **Accepted poster** abstract whose **fee is Approved** get an upload box in the *Abstract acceptance status* section of their dashboard (PDF, PNG, JPG, WebP or PPTX, max 15 MB; they can replace it). Admin > **Posters** lists only those people, with **View poster** and **Export list as CSV**; the Export tab also has *Download posters CSV*. The *Presenter Guidelines* button on the dashboard links to the guidelines PDF (`GUIDE_URL` in `src/shared.js`).
- **Poster upload emails:** deploy `supabase functions deploy send-poster-emails` (add `--no-verify-jwt` if sending says *Invalid JWT*; it still checks the caller is an admin). It uses the same `RESEND_API_KEY` / `MAIL_FROM` secrets as the fee emails. In Admin > Posters, **Send N emails** emails every poster presenter with an approved fee who has not uploaded yet (once each; tick *Include already emailed* to repeat), or use **Send email / Resend email** on one poster. Optionally type an upload deadline to show in the email, and use **Send test to me** first. Re-run `poster_upload.sql` so the `poster_email_sent_at` column exists.
- **Oral slides upload:** run `supabase/oral_upload.sql` once in the SQL Editor, **after** `poster_upload.sql` (it replaces `protect_abstract()` and keeps the poster rules, so do not re-run `poster_upload.sql` afterwards). Authors with an **Accepted oral** abstract whose **fee is Approved** get a slides upload box in the *Abstract acceptance status* section of their dashboard (PPTX, PPT or PDF, max 25 MB; they can replace it). Admin > **Oral slides** lists only those people, with **View slides** and **Export list as CSV**; the Export tab also has *Download oral slides CSV*, and the abstracts CSV has a *Slides uploaded* column. The same *Presenter Guidelines* button is shown.
- **Oral slides upload emails:** deploy `supabase functions deploy send-oral-emails` (add `--no-verify-jwt` if sending says *Invalid JWT*). It uses the same `RESEND_API_KEY` / `MAIL_FROM` secrets. In Admin > Oral slides, **Send N emails** emails every oral presenter with an approved fee who has not uploaded yet (once each; tick *Include already emailed* to repeat), or use **Send email / Resend email** on one abstract. Optionally type a deadline to show in the email, and use **Send test to me** first.

## Email payment links to all accepted authors + download the acceptance list
**One-time setup** (uses the same Resend account as the status emails):
1. Run `supabase/abstract_fee_email.sql` once in the SQL Editor (after `abstract_fee.sql`). It adds the "emailed at" column.
2. Deploy the function: `supabase functions deploy send-fee-emails`
   (if sending says *Invalid JWT*, deploy with `--no-verify-jwt`; the function still checks that the caller is an admin itself).
3. Make sure the secrets exist: `supabase secrets set RESEND_API_KEY=... MAIL_FROM="ARES’26 <noreply@yourdomain.com>"`. Optional: `REPLY_TO=you@example.com`, and `SITE_URL=https://yoursite.com/ares26/` to force the address used in the links.

**Using it:** Admin > **Abstract fees** > **Email payment links**.
- **Send test to me** emails you one sample first.
- **Email N authors** sends the fee link to every author with an *Accepted* abstract that has not paid yet, one email per abstract (an author with 2 accepted abstracts gets 2 separate emails, each with its own link). Missing payment links are generated automatically. It skips fees already Pending/Approved and anyone already emailed, unless you tick **Include already emailed**.
- Each abstract card also has **Send email / Resend email**, and the card shows when it was emailed.

**Download list:** Admin > **Abstracts** > **Download this list as CSV** (follows the status filter), or Admin > **Export** > *Download abstracts CSV with acceptance*. The CSV has an **Acceptance** column (Accepted / Rejected / Pending), plus ref no, category, presenting author, fee link/emailed/fee status columns.

Note: the hard-coded late abstract in `EXTRA_ABS` (`src/shared.js`) has no account or email in the database, so it appears in the CSV but can't be emailed.

## Email reminders to people who have not paid the conference registration (but submitted an abstract)
**One-time setup** (same Resend account and secrets as above):
1. Run `supabase/dues_email.sql` once in the SQL Editor. It adds `dues_email_sent_at` / `dues_email_count` to `profiles`.
2. Deploy the function: `supabase functions deploy send-dues-emails` (add `--no-verify-jwt` if sending says *Invalid JWT*; the function still checks the caller is an admin).

**Using it:** Admin > **Registrations** > **Email registration payment reminders**.
- Targets everyone who has **submitted an abstract** (Submitted, Under Review or Accepted) and whose registration is **not Approved** with **no payment proof uploaded** (or the proof was **Rejected**).
- Not emailed: people whose proof is uploaded and waiting for review, and authors whose abstracts were all Rejected.
- One email per person listing their abstracts, with a link to their dashboard. **Send test to me**, **Show list** (with per-person Send/Resend) and **Include already reminded** are available. The Registrations CSV has a *Payment reminder emailed* column.

## Several accepted abstracts under one email address
- Each accepted abstract gets its own payment link and its own email.
- The participant dashboard shows one chip on the delegate pass per abstract (with its ARES26-ABS number) and a separate acceptance + fee card for each abstract.

## Registration on/off switch (Admin panel)
Run `supabase/registration_toggle.sql` once in the SQL Editor. Then use the **Open registration / Close registration** button at the top of the Admin panel. It controls only new sign-ups and registration fee (payment proof) submission, enforced in the database as well as on the site. Abstracts, abstract fees and workshops are unaffected. It starts closed. The old `REG_OPEN` constant and `close_registration.sql` / `open_registration.sql` are no longer needed.

## Send the WhatsApp group link to approved registrations (Admin > WhatsApp group)

Only registrations with status **Approved** are ever listed or messaged. The two server functions re-check this themselves, so pending/rejected people can never receive anything.

1. Run `supabase/group_link.sql` once in the SQL Editor (adds the "already sent" columns; it replaces `protect_profile()` and keeps the existing rules).
2. Open **Admin > WhatsApp group**, paste your group invite link (`https://chat.whatsapp.com/...`) and edit the message (`{name}` and `{link}` are filled in per person).
3. Pick how to send:
   - **1. Broadcast list (free):** download the approved contacts `.vcf`, import to your phone, create a Broadcast list in WhatsApp Business (max 256 per list) and paste the copied message. Recipients must have saved your number.
   - **2. One-click chats (free):** press *Send on WhatsApp* next to each person; the chat opens with the message typed and you tap Send. Opened chats are remembered.
   - **3. Email:** deploy `supabase functions deploy send-group-emails` (add `--no-verify-jwt` if sending says *Invalid JWT*). Uses the same `RESEND_API_KEY` / `MAIL_FROM` secrets. Use **Send test to me** first.
   - **4. WhatsApp Business API (automatic, paid):** deploy `supabase functions deploy send-group-whatsapp` (add `--no-verify-jwt` if needed). In Meta's WhatsApp Cloud API create a message template with exactly two variables, e.g. `Hello {{1}}, your ARES'26 registration is approved. Join the participants' group: {{2}}` ({{1}} = first name, {{2}} = group link) and wait for Meta to approve it. Then set the secrets:
     `supabase secrets set WA_TOKEN=<permanent access token> WA_PHONE_ID=<phone number ID> WA_TEMPLATE=<template name> WA_LANG=en`
     Messages are billed by Meta per conversation. Use **Send test to my number** first (it goes to the WhatsApp number on your admin profile).
