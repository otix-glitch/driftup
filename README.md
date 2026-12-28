# Drift Up: Real 3D Racing

A 3D arcade racer by OTIX Games: career, time trial, online races and the Gauntlet.

- `public/` is the game. `api/` and `lib/` are the server for sign-in and online races.
- `npm install`, then `npm run dev`, opens it on http://localhost:3000. `npm test` checks the server.

## Settings (Vercel → Project → Settings → Environment Variables)

| Name | What it is |
|---|---|
| `GOOGLE_CLIENT_ID` | The Web application client ID from Google Cloud. Not secret. |
| `SESSION_SECRET` | At least 32 random characters. Keeps sign-ins genuine. Secret. |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | A Neon Postgres database, so everyone meets even when Vercel runs several copies of the server. Neon's Vercel integration adds both. Secret. |

Without the first two, online shows "not set up yet" and everything else works. Without a database, players often land on different copies and not see each other.

In Google Cloud, add the site's address (for example `https://your-site.vercel.app`) under **Authorized JavaScript origins**. No redirect address or client secret is needed.

## Android app

`android/` opens the live site full screen. Build with the Android SDK installed and the signing key outside this folder: `KEY_FILE=/path/driftup.keystore KEY_PASS=... gradle assembleRelease` in `android/`. Raise `versionCode` for each store release. `site/.well-known/assetlinks.json` must hold the fingerprint of the key that signs what players install, or a browser bar appears. If a store signs the app itself, add its fingerprint there too. Never commit the key.

## What is stored

No accounts and no email addresses. A signed cookie holds a first name and a one-way tag for 14 days. Who is online lives in memory and one small table, and disappears a few minutes after they leave.

See `CREDITS.md` for the makers of the models, music and sounds. Car makers' names and emblems belong to them.
