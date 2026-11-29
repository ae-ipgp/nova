# NoVA gateway (Google Apps Script)

The only path from the web app to Google Sheets and Drive. See
[ADR-0001](../docs/adr/0001-google-sheets-drive-storage.md) for the why.

```
backend/
  src/main.ts       Apps Script entry points (doGet, doPost, setupSpreadsheet, bootstrap, installTriggers, keepAlive)
  src/router.ts     request pipeline: token → DELIMa domain → registered profile → roles → handler
  src/actions/      one file per area; each action declares its access rule and whether it writes
  src/auth.ts       Supabase token verification (cached ≤ 5 min, never past token expiry)
  src/store.ts      row objects by header name, unique/append-only enforcement, formula-injection guard
  src/sheets-io.ts  SpreadsheetApp implementation of the store's I/O (plain-text cells)
  src/bootstrap.ts  first-run data: role catalogue, first SUAK, DEMO session, DEMO letter types
  src/services.ts   Drive / mail / PDF interfaces (live-services.ts implements them; tests use fakes)
  src/documents.ts  letter and certificate HTML for server-side PDF
  src/email.ts      NoMe message composer (escaped, one copy per recipient)
  src/settings.ts   Tetapan registry (public vs internal, defaults, validation)
  src/setup.ts      idempotent sheet/column creation from shared/schema.ts
  src/lock.ts       withLock() — the "transaction" primitive
  src/config.ts     Script Properties keys
  appsscript.json   manifest (V8, Asia/Kuala_Lumpur, web app = execute as owner)
  build.mjs         bundles src → dist/Code.js (gitignored)
../shared/          schema + API contract shared with the web app
```

## First-time deployment (once per environment: dev, prod)

Do this **signed in as the owner DELIMa account** (ADR-0002). Steps 7–8 double as the
go/no-go check for anonymous web-app access.

1. Create a standalone Apps Script project at <https://script.google.com> → New project.
   Copy its Script ID (Project Settings).
2. Locally: `cp backend/.clasp.json.example backend/.clasp.json` and paste the Script ID.
3. `npx @google/clasp@3 login` (as the owner DELIMa account), then `npm run backend:push`.
4. In the Apps Script editor, run **`setupSpreadsheet`** and approve the permissions.
   It creates the `NoVA` Drive folder, its subfolders, the **NoVA — Data** and
   **NoVA — Audit** spreadsheets, every tab and header, and stores their IDs in Script Properties.
5. Project Settings → Script properties: add `SUPABASE_URL` and `SUPABASE_ANON_KEY`
   (from Supabase → Project Settings → API), plus `BOOTSTRAP_SUAK_EMAIL` (the first SUAK's
   DELIMa address) and optionally `BOOTSTRAP_SUAK_NAME`.
6. Run **`bootstrap`** once. It creates the role list, registers the first SUAK and a
   session named "… (DEMO)" that SUAK replaces by creating and activating the real session. Running it again changes nothing.
   Then run **`installTriggers`** once (daily Supabase keep-alive).
7. Deploy → New deployment → Web app. Execute as: **Me**. Who has access: **Anyone**.
   Copy the `/exec` URL into the web app's `VITE_API_URL`.
   If "Anyone" is not offered, the DELIMa admin blocks anonymous web apps: **stop** (ADR-0002, R2).
8. Check in a private window **not signed in to Google**: the `/exec` URL shows
   `{"ok":true,"data":{"status":"ok",...,"configured":true}}`, not a Google sign-in page.

Re-running `setupSpreadsheet` after a schema change only **adds** tabs/columns. It never
deletes, renames or reorders anything. **Schema v2 (Phase 1)** adds `user_roles.profile_id`:
if you ran setup before Phase 1, run `setupSpreadsheet` again before `bootstrap`.

After the first SUAK signs in, everyone else is registered from **Pengurusan → Pengguna**
in NoVA. Do not add users by editing the sheets.

## Updating an existing deployment to this release (schema v3)

1. `npm run backend:push` (or paste the new `backend/dist/Code.js` into the Apps Script editor).
2. Run **`setupSpreadsheet`** again: it adds the new tabs (`profile_areas`, `document_types`,
   `notice_groups`, `opr_versions`) and columns. Nothing is deleted.
3. Run **`bootstrap`** again: it adds three DEMO letter/certificate types (safe to repeat).
4. Run **`installTriggers`** again: it adds the 15-minute `sendScheduledNotices` trigger.
5. Authorise the new permissions if asked (sending mail and Drive file creation).
6. Deploy → Manage deployments → edit → **New version** (keep the same deployment/URL).
7. Redeploy the site on Vercel (new security headers and screens).

Then follow `docs/UAT-CHECKLIST.md`.

## Updating to the NoVA release (schema v5)

1. Paste the new `backend/dist/Code.js` (or `npm run backend:push`).
2. Run **`setupSpreadsheet`** again: it adds the `site_content` tab (editable page content). Nothing is deleted.
3. Deploy → Manage deployments → edit → **New version**.
4. In **Pengurusan → Tetapan** fill in *Telefon perhubungan (SUAK)*, *Telefon perhubungan (Naib SUAK)* (and their labels),
   *Alamat* (the first line is shown in bold) and *Pautan portal rasmi JPP*. The footer shows the call and WhatsApp buttons only for numbers that are set.
5. Sign in as SUAK and use the **Suntingan** button in the header to edit page texts, links, photos and files.
   Under **Organisasi**, add the organisation chart, the work-progress list and the leadership legacies.

## Updating to the access-control / notifications / numbering release (schema v6)

1. Paste the new `backend/dist/Code.js` (or `npm run backend:push`). `appsscript.json` now also lists `script.send_mail`: re-authorise when asked.
2. Run **`setupSpreadsheet`** (adds `push_tokens`, announcement attachment columns, series category columns, template blanks). Nothing is deleted.
3. Run **`installTriggers`** again, then Deploy → Manage deployments → edit → **New version**.
4. **Pengurusan → Nombor rujukan:** create one series per letter category (e.g. 100, 200, 300): category code and name, file number, volume,
   next serial, format `JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})` (button "Guna format piawai JPP"). To let the vice manage these, grant the area
   *Urus kategori & siri nombor rujukan* in Pengurusan → Pengguna.
5. **Tetapan → Jawatan:** edit the positions list (YDP, SUAK, NSUAK, BAK, NBAK, …). Set positions in Pengguna → Keahlian.
6. **Device notifications (optional, one-time):**
   1. Firebase Console → create a project → Project settings → *Cloud Messaging*: note the **Web Push certificate** (VAPID public key).
   2. Project settings → *Your apps* → add a **Web app**: copy `apiKey`, `projectId`, `messagingSenderId`, `appId`.
   3. Project settings → *Service accounts* → **Generate new private key** (a JSON file). In the Apps Script editor open
      Project Settings → Script properties and add `FCM_SERVICE_ACCOUNT` = the whole JSON text. Never commit or share this file.
   4. In NoVA → Tetapan → *Notifikasi peranti (Firebase)* paste the web config as JSON, e.g. `{"apiKey":"…","projectId":"…","messagingSenderId":"…","appId":"…"}`, and the VAPID key.
   5. Each member opens the profile menu → *Pilihan e-mel* → **Hidupkan notifikasi**. Test with Panel Pentadbir → *Uji ke peranti saya*.
7. Redeploy the site on Vercel (new security headers allow Firebase and Google profile photos).

## Handover to a new owner

Follow the procedure in [ADR-0002](../docs/adr/0002-delima-sign-in-and-ownership.md#ownership-handover-each-change-of-leadership-and-before-the-owner-graduates).
Key points: transfer ownership of the folder, both spreadsheets and this project; the new owner
makes a **new deployment** and re-runs `installTriggers`; update `VITE_API_URL`.

## Updating

`npm run backend:push`, then Deploy → Manage deployments → edit → **New version**.
Keep the same deployment so the `/exec` URL does not change.

## Rules

- Never share the spreadsheets or folders with users. The gateway is the only door.
- Never edit sheets by hand except for recovery, and record the reason.
- Every write that checks-then-writes goes inside `withLock()`.
- Read and write columns by header name (schema), never by position.
- Public actions return only `publicColumns` of published rows.

## Updating to the HiPER-parity release (schema v4)

1. Paste the new `backend/dist/Code.js` (or `npm run backend:push`).
2. Run **`setupSpreadsheet`** again: it adds the new columns (announcement English text, notification
   preferences, canned replies and brand settings live in Settings). Nothing is deleted.
3. Run **`installTriggers`** again: it adds `sendReminders` (daily, ~09:00) and `backupToDrive`
   (monthly, 1st). Authorise the Drive permission if asked.
4. Deploy → Manage deployments → edit → **New version**.
5. In **Pengurusan → Tetapan** set *Alamat laman NoVA* (`app_url`) so e-mails contain a working link.
6. Open the site: sign in as SUAK, change the logo/favicon under *Jenama*, and check *Keterlihatan halaman*.

Each person can switch system e-mails off under the profile menu → **Pilihan e-mel**. SUAK can switch all of
them off with *Hantar e-mel sistem* in Tetapan.
