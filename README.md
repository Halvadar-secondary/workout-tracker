# Workout Tracker

A personal workout journal for iPhone. Start a workout, pick a machine, see what you did
last time, and log today's weight and reps. Runs as a web app installed to the home screen,
works offline, and keeps all data on the phone.

## Develop

```sh
npm install
npm run dev     # local dev server
npm test        # unit + UI tests
npm run build   # production build into dist/
```

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to
GitHub Pages. One-time setup: in the repo's **Settings → Pages**, set **Source** to
**GitHub Actions**.

## Install on iPhone

1. Open the Pages URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Launch it from the home-screen icon (data is stored per-app, so always use the icon).

## Back up your data

Data lives only on the phone. Use **Backup → Export backup** and save the file to Files or
iCloud Drive. **Import** restores a backup and replaces everything currently in the app.

Design: `docs/superpowers/specs/2026-12-13-workout-tracker-design.md`
