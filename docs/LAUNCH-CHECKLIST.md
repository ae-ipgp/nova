# NoVA launch checklist (owner)

Everything below is done by the owner (SUAK or the person who owns the Google account), in this order. Nothing here sends e-mail.

## 1. Gateway (Apps Script)
1. `npm run backend:build`, then `npm run backend:push` (or paste `backend/dist/Code.js`).
2. Run **`setupSpreadsheet`** once. The schema is now **v8** (adds `announcement_reads` and `gallery_items`, and two feedback columns on requests). Safe to run again.
3. Run **`bootstrap`** once (needs Script Property `BOOTSTRAP_SUAK_EMAIL`).
4. Run **`seedLaunchContent`** once to fill every page with clearly labelled `(DEMO)` records (announcements, templates, archive, meetings, NoMe drafts,
   e-OPR draft, leadership, reference series 100 / file 2 / serial 65). It sends nothing and issues no reference number. Edit or delete the demo
   records in the workspace; the demo accounts are suspended and cannot sign in.
5. Run **`installTriggers`** (adds the Monday 08:00 weekly digest next to the existing ones).
6. Redeploy the web app (new version) and keep the URL in Vercel's `VITE_API_URL`.

## 2. Front end (Vercel)
Merge the branch and let Vercel build. Check `/` loads with the aurora screen, sign in, and open each module once.

## 3. Before announcing
- Replace the `(DEMO)` texts in Panel Pentadbir (Organisasi, Pengumuman, …) and in the workspace modules.
- Pengurusan → Nombor rujukan: confirm category 100's name and the volume (placeholder `Kategori 100 (DEMO)`, volume 1).
- Pengurusan → Jenis dokumen: replace the CONTOH letter wordings with the approved formats.
- Tetapan: contacts, JPP portal link, positions list, logo/favicon, Firebase web config (optional device push).

## 4. Yearly
Pengurusan → Sesi JPP → **Serah tugas sesi** archives the old session, starts the new one, carries members over (names or names and positions)
and starts a new reference series for the new year, in one confirmed step.

## 5. New in the ZIP integration
- Portal Saya (my requests with timeline, cancel, star feedback), Panel → Statistik (+ year-end package), Galeri, Data (anonymise, SUAK only), editable Nuri FAQ.
- Run `setupSpreadsheet` again after pushing `Code.js` so the new tab and columns exist before anyone opens these pages.

## 6. Module renames (2026-12)
- New addresses, codes and visibility keys are documented in CLAUDE.md; old addresses redirect and old visibility settings are still honoured.
- Drive now uses folders "Arkib" and "Hab Templat". Run `setupSpreadsheet` once to create them; existing files stay in the old "e-Arkib" and "Templat" folders and keep working.

- Schema v9: run `setupSpreadsheet` once after pushing the new `Code.js`. It renames the existing tabs in place (no data moves) and migrates `nome.*` permissions to `hebahan.*`. Do this before anyone uses Hebahan, Hab Templat or Arkib, because the gateway now looks for the new tab names.
