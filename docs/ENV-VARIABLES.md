# Environment variables (Vercel and Apps Script)

## Vercel (Project → Settings → Environment Variables) — exactly four, all public values
| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://mgwelkoewkazqkporyej.supabase.co` (no trailing slash or path) |
| `VITE_SUPABASE_ANON_KEY` | the Supabase **publishable** key (`sb_publishable_…`) |
| `VITE_API_URL` | the Apps Script web app URL ending in `/exec` |
| `VITE_APP_BASE_URL` | the live site address, e.g. `https://<your-site>.vercel.app` (no trailing slash) |

Nothing else is read by the app. Any other variable in Vercel (old Supabase URLs/keys, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_*`, `SUPABASE_URL`, `DATABASE_URL`, …)
is unused and should be deleted; a service-role key must never be in Vercel. Changes need a redeploy.

## Apps Script (Project Settings → Script properties)
`SUPABASE_URL` and `SUPABASE_ANON_KEY` (the same two Supabase values as above), plus the properties written by `setupSpreadsheet`
(`SPREADSHEET_DATA_ID`, `SPREADSHEET_AUDIT_ID`, `DRIVE_ROOT_FOLDER_ID`) and optional `FCM_SERVICE_ACCOUNT`. Re-deploy the web app after changing them.

## Supabase dashboard
Authentication → URL Configuration: Site URL = the live site; Redirect URLs include the live site. Google provider enabled with the Google client ID/secret;
the Google OAuth redirect URI is `https://mgwelkoewkazqkporyej.supabase.co/auth/v1/callback`.
