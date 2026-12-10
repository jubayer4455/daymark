# Daymark — Study Timer & Date-wise Logbook

A lean, offline-first study tracker built with React, TypeScript, and Tailwind CSS. One codebase powers:

1. **Vercel Website (`/`)** — Product showcase, feature overview, live web app (`/app`), and direct platform downloads.
2. **Android App (`.apk`)** — Built automatically via Capacitor inside GitHub Actions.
3. **Windows Portable App (`.zip`)** — Packaged automatically inside GitHub Actions from `desktop/`.

## Features

- **Stopwatch & Pomodoro Timer:** Timestamp-accurate tracking (safe across screen locks and tab closes), Zen fullscreen mode, and built-in Web Audio ambient noise (0 KB external audio).
- **Date-wise Logs:** Every session saves under `YYYY-MM-DD` with subject, start/end time, and study notes, plus manual entry/editing for missed sessions.
- **Calendar & 16-Week Heatmap:** Tap any day to inspect or log study time.
- **Analytics & Goals:** Daily target bar, current/longest streaks, 7/30-day SVG charts, and subject distribution.
- **Daily Study Checklist:** Plan topics and launch any task straight into the timer.
- **Offline-First + Optional Supabase Sync:** Works immediately in `localStorage` with JSON/CSV export, or enable multi-device cloud sync via Supabase.

## Local Development

```bash
npm install
npm run dev
```

Run checks:

```bash
npm run typecheck
npm test
npm run build
```

## Deploy to Vercel & Enable GitHub Releases (APK + Windows .zip)

1. Push this repository to GitHub on the `main` branch.
2. **GitHub Actions** (`.github/workflows/release.yml`) automatically runs tests, builds `dist/`, builds `daymark-android.apk` (Capacitor + Gradle) and `daymark-windows-portable.zip`, and publishes both to **GitHub Releases** (`v1.0.0` / `latest`).
3. Import the GitHub repository in **Vercel**:
   - Framework Preset: `Vite` (Build Command: `npm run build`, Output Directory: `dist`).
   - Add Environment Variable: `VITE_GITHUB_REPO=your-github-username/your-repo-name` so the Download buttons on the landing page point directly to your GitHub Release `.apk` and `.zip`.

## Optional: Signed Release APKs (For Seamless App Updates)

By default, GitHub Actions builds a debug-signed `.apk` so you can install it immediately with zero setup. To sign release APKs with your own permanent keystore (so future updates install cleanly without losing local data):

```bash
keytool -genkey -v -keystore daymark-release.keystore -alias daymark -keyalg RSA -keysize 2048 -validity 10000
base64 -w 0 daymark-release.keystore
```

Add four GitHub Repository Secrets (`Settings → Secrets and variables → Actions`):
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEY_ALIAS` (`daymark`)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`

## Optional: Enable Supabase Multi-Device Cloud Sync

Skip this step if you only want local offline storage + JSON/CSV backups.

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables (and in GitHub Repository Variables/Secrets if you also want cloud sync inside the APK and Windows ZIP builds).
