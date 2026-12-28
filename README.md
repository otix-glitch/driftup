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

`android/` is the Android app, com.otixgames.driftup: the game in its own window, not a browser. `public/` is packed inside it. Models, pictures and sounds always come from the app; the code comes from the live site when there is a connection, so give a changed asset a new file name or installed apps keep the old one. Sign-in uses the phone's account picker, which needs an **Android** OAuth client in Google Cloud with this package name and the signing key's SHA-1.

Build with the Android SDK installed and the signing key outside this folder: `KEY_FILE=/path/driftup.keystore KEY_PASS=... gradle assembleRelease` in `android/`. Raise `versionCode` for each store release. Never commit the key.

## What is stored

No email addresses. A signed cookie holds a first name and a one-way tag for 14 days. Who is online lives in memory and one small table, and disappears a few minutes after they leave. A signed-in player's progress is one row in `du_saves`, under that tag, until they delete it (Settings, in the game). `cloud.js` in the game merges progress from several devices.

**Never change `SESSION_SECRET`.** The tag is made with it, so a new value signs everyone out and cuts every player off from their saved progress.

See `CREDITS.md` for the makers of the models, music and sounds. Car makers' names and emblems belong to them.
