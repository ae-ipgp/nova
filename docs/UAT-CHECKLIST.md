# User acceptance checklist (run on the real deployment)

Everything below passed in automated tests against in-memory fakes, **not** against real Google
or Supabase. Run this list once after deploying, before publishing the address. Mark each
line with the date and initials. Blueprint acceptance tests are cited (AT-xx).

## 0. Deployment sanity
- [ ] `/exec` URL opens in a private window (not signed in to Google) and shows `"ok":true` and `"schemaVersion":3`.
- [ ] Site opens on the Vercel URL; browser console shows **no** red errors (CSP in force).
- [ ] `npm run check` passed on the commit that was deployed.

## 1. Sign-in and roles (AT-02, AT-12)
- [ ] SUAK signs in with DELIMa and reaches the workspace.
- [ ] A Gmail account is refused. An unregistered DELIMa account sees "Akaun belum didaftarkan".
- [ ] SUAK registers a member; the member signs in and sees no Pengurusan.
- [ ] SUAK suspends the member; their next click shows "Akaun tidak aktif" (AT-12).
- [ ] SUAK cannot suspend or demote the only active SUAK.

## 2. Reference numbers and letters (AT-03, AT-04, AT-05)
- [ ] **Before** a series exists, approving a request fails with "Siri ... belum ditetapkan".
- [ ] SUAK saves a series (format confirmed by the institution); preview shows the expected number.
- [ ] A member submits a request and gets a temporary `PRM-…` ID, no official number.
- [ ] A member and a Secretariat user cannot approve (AT-02).
- [ ] SUAK approves → exactly one number is issued; the register shows it; the sequence advanced.
- [ ] Two SUAK browser tabs approve two different requests at the same moment → two different numbers (AT-04).
- [ ] Rejecting needs a written reason, issues nothing, the applicant sees the reason (AT-05).
- [ ] Voiding keeps the number in the register as "Dibatalkan"; the next request gets the next number.
- [ ] A request with a document type produces a PDF. **Open the PDF and check:** A4 page, nothing cut
      off, the reference number and date are right, no unapproved wording, the DEMO banner shows for
      sample types only. If the page is Letter-sized or the layout breaks, report it before go-live.
- [ ] `/semak` confirms a real number as "sah", a voided one as "dibatalkan", and a made-up one as not found.

## 3. Meetings and attendance (AT-06, AT-07)
- [ ] Create a meeting; every active member is invited; a member sees it, an outsider does not.
- [ ] Record attendance; an "excused" entry needs a private reason; members never see others' reasons.
- [ ] Verify (SUAK, or Secretariat after being granted "Sahkan kehadiran").
- [ ] Editing a verified record needs permission and a reason, and appears in the audit log (AT-06).
- [ ] Publish the meeting; `/kehadiran` shows counts only (aggregate); no names or reasons (AT-07).
- [ ] An unpublished meeting's data is not returned to a signed-out visitor.
- [ ] Minutes: draft → submitted → SUAK approves; members see only the approved version.

## 4. NoMe email (AT-08, AT-09)
- [ ] Secretariat without delegation cannot open NoMe; with "Sediakan NoMe" can draft but not send.
- [ ] Preview matches the intended text, subject and recipient count (AT-08).
- [ ] Send to a small test group (2–3 real addresses). Each person gets **one** copy; check the Inbox
      (not Spam) and that Reply goes to the Reply-To address.
- [ ] Check the remaining daily quota shown before sending matches `MailApp` expectations.
- [ ] Force a failure (include a deliberately wrong address); the notice shows "separa", retry sends
      only to the failed one and nobody gets a duplicate (AT-09).
- [ ] Schedule a notice for ~20 minutes ahead; it is sent once by the 15-minute trigger.

## 5. Templat, e-OPR, e-Arkib (AT-10, AT-11)
- [ ] Upload a PDF template; a member can download it; archived ones disappear for members.
- [ ] Public template appears on `/templat` only when SUAK marks it Awam; an internal one never does.
- [ ] Build an OPR on a phone: reload mid-way and the draft is restored; add 4 photos (they shrink).
- [ ] Export the draft PDF and the approved PDF (AT-10): **exactly one A4 page, nothing clipped**, photos
      sharp, text readable, in all three styles (Korporat, Editorial, Infografik). If photos are missing
      in the PDF, report it (HTML→PDF image support differs by Google account).
- [ ] After approval the OPR is in e-Arkib with metadata and cannot be edited.
- [ ] A private archive file is refused for a member and for a signed-out visitor (AT-11).
- [ ] Publishing makes a separate public copy; withdrawing it removes it from `/arkib`.

## 6. Settings, audit, maintenance
- [ ] Tetapan saves; contacts show in the site footer; privacy page shows "Belum ditetapkan" until text is set.
- [ ] Maintenance mode: a member's save is refused with the message; SUAK still works; the banner shows.
- [ ] Log audit lists the actions above with who/when.

## 7. Session rollover and recovery (AT-13, AT-14)
- [ ] Create the next session and activate it; the old session becomes archived and its records stay readable (AT-13).
- [ ] Make a copy of both spreadsheets and the Drive folder; open the copies and confirm the data is readable (AT-14).
- [ ] Walk through the ADR-0002 ownership handover on paper with the person who will take over.

## 8. Phone and accessibility spot-checks
- [ ] On a phone: login, dashboard, e-Surat request, attendance view, OPR wizard all usable without sideways scrolling.
- [ ] Keyboard only: tab through the login page and open/close a dialog; focus is visible.
- [ ] "Install app" works on Android Chrome; after a deploy, reopening the app shows the new version.

## 9. Themes, language, search, brand, visibility (HiPER-parity layer)
- [ ] Appearance menu (palette icon): Mutiara, Lazuardi, Zamrud and Automatik all load without a white flash on reload;
      Automatik follows the device's light/dark setting.
- [ ] Switch to English: menus, forms, buttons, errors from the server and dates are English; PDFs, letters and e-mails stay Malay.
      Ask a bilingual member to read the English text.
- [ ] Ctrl+K (or `/`) finds a page, a letter, a meeting and a document you may see; a member never sees records they cannot open.
      Signed out, `/` search shows only published public items.
- [ ] Tetapan → Jenama: upload a logo and a favicon; both appear after a reload (browser tab shows the new favicon).
      "Pulihkan lalai" restores NoVA's own.
- [ ] Tetapan → Keterlihatan halaman: set *Arkib Awam* to Akan datang (public sees the notice), *Templat* in the workspace to
      Disembunyikan (a member cannot open it; SUAK still can, with a banner).
- [ ] Submit a reference-number request: SUAK receives an e-mail. Approve it: the applicant receives one.
      Switch the kind off in *Pilihan e-mel* and confirm it stops. An access-changed notice still arrives.
- [ ] Assign a follow-up action due in 3 days; the owner gets the daily reminder (run `sendReminders` once by hand to test).
- [ ] Run `backupToDrive` once; a dated folder appears in Drive. Tetapan → *Muat turun sandaran* downloads a ZIP that opens.
- [ ] Turn the Wi-Fi off after loading the public site: the outage notice appears with the Secretariat's contacts.
- [ ] Rejecting a request offers the canned replies from Tetapan.
- [ ] Start a new announcement, reload the page: the unsaved draft is restored; "Buang draf" clears it.

## 10. NoVA rename, editable content, footer, Organisasi
- [ ] The name reads **NoVA** everywhere (tab title, header, e-mails, PDFs). The header shows the new logo and "Notion of Virtual Assistance"; the favicon is the new logo.
- [ ] Home hero reads "Inovasi Maya, untuk Legasi" (English: "Virtual Innovation, for the Legacy"). Switch the language and check the footer line "Berwibawa, berintegriti" / "Authoritative, and with Integrity" is italic.
- [ ] Footer: both phone numbers show with **Hubungi** (opens the phone app) and **WhatsApp** (opens a chat with the right number); the first address line is bold; the visitor counter goes up by one per new browser session; the JPP portal link opens in a new tab.
- [ ] `/log-masuk` has the same header and footer as the home page. `/mengenai` redirects to `/organisasi`.
- [ ] Sign in with your DELIMa account: the header shows your Google photo (initials if none) and the dashboard greets you with your full name ("Selamat pagi, MUHAMMAD …").
- [ ] As SUAK press **Suntingan**: dashed outlines appear. Change the hero text (both languages), a button label and its link, hide a block, upload a photo (Organisasi → Carta) and a PDF, and add items to *Kemajuan kerja* and *Legasi kepimpinan*. Reload as a signed-out visitor: the changes show. **Pulihkan asal** brings the original back.
- [ ] A member and a visitor do not see the **Suntingan** button, and calling `admin.content.set` with a member's token is refused.
- [ ] The appearance (theme) popover is solid, not see-through.

## 11. Access, announcements, notifications, numbering, templates (latest)
- [ ] Signed out: the menu shows Laman Utama, Organisasi, Pengumuman, Templat, Arkib Awam, Semak Keaslian but **not Kehadiran**; opening `/kehadiran` goes to sign-in. A registered JPP member sees Kehadiran with names and statuses (never reasons).
- [ ] A member's Ruang Kerja shows notices, meetings, requests, templates and e-OPR. Only SUAK, the vice and the secretariat see **Panel Pentadbir**; a member opening `/workspace/panel` is refused.
- [ ] Profile menu: photo + name, position (set in Pengurusan → Keahlian from the positions list), Ruang Kerja, Panel Pentadbir (staff only), Pilihan e-mel, Log keluar.
- [ ] Panel Pentadbir → each page tab lists its texts, buttons, links, photos, files and cards; edit one in Malay, press **Terjemah automatik ke English**, save, and see it on the public page in both languages.
- [ ] Logos: upload a transparent PNG as the header logo, the footer logo and the favicon: no white box appears behind any of them.
- [ ] Papan Notis → new notice with an attached PDF and "Hantar e-mel…" ticked: within about a minute every JPP e-mail address receives it once; members can download the attachment; a public announcement's attachment downloads on the public Pengumuman page.
- [ ] Device notifications (after the Firebase set-up in backend/README): a member turns them on; publishing an announcement shows a notification on the phone/PC even with NoVA closed; tapping it opens Papan Notis. *Uji ke peranti saya* works. A member who switches announcements off gets neither.
- [ ] Nombor rujukan: create categories 100 and 200; a member uploads a letter in e-Surat choosing 100; SUAK opens the uploaded letter, approves, and the number looks like `JPP/26/100/2 JLD. 4 (65)`; the next one ends `(66)`. The vice without the delegated area cannot open the series page.
- [ ] Templat: SUAK uploads a DOCX and a PDF of an official form; the blanks are listed for review; a member presses **Isi dalam talian**, fills the boxes and downloads the filled file (open it in Word/Adobe: wording and layout unchanged); **Muat turun / cetak** still gives the blank template.
