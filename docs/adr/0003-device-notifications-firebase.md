# ADR-0003 — Device notifications through Firebase Cloud Messaging

**Status:** accepted (owner request: "send notifications to users' devices like app notifications").

## Context
NoVA is a website (installable as an app). Announcements, memos and media statements must not be missed, so JPP members
should be able to receive notifications on their phones and computers even when NoVA is closed. The gateway is an
Apps Script web app (ADR-0001). Apps Script cannot sign the ES256 (ECDSA) tokens or encrypt the payloads that the raw
Web Push protocol needs, so it cannot talk to browser push services directly.

## Decision
Use **Firebase Cloud Messaging (FCM)** purely as a delivery service:
- The browser registers a device and receives a token (Firebase JS SDK, loaded on demand). The token is stored in the
  `push_tokens` sheet through `me.push.register`; it is never returned by any read.
- The gateway sends with FCM HTTP v1 from Apps Script (`UrlFetchApp`), authenticating with a service-account JWT signed by
  `Utilities.computeRsaSha256Signature`. The service-account JSON lives **only** in Script Property `FCM_SERVICE_ACCOUNT`.
- Messages are data-only (`title`, `body`, `url`); `public/sw.js` shows them. Nothing confidential is ever sent: a title and
  a short summary of an announcement that members can already read.
- The Firebase *web* config (apiKey, projectId, …) and the VAPID public key are not secret and are kept in Tetapan.
- Everything degrades gracefully: without the configuration, announcements still go out by e-mail and the profile
  menu says device notifications are not set up.

## Consequences
- Firebase is a third-party service in the delivery path (token + notification text). It is not used for sign-in, storage
  or any record; Supabase remains login-only and Sheets/Drive remain the records.
- iPhone/iPad receive notifications only after NoVA is added to the Home Screen (iOS 16.4+).
- Devices that stop accepting messages are forgotten automatically (the push service reports them as invalid).
- A member who switches "Pengumuman dan notis baharu" off in Pilihan e-mel receives neither the e-mail nor the push.
