# CLAUDE.md — NoVA (Notion of Virtual Assistance)

`docs/NOVA_Product_Blueprint_v1.0.pdf` is the primary specification. Do not silently change
product scope, roles, module names, approval rules or design direction.

## Binding product decisions
- One modular app, eight modules (M01–M08), public portal + authenticated workspace. JPP IPGKKB only.
- SUAK is the operational owner with full administrative authority inside NoVA.
- System Administrator is technical only — never inherits content/reference approval powers.
- NoVA is separate from HiPER; no HiPER integration in v1.0.
- Storage (ADR-0001): Google Sheets for records, Google Drive for files, Google Apps Script
  gateway (`backend/`) as the only server. Supabase is for login ONLY — no tables, storage or functions.
- Sign-in (ADR-0002): DELIMa Google accounts only (`@moe-dl.edu.my`, `shared/identity.ts`), no passwords.
  Access requires an active profile registered by SUAK; the gateway decides, not Supabase.
- Owner of Sheets/Drive/Apps Script is a personal DELIMa account; follow the ADR-0002 handover procedure.

## Engineering rules
- Work one phase at a time (§13). Current phase is recorded in `docs/PHASE-*-REPORT.md`.
- `src/config/modules.ts` is the module/requirement registry; keep requirement IDs in sync with §07.
- Design tokens live only in `src/styles/tokens.css`. Do not use raw hex or default Tailwind colours.
- Blue Editorial Futurism: navy/blue/white, editorial type, restrained visuals. No gradients
  everywhere, glassmorphism, emoji navigation or decorative charts. Illustrations on the landing page only.
  **Owner-approved update (NoVA redesign):** a friendlier card-based look (20–28 px radii, soft shadows, curved navy module rail,
  light dashboard with the mascot). The palette and the no-decorative-charts rule still apply.
- The browser never talks to Sheets/Drive. Add every operation as a gateway action in
  `shared/api-contract.ts` + `backend/src/router.ts`, with an explicit access rule and role check.
- Frontend guards are UX only; authorisation happens in the gateway.
- Schema changes go in `shared/schema.ts` (append columns only, bump SCHEMA_VERSION) and are
  applied by `setupSpreadsheet`. Address columns by header name, never by position.
- Every check-then-write (reference numbers, unique checks, status transitions) runs inside `withLock()`.
- Public actions return only `publicColumns` of published rows; never return `restricted` columns to unauthorised roles.
- Secrets live in Apps Script Script Properties. Never `VITE_`-prefix them; never commit `.env` or `.clasp.json`.
- Never invent letter formats, reference-number formats, retention periods or approval authority —
  use clearly marked configurable placeholders. Never show invented statistics.
- All seed/sample data must be labelled DEMO.

## Rules added in the release-candidate work
- Delegated capabilities ("Jika diberi") are `profile_areas` (`shared/domain.ts` AREAS). Reference-number
  approval is never an area: SUAK only, except the owner-approved **deputy delegation** (`approval_delegations`, schema v10): SUAK alone lends approve/reject of reference requests to one active secretariat member for at most 90 days, one at a time, audited, revocable; voiding numbers stays SUAK-only. UI checks use `useCan()` / `me.canApproveReferences`; the gateway is authoritative.
- Letter/certificate wording lives only in `document_types` templates approved by SUAK. The code adds no
  salutation, closing, motto or format; sample types are `is_demo` and print a CONTOH banner.
- Reference numbers are issued only inside `ref.approve` under the lock: pick number → render PDF →
  then write. Numbers are voided, never edited, deleted or reused (`mutableColumns` on the register).
- Public actions return only `publicColumns` of published rows (tests assert exact key sets).
  Public attendance defaults to aggregate; reasons and emails never leave the gateway.
- NoMe: one message per recipient, `confirmCount` must match, quota is checked first, per-recipient
  idempotency keys make retries safe. Email text is escaped.
- e-OPR one-page budget is `shared/opr-html.ts` (4,000 chars; 2,500 with photos), measured in Chromium.
  The web preview and the PDF use the same renderer. Re-measure if the layout changes.
- Uploads: allow-listed type, size cap and magic-byte check (`readFile`). Images are shrunk in the browser.
- Content-Security-Policy is in `vercel.json` (no inline scripts, fonts are not inlined). Test with a
  production build, not the dev server.
- Mascot images are optional static PNGs in `public/mascot/`; see `docs/MASCOT.md`. Never block a screen on them.

## Rules added with the HiPER-parity layer
- Colours come only from tokens. There are exactly two themes: **Fajar** (bold cobalt, light — the base values in `src/styles/tokens.css`) and **Fajar Malam** (its dark version, `data-theme='malam'`, overrides in
  `src/styles/themes.css`); Automatik follows the device and picks one of them. Mutiara, Lazuardi and Zamrud were removed (old saved choices map to Fajar / Fajar Malam). Overrides use the same token names; use `text-heading`/`text-link` for text and `bg-navy`/`bg-blue` for surfaces, never the reverse.
  Add a pair to `tests/themes.test.ts` when you add a new text/surface combination.
- Every visible string goes through `t('Malay source')` (`src/i18n`). Malay is the source language; English lives in
  `src/i18n/en/*.ts`. Never split a sentence around a value: use `t('… {n} …', { n })`. Labels in tables declared at module level are
  translated where they are rendered. Run `node scripts/i18n.mjs missing` (also a test) after adding text.
- Letters, certificates, e-mails and PDFs are **not** translated; only the interface is.
- Logo, favicon and brand colours are managed settings (`brand_*`); change them only through `admin.brand.set`.
- Page visibility (`vis_pub_*`, `vis_ws_*`) is enforced in the gateway router for everyone but SUAK; the UI only mirrors it.
- System e-mails (`backend/src/notify.ts`) are best-effort and must never block or roll back the action that triggers them.
  Security notices cannot be switched off by the user.
- Search is role-filtered in the gateway (`search.global`); the public search returns published rows only.

## Rules added with the NoVA rename and editable content
- The product is **NoVA** (Notion of Virtual Assistance), formerly NO.VA. Never write "NO.VA". The logo files are
  `public/brand/logo-main.png` (nav, favicon source) and `logo-full.png` (footer); SUAK can still override the main logo in Tetapan.
- Editable page content: wrap texts in `<Cms id="page.section.name" ms="Malay source" />`, buttons/links in `<CmsLink>`,
  photos in `<CmsImage>`, downloads in `<CmsFile>`, repeating blocks with `useCmsList`. SUAK, the vice and the secretariat edit them only in
  Panel Pentadbir → page tabs (`site_content` sheet; `admin.content.set`); there is no inline edit mode on the site. Ids are stable: never rename one without a migration. Links are validated
  (`https://`, `/path`, `mailto:`, `tel:` only).
- Contacts, phone numbers, the JPP portal link and social links live in Tetapan (not in the page code). Phone links are built
  by `src/lib/phone.ts`. The visitor counter only increments a number (`public.visit`); nothing about the visitor is stored.
- The workspace and the public site share one header (`SiteHeader`). The Google profile name and photo come from the
  Supabase token (`useAuth().identity`); the CSP allows `https://*.googleusercontent.com` for images only.
- English term: "Pejabat Setiausaha Agung Kehormat" = "The Secretary's Office". The role "Sekretariat" stays "Secretariat".

## Rules added with access control, notifications, numbering and templates
- **Who sees what.** The public (not signed in) may: read the public pages, download public templates, verify a reference number.
  **Kehadiran is JPP-only** (`public.attendance` requires a member/secretariat/SUAK token and returns named rows, never reasons).
  `/workspace` = **Ruang Kerja** for every JPP member; `/workspace/panel` = **Panel Pentadbir** for SUAK, the vice and the secretariat only
  (`isPanelStaff`). Sign-in works only for emails SUAK/the vice registered. Positions come from the setting `positions_list`.
- **Page content** is edited in Panel Pentadbir → one tab per page (`src/config/content-registry.ts`; a test keeps it in step with the
  `<Cms id=…>` usages). `admin.content.set/reset` accept SUAK **and** the secretariat. Machine translation (`text.translate`, LanguageApp) fills English
  text on request and for readers on cards; letters, certificates and e-mails stay Malay.
- **Logos are drawn as supplied** (transparent stays transparent; never add a white plate). The admin can replace the header logo, the footer
  logo and the favicon; the dark theme gives transparent logos a light halo in CSS only.
- **Announcements** may carry one attachment (Drive id never leaves the gateway; downloads go through `ann.file` / `public.announcements.file`).
  When one goes live it is e-mailed to every JPP member and pushed to their devices **once** (`notify`/`notified_at`); sending happens
  outside the sheet lock (`claimAnnouncements` then `deliverAnnouncement`).
- **Device push** (ADR-0003): Firebase is delivery only; the service-account key is only in Script Property `FCM_SERVICE_ACCOUNT`;
  tokens are never returned by a read; messages carry no confidential content.
- **Reference numbers** follow the JPP pattern `JPP/{YY}/{CAT}/{FILE} JLD. {VOL} ({SEQ})` (tokens in `shared/reference-format.ts`).
  One active series per year **and category code**; SUAK, or a member holding the delegated area `series.manage`, sets category code/name,
  file number, volume and the next serial. A request is an **uploaded letter** (PDF/DOCX) that SUAK reviews; SUAK alone approves and the
  number is issued under the lock as before.
- **Official templates**: blanks are found in the browser (`shared/docx-fields.ts`, `src/lib/pdf-fields.ts`), reviewed by staff and stored as
  `fields_json`; students fill them on `/workspace/templat/:id/isi` and the filled file is built in the browser (nothing typed is sent
  to the server). Never rewrite a template's own wording.

## Rules added with the launch design pass (HiPER-parity layers)
- Atmosphere lives in `src/styles/premium.css` and uses only theme tokens: `.ambience` (markup in `index.html`, outside `#root`), `.hero-title` + `<Words>`
  (dither is applied to each word, not the parent), `.page-head` art, `.band`, `.halo`, crystals, Fajar loading screen, poster/viewer, print. Every animation is
  listed in the reduced-motion block at the end of that file: add new ones there. Fonts are free stand-ins (Fraunces + Nunito).
- Never leave a finished animation holding a `transform` on a page wrapper (use `backwards` fill, not `both`): it traps `position: fixed` dialogs.
- Loading screen "Fajar" (`.nova-boot`, section 11 of `premium.css`) = `#boot` in `index.html` + `src/lib/boot.ts`; first visit defaults to Malay and feedback sound on (both can be changed in the appearance menu); the home page has no scroll-pinned stamp section (the old `stamp` quest was removed); theme and cached logo come from `public/theme-boot.js`.
- Launch content is `backend/src/demo-seed.ts` (`seedLaunchContent` in the editor): labelled DEMO, suspended demo accounts, nothing e-mailed, no reference number issued.
- Read receipts (`ann.read`/`ann.reads`, sheet `announcement_reads`, schema v7), minutes QR (`public.verify.minutes`, existence only), weekly digest
  (`sendWeeklyDigestMail`, opt-out kind `weekly_digest`) and session handover (`admin.sessions.handover`, SUAK only, one locked step) are gateway actions with tests in `tests/backend/launch-features.test.ts` and `digest.test.ts`.
- Per-user tile order and the notice/what's-new/Nuri positions are device-local (`localStorage`); nothing about them goes to the server.

## Rules added with the ChatGPT-ZIP integration
- The two ChatGPT prototypes were mined for design and features only; the real gateway, schema and tests stay. Blend: floating glass pill header,
  bento module grid, orbit-ring hero, and a lime highlight (`--color-lime`, tags / active nav / play buttons / bento icons only; text on it is `navy-900`;
  never lime text on a light surface). Add new lime uses to `tests/themes.test.ts`.
- Schema v8: `reference_requests.feedback_rating/feedback_note`, sheet `gallery_items`. Portal Saya (`/workspace/portal-saya`, members and up),
  `admin.stats`, `admin.year.export` (metadata only), `admin.anonymise` (SUAK only, dry run first, cut-off >= 1 year), gallery (`gallery.*`, YouTube only via
  `youtube-nocookie.com`, loaded on tap; CSP `frame-src` allows only that host), editable Nuri FAQ (`faq.items` list, empty = built-ins).

## Module names, addresses and codes (owner-approved, 2026-12)
| Code | Name | Address |
|---|---|---|
| M01 | e-Surat | `/workspace/e-surat` |
| M02 | e-Mesyuarat | `/workspace/e-mesyuarat` |
| M03 | Hebahan (was NoMe; English "Announcements") | `/workspace/hebahan` |
| M04 | Hab Templat (was Templat; public page too, `/hab-templat`) | `/workspace/hab-templat` |
| M05 | e-OPR | `/workspace/e-opr` |
| M06 | Arkib (was e-Arkib) | `/workspace/arkib` |
| M07 | Panel Pentadbir | `/workspace/panel` |
| M08 | Tetapan & Akses (was Pengurusan) | `/workspace/tetapan-akses` |
Portal Saya (`/workspace/portal-saya`) and Papan Notis are pages, not coded modules. Old addresses redirect (`LegacyRedirect`). Visibility settings are `vis_ws_hebahan`,
`vis_ws_hab_templat`, `vis_ws_arkib`, `vis_pub_hab_templat`; the old keys are still read as a fallback (`LEGACY_KEY` in `backend/src/settings.ts`).
Schema v9 renamed the stored names too: tabs `notices→hebahan_notis`, `notice_recipients→hebahan_penerima`, `notice_groups→hebahan_kumpulan`, `archive_documents→arkib_dokumen`, `templates→hab_templat`, and area keys `nome.*→hebahan.*`. `setupSpreadsheet` renames old tabs in place (`SHEET_RENAMES`) and migrates area rows (`migrateData`); old area keys are still honoured on read until it runs. Drive folders are now "Arkib" and "Hab Templat"
(existing files stay where they are; new files go to the new folders).

## Working method
1. Inspect before changing. 2. Propose the smallest safe step. 3. Implement only the agreed phase.
4. Run `npm run check`. 5. Report files changed, schema changes, test results, open issues.
Do not claim a feature is complete unless it is implemented and tested.

## Rules added with the letterhead upload and weekly event
- **Official letterhead**: SUAK uploads it in Tetapan (`admin.letterhead.get/set`, SUAK only, audited). An image replaces the three text lines on every generated
  letter/certificate; a DOCX/PDF is only read in the browser (`docxHeadLines`, `pdfHeadLines`) to propose the three lines, which SUAK confirms. The code never adds wording.
  Settings `letterhead_image_id` / `letterhead_source` are managed (not editable as plain text); no schema change.
- **Acara Mingguan** (`src/lib/quests.ts`): three challenges per ISO week from a fixed rotation (`weeklyChallenges`), 5 XP each + 10 XP bonus; streak badges at 3/7/14/30 days.
  Device-local only; nothing is invented or sent to the server. Add new repeat challenges to `WEEKLY_POOL` (they must also be quest ids).
- `tests/backend/access-matrix.test.ts` and `tests/links.test.tsx` guard every gateway action's access rule and every internal link; keep them green.
- **Adding a theme** (avoid; the owner chose two) must touch `prefs.ts`, `public/theme-boot.js`, `themes.css`, `premium.css` (crystal) and `tests/themes.test.ts`.
- **Slow I/O never holds the sheet lock.** A write handler that must mail people calls `ctx.defer(step)`: the router releases the lock, runs the step, and the step re-takes
  the lock briefly through `h.locked(...)` to record the outcome (its return value is the response). Notices use `prepareDelivery` (lock) → `sendMails` (no lock) →
  `recordDelivery` (lock); status `sending` blocks a second send, and a notice stuck in `sending` may be retried after 15 minutes. The scheduled run does the same via the `locked` argument.

## Rule added with the monthly challenge
- **Cabaran Bulanan** (`src/lib/quests.ts`): two goals per calendar month (10 visit days, 6 weekly challenges), 10 XP each + 20 XP bonus; a month badge when both are met.
  Device-local only (`nova.monthly`, `nova.monthBadges`); nothing is sent to the server. Counts are driven by `visitToday` and `markWeekly`.
- **Attendance streak** (`mtg.streak`, any signed-in role): the caller's own run of consecutive meetings attended, from verified records only. Excused/exempted meetings are skipped,
  an unexcused absence (or a late when `late_counts_as_present` is off) ends the run. Shown only to that person on Portal Saya (badges at 3/5/10, `ATTENDANCE_BADGES`). Never returns anyone else's data.
- **Seasonal accent** (`src/lib/season.ts`, `SeasonApplier`): during Merdeka (24 Aug–16 Sep), Hari Guru (10–16 May) and the SUAK-set windows for Hari Raya and a JPP occasion (`season_*` settings, Tetapan → Tema musim)
  only `--color-lime` changes, and only for people on Automatik. Colours stay pale so `navy-900` text passes AA (tested). `seasonal_themes=false` switches it all off.

## Rules added with the status page and the game switch
- **Status sistem** (`/workspace/tetapan-akses/status`, `admin.status`, SUAK only, read-only): live checks of the gateway, data sheets, schema version, active SUAK account, Supabase, Drive,
  daily e-mail quota, Firebase, scheduled triggers and last activity. The gateway sends ids/states/values only; all wording is in `status-page.tsx` (translated). Live probes (`StatusProbes`) are wired in `backend/src/main.ts`; absent probes show as "off".
- **Game layer is a SUAK setting**, `game_features`, **off by default** (also `seasonal_themes` now defaults to off). Off: no Misi NoVA menu/page (`RequireGame`), no XP toasts, no attendance-streak card
  (and no `mtg.streak` call). Gateway actions and tests stay; use `useGameOn()` in React and `isGameEnabled()` outside React.
