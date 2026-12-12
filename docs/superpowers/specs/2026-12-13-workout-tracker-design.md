# Workout Tracker — Phase 1 Design

Date: 2026-12-13
Status: Draft, awaiting approval

## Intent

A personal workout journal for one person, used on their iPhone at the gym. The core job:
during a session, tap the machine/exercise you're about to do, **see what you did last time**,
and log today's weight and reps with as little typing as possible between sets.

Phase 1 is deliberately simple. It will be extended later if needed, so the data model should
not paint us into a corner, but nothing beyond the core loop gets built now.

## Goals

- Start a workout session, pick exercises within it, log each one.
- For each exercise, show the previous time's weight + reps and the machine setting.
- Fast entry: today's inputs are pre-filled from last time.
- Works offline in the gym; installs to the iPhone home screen like an app.
- Data survives; the user can back it up and restore it.

## Non-goals (phase 1)

- Bodyweight, cardio, or timed exercises. Only machines and free weights (weight × reps).
- Different weights per set within one exercise.
- Charts, progress graphs, PRs, statistics.
- Rest timers, workout plans/templates, routines.
- Accounts, login, cloud sync, multiple devices, multiple users.
- Pound units / unit switching (kg only).
- Native features: HealthKit, widgets, Apple Watch.

## Anti-goals

- Logging that's slower than a notes app. If entering a set takes more than a tap or two
  when nothing changed, it has failed.
- Losing workout history.
- A preloaded exercise catalog the user has to scroll past.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Installable web app (PWA)**, home-screen install, local storage | Buildable entirely on Windows, free, instant updates. Data lives only on the phone → needs export/import backup. No native integrations. | **Chosen** |
| B. Expo / React Native | Real native app, cloud builds avoid needing a Mac, but needs the $99/yr Apple developer account and TestFlight for every update. Overkill for a few form screens. | Rejected |
| C. Native SwiftUI | Best iOS feel + iCloud, but requires a Mac; free-account installs expire every 7 days. | Rejected |

Chosen by the user: **A**. A backend for sync/backup can be added later without a rewrite.

## Stack

- **React + TypeScript + Vite**
- **Dexie** (IndexedDB wrapper) for on-device storage; `dexie-react-hooks` (`useLiveQuery`) for reactive reads.
- **vite-plugin-pwa** for the web app manifest + service worker (offline, home-screen install).
- **React Router** (hash or memory routing is fine; static hosting).
- Styling: plain CSS / CSS modules. No UI framework needed. *(builder's call)*
- **Vitest** + `fake-indexeddb` for data-layer tests.
- Hosting: any free static host. Default **GitHub Pages** via GitHub Actions *(builder's call; Cloudflare Pages equally fine)*.

## Data model

```
Exercise
  id
  name             e.g. "Leg Press", "Dumbbell Bench"
  setting          optional free text, e.g. "seat 4, back 2" / "incline 30°"
  archived         boolean (hidden from picker, history kept)
  createdAt

Session
  id
  startedAt
  finishedAt       null while in progress

Entry              one exercise within one session
  id
  sessionId
  exerciseId
  weightKg         number, decimals allowed (e.g. 22.5)
  reps             number[]  — one value per set, e.g. [12, 10, 8]
  order            position within the session
```

Rules:
- One weight per entry; reps recorded per set at that weight.
- An exercise appears at most once per session. Picking it again opens the existing entry.
- The machine **setting is stored on the Exercise** (current value only, not historical).
  Editing it from the exercise screen updates it for next time.
- "Last time" = the most recent entry for that exercise **in a different session**, by session start date.
- Sets with no reps entered are dropped on save. An entry with no sets is not saved.
- Deleting an exercise that has history archives it instead. One with no history is deleted outright.

## Screens

**1. Home**
- If a session is in progress: big **Resume workout** button. Otherwise **Start workout**.
- Below: list of past sessions (date, exercises done), newest first. Tap → Session screen.
- Small menu: **Exercises** (manage list), **Backup** (export/import).

**2. Session** (in progress or past)
- Header: date; **Finish** button if in progress.
- List of exercises logged so far in this session with a one-line summary (`80 kg · 12 · 10 · 8`).
- **+ Add exercise** → picker: search box, recently used first, then alphabetical,
  and a "New exercise" option (name + optional setting) at the top/when search has no match.
- Past sessions are editable (fix typos) and deletable (with confirm).

**3. Exercise entry**
```
┌─────────────────────────────┐
│ ← Leg Press                 │
│ Setting: seat 4, back 2  ✎  │
│ Last time (Dec 9): 80 kg    │
│   12 · 10 · 8               │
├─────────────────────────────┤
│ Weight  [ 80 ] kg           │
│ Set 1   [ 12 ] reps         │
│ Set 2   [ 10 ] reps         │
│ Set 3   [  8 ] reps         │
│ [ + Add set ]               │
└─────────────────────────────┘
```
- On first open in a session, weight and set rows are **pre-filled from last time**.
  First-ever use: weight empty, one empty set row.
- Numeric keypad inputs, large tap targets (thumb use, sweaty hands).
- Remove a set (swipe or ✕). Changes save automatically. There is no Save button.

**4. Exercises** (manage)
- List; rename, edit setting, delete/archive.

**5. Backup**
- **Export**: downloads/shares a JSON file of all data (`workouts-YYYY-MM-DD.json`), so it
  can be saved to iCloud Drive / Files via the iOS share sheet.
- **Import**: pick a JSON file → confirm → **replaces** all current data.
- Shows the date of the last export.

## Session lifecycle

- Only one session can be in progress at a time.
- The in-progress session persists. Closing the app or locking the phone mid-workout loses nothing.
- **Finish** sets `finishedAt`. A session with no entries is discarded on finish.
- No auto-finish in phase 1 *(builder's call)*. An unfinished session stays resumable until finished.

## Data safety

- On first launch call `navigator.storage.persist()` so iOS doesn't evict data.
  (Home-screen web apps are also exempt from Safari's 7-day storage cap.)
- Export/import is the backup story for phase 1.
- JSON export includes a `version` field so later phases can migrate imports.
  Dexie schema versioned from day one.

## Look and feel

- Mobile-first, single column, designed for iPhone width. Follows system light/dark mode.
- Respect iOS safe areas (notch, home indicator) in standalone mode.
- App name / icon: "Workout Tracker" with a simple generated icon *(builder's call; easy to change)*.

## Testing

- Unit tests for the data layer: "last time" lookup, one-entry-per-exercise rule,
  dropping empty sets, archive-vs-delete, export → import round trip.
- Manual check on the actual iPhone after deploy: install to home screen, airplane-mode use,
  close/reopen mid-session.

## Left to the builder

Styling approach, component structure, routing mode, icon, hosting provider choice
(GitHub Pages default), exact picker ordering details.

## Later phases (ideas, not commitments)

Progress charts per exercise, PR highlights, rest timer, per-set weights, bodyweight/cardio
exercise types, cloud sync/backup, workout templates.
