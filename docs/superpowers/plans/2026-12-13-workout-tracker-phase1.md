# Workout Tracker Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable, offline iPhone web app for logging gym sessions: pick a machine, see last time's weight/reps, log today's.

**Architecture:** Single-page React app, all data on-device in IndexedDB via Dexie. A thin data layer (`src/db/*`) holds every rule from the spec and is unit-tested against `fake-indexeddb`. Screens read via `useLiveQuery` and write only through data-layer functions. A PWA plugin provides the manifest and the offline service worker. GitHub Pages serves the static build.

**Tech Stack:** Node 22, Vite, React 18, TypeScript, Dexie 4 + dexie-react-hooks, react-router-dom 6 (HashRouter), vite-plugin-pwa, Vitest + fake-indexeddb + @testing-library/react + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-13-workout-tracker-design.md`

## Global Constraints

- Units: kg only. Weights may be decimals (e.g. 22.5).
- Only weight × reps exercises. One weight per entry, `reps: number[]` one per set.
- One exercise at most once per session; one in-progress session at a time.
- No backend, no accounts, no network calls besides loading the app.
- Export file name `workouts-YYYY-MM-DD.json`, contains `version` field (start at `1`).
- Mobile-first single column; follows system light/dark (`prefers-color-scheme`); respects safe-area insets.
- App name "Workout Tracker".
- Changes save automatically: no Save buttons on the entry screen.

## Decisions made in this plan (not in spec)

- **When an entry is created:** picking an exercise in the picker immediately creates the entry, pre-filled from last time. So if you "just tap through" an unchanged exercise, it still gets logged. If you picked one by mistake, remove it from the Session screen.
- **"Last time" for a past session** = most recent entry for that exercise in a session that *started before* the session being viewed. For the in-progress session, this is the same as "the most recent other session".
- **Blank weight** is stored as `null` and shown as `– kg`.
- **Adding an exercise whose name matches an archived one** (case-insensitive) unarchives it instead of creating a duplicate.

## Review Focus

1. **iOS decimal comma**: a European-locale keypad types `22,5`. It must be stored as `22.5`, not rejected or turned into `22`. Covered by `parseWeight` tests (Task 3).
2. **Double-tap on Start workout** must not create two in-progress sessions. `startSession` returns the existing active session (Task 3).
3. **Importing the wrong or broken file** (not JSON, wrong shape, or a missing `version`) must throw a readable error and leave existing data untouched (Task 4).
4. **Duplicate exercise names**: adding "leg press" when "Leg Press" exists must not create a second one, so history doesn't split across two exercises (Task 2).
5. **Closing the app mid-entry:** each keystroke change is persisted, so after reload the entry screen shows the typed values, not the "last time" values again (Task 6).

## File Structure

```
index.html
package.json, tsconfig.json, vite.config.ts, vitest.setup.ts
public/icon-192.png, public/icon-512.png, public/apple-touch-icon.png
.github/workflows/deploy.yml
src/
  main.tsx               entry; calls requestPersistentStorage()
  App.tsx                HashRouter + routes
  styles.css             global styles, color tokens, light/dark, safe areas
  db/
    db.ts                Dexie instance, types Exercise/Session/Entry, schema v1
    exercises.ts         exercise CRUD + picker ordering
    sessions.ts          session lifecycle
    entries.ts           entries, last-time lookup, parsing
    backup.ts            export/import
    persist.ts           navigator.storage.persist wrapper
    *.test.ts            tests next to each module
  lib/format.ts          formatEntrySummary, formatDate
  screens/
    Home.tsx  Session.tsx  ExercisePicker.tsx  EntryScreen.tsx
    Exercises.tsx  Backup.tsx
    EntryScreen.test.tsx
```

Routes: `/` Home · `/session/:sessionId` · `/session/:sessionId/add` picker · `/session/:sessionId/entry/:entryId` · `/exercises` · `/backup`.

---

### Task 1: Scaffold, PWA config, test harness

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.setup.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `public/*.png`, `.gitignore`
- Test: `src/smoke.test.ts`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (= `vitest run`); `App` default export rendering a HashRouter with the routes above (placeholder screens for now).

- [ ] **Step 1:** Scaffold with `npm create vite@latest . -- --template react-ts`, then install `dexie dexie-react-hooks react-router-dom` and dev deps `vite-plugin-pwa vitest fake-indexeddb jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Remove the template demo content.
- [ ] **Step 2:** `vite.config.ts`: `base: './'`; `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Workout Tracker', short_name: 'Workouts', display: 'standalone', start_url: './', background_color/theme_color matching styles.css, icons: 192 + 512 } })`; `test: { environment: 'jsdom', setupFiles: './vitest.setup.ts' }`. `vitest.setup.ts` imports `fake-indexeddb/auto` and `@testing-library/jest-dom/vitest`.
- [ ] **Step 3:** `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` = `black-translucent`, `apple-touch-icon` link, title "Workout Tracker". Generate simple icons (solid color square with a dumbbell glyph or "WT"), any method.
- [ ] **Step 4:** `styles.css`: color tokens on `:root`, dark overrides under `@media (prefers-color-scheme: dark)`, `body` padding using `env(safe-area-inset-*)`, base font-size ≥ 16px (prevents iOS zoom on input focus), tap targets ≥ 44px.
- [ ] **Step 5:** Smoke test `src/smoke.test.ts`: `expect(indexedDB).toBeDefined()`. Run `npm test` → PASS. Run `npm run build` → succeeds, `dist/manifest.webmanifest` and `dist/sw.js` exist.
- [ ] **Step 6:** Commit `chore: scaffold vite react pwa app`.

---

### Task 2: Database schema + exercises

**Files:**
- Create: `src/db/db.ts`, `src/db/exercises.ts`
- Test: `src/db/exercises.test.ts`

**Interfaces:**
- Produces (`db.ts`):
  ```ts
  export interface Exercise { id?: number; name: string; setting: string; archived: boolean; createdAt: number }
  export interface Session  { id?: number; startedAt: number; finishedAt: number | null }
  export interface Entry    { id?: number; sessionId: number; exerciseId: number; weightKg: number | null; reps: number[]; order: number }
  export const db: Dexie & { exercises: Table<Exercise, number>; sessions: Table<Session, number>; entries: Table<Entry, number> }
  // schema v1: exercises '++id, name, archived'; sessions '++id, startedAt, finishedAt'; entries '++id, sessionId, exerciseId, [sessionId+exerciseId]'
  export async function resetDb(): Promise<void>   // clears all tables; used by tests and import
  ```
- Produces (`exercises.ts`):
  ```ts
  createExercise(name: string, setting?: string): Promise<number>
  updateExercise(id: number, changes: { name?: string; setting?: string }): Promise<void>
  removeExercise(id: number): Promise<'deleted' | 'archived'>
  listExercisesForPicker(query?: string): Promise<Exercise[]>
  listAllExercises(): Promise<Exercise[]>   // non-archived, alphabetical
  ```

- [ ] **Step 1: Write failing tests** (`beforeEach(resetDb)`):
  - `createExercise trims name and stores setting default ''`
  - `createExercise with an existing name, case-insensitive, returns the existing id` (`'Leg Press'` then `' leg press '` → same id, table count 1)
  - `createExercise matching an archived exercise unarchives it and returns its id`
  - `createExercise rejects an empty name` (throws)
  - `removeExercise with no entries deletes it` → returns `'deleted'`, row gone
  - `removeExercise with entries archives it` → returns `'archived'`, `archived === true`, entries untouched
  - `listExercisesForPicker orders recently used first, then alphabetical, excludes archived` (most recent use = latest `startedAt` of a session containing an entry for it)
  - `listExercisesForPicker filters by case-insensitive substring`
- [ ] **Step 2:** Run `npx vitest run src/db/exercises.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `db.ts` and `exercises.ts` to the signatures above.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: exercise storage with archive and picker ordering`.

---

### Task 3: Sessions, entries, last-time lookup

**Files:**
- Create: `src/db/sessions.ts`, `src/db/entries.ts`, `src/lib/format.ts`
- Test: `src/db/sessions.test.ts`, `src/db/entries.test.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Consumes: `db`, types, `resetDb` from Task 2.
- Produces (`sessions.ts`):
  ```ts
  getActiveSession(): Promise<Session | undefined>          // finishedAt === null
  startSession(): Promise<number>                           // returns existing active id if any
  finishSession(id: number): Promise<'finished' | 'discarded'>  // discarded = had no entries, deleted
  deleteSession(id: number): Promise<void>                  // also deletes its entries
  listPastSessions(): Promise<Array<Session & { exerciseNames: string[] }>>  // finished, newest first
  ```
- Produces (`entries.ts`):
  ```ts
  parseWeight(input: string): number | null     // '22,5'→22.5, '80'→80, ''→null, 'abc'→null, negative→null
  normalizeReps(input: Array<number | null>): number[]   // drops null, 0, negatives, NaN; rounds to integer
  getLastEntry(exerciseId: number, beforeSessionId: number): Promise<{ entry: Entry; session: Session } | undefined>
  addExerciseToSession(sessionId: number, exerciseId: number): Promise<number>  // entry id
  saveEntry(entryId: number, weightKg: number | null, reps: Array<number | null>): Promise<void>
  removeEntry(entryId: number): Promise<void>
  listSessionEntries(sessionId: number): Promise<Array<Entry & { exerciseName: string }>>  // by order
  ```
- Produces (`format.ts`):
  ```ts
  formatEntrySummary(weightKg: number | null, reps: number[]): string  // '80 kg · 12 · 10 · 8'; null weight → '– kg · …'; no reps → '80 kg'
  formatDate(ts: number): string   // e.g. 'Dec 9' (same year), 'Dec 9, 2025' otherwise
  ```

- [ ] **Step 1: Write failing tests**
  - sessions: `startSession twice returns the same id and only one active session exists`; `finishSession with no entries deletes the session and returns 'discarded'`; `finishSession with entries sets finishedAt`; `deleteSession removes its entries`; `listPastSessions excludes the active session, newest first, includes exercise names in entry order`.
  - entries:
    - `parseWeight`: `'22,5'→22.5`, `'22.5'→22.5`, `'80'→80`, `''→null`, `'abc'→null`, `'-5'→null`.
    - `normalizeReps([12, null, 0, 8])` → `[12, 8]`.
    - `addExerciseToSession pre-fills weight and reps from the last entry` (previous session: 80 kg `[12,10,8]` → new entry has `weightKg 80`, `reps [12,10,8]`).
    - `addExerciseToSession for a never-used exercise creates weightKg null, reps []`.
    - `addExerciseToSession twice for the same exercise returns the same entry id`.
    - `addExerciseToSession sets order to max order + 1`.
    - `getLastEntry ignores the given session and later sessions` (sessions S1 < S2 < S3 each with the exercise; `getLastEntry(ex, S2)` → S1's entry).
    - `saveEntry stores normalized reps and parsed weight` (`saveEntry(id, 22.5, [10, null])` → `reps [10]`).
  - format: `formatEntrySummary(80,[12,10,8])==='80 kg · 12 · 10 · 8'`, `(22.5,[10])==='22.5 kg · 10'`, `(null,[10])==='– kg · 10'`, `(80,[])==='80 kg'`.
- [ ] **Step 2:** Run `npx vitest run src/db src/lib` → new tests FAIL.
- [ ] **Step 3:** Implement the three modules. `getLastEntry`: collect entries with that `exerciseId`, join sessions, keep those with `startedAt < target.startedAt`, pick max `startedAt`. Empty-set rule: an entry whose reps are all empty stays in the DB while the session is open, but `finishSession` deletes entries with `reps.length === 0` before deciding whether to discard. Add test `finishSession drops entries with no reps` to the sessions tests.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: sessions, entries and last-time lookup`.

---

### Task 4: Backup export / import

**Files:**
- Create: `src/db/backup.ts`
- Test: `src/db/backup.test.ts`

**Interfaces:**
- Consumes: `db`, `resetDb`.
- Produces:
  ```ts
  export interface BackupFile { version: 1; exportedAt: number; exercises: Exercise[]; sessions: Session[]; entries: Entry[] }
  exportData(): Promise<BackupFile>
  backupFileName(now?: Date): string                 // 'workouts-2026-12-13.json'
  importData(json: string): Promise<void>            // validates, then replaces everything in one transaction
  getLastExportAt(): number | null; setLastExportAt(ts: number): void   // localStorage key 'lastExportAt', try/catch
  ```

- [ ] **Step 1: Write failing tests:**
  - `export then import round-trips all rows with ids preserved` (populate, export, `resetDb`, import, deep-equal the tables)
  - `importData replaces existing data rather than merging`
  - `importData rejects non-JSON with an Error whose message mentions "not a valid backup"` and data is unchanged
  - `importData rejects JSON missing version or arrays` with the same message, data unchanged
  - `backupFileName(new Date(2026, 11, 13)) === 'workouts-2026-12-13.json'`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Validate shape fully *before* opening the transaction; `db.transaction('rw', db.exercises, db.sessions, db.entries, ...)` does clear + `bulkAdd`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: json backup export and import`.

---

### Task 5: Home, Session and picker screens

**Files:**
- Create: `src/screens/Home.tsx`, `src/screens/Session.tsx`, `src/screens/ExercisePicker.tsx`
- Modify: `src/App.tsx` (wire routes)

**Interfaces:**
- Consumes: `getActiveSession`, `startSession`, `finishSession`, `deleteSession`, `listPastSessions`, `listSessionEntries`, `removeEntry`, `listExercisesForPicker`, `createExercise`, `addExerciseToSession`, `formatEntrySummary`, `formatDate`.

- [ ] **Step 1: Home:** **Resume workout** (if active) or **Start workout** → `startSession()` then navigate to `/session/:id`. Past sessions list: date plus comma-joined exercise names → `/session/:id`. Links in the header for Exercises and Backup.
- [ ] **Step 2: Session:** date header; if in progress, a **Finish** button → `finishSession` → navigate `/`. Entry list rows show the exercise name and `formatEntrySummary` → entry screen. Each row has remove (✕ with `confirm()`). **+ Add exercise** → picker. For a past session, a **Delete session** button with `confirm()`.
- [ ] **Step 3: Picker:** autofocused search input; list from `listExercisesForPicker(query)`. A **New exercise "<query>"** row appears at the top when the query is non-empty and has no exact case-insensitive match. It uses an optional setting field, then `createExercise`. Tapping any exercise runs `addExerciseToSession` and then `navigate(..., { replace: true })` to the entry screen, so Back returns to the Session screen.
- [ ] **Step 4:** Verify with `npm run dev` in a narrow (390px) browser window: start → add a new exercise → Back → finish. Reload mid-session → Home shows Resume.
- [ ] **Step 5:** Commit `feat: home, session and exercise picker screens`.

---

### Task 6: Entry screen

**Files:**
- Create: `src/screens/EntryScreen.tsx`
- Test: `src/screens/EntryScreen.test.tsx`

**Interfaces:**
- Consumes: `getLastEntry`, `saveEntry`, `parseWeight`, `updateExercise`, `formatEntrySummary`, `formatDate`, `db`.

- [ ] **Step 1: Write failing tests** (render in `MemoryRouter` at `/session/:sid/entry/:eid` with seeded DB):
  - `shows exercise name, setting and last time summary with date` (`'Last time (Dec 9)'`, `'80 kg · 12 · 10 · 8'`)
  - `shows no last-time block for a first-ever exercise`
  - `prefilled inputs show the entry's stored weight and reps`
  - `typing a weight with a comma saves 22.5` (`user.clear` + `user.type(weight, '22,5')` → `waitFor` db entry `weightKg === 22.5`)
  - `Add set appends an empty row; typing reps persists` (after re-render from DB the typed values show, which covers Review Focus #5)
  - `editing the setting updates the exercise`
- [ ] **Step 2:** Run `npx vitest run src/screens` → FAIL.
- [ ] **Step 3:** Implement. Local draft state is initialized once from the stored entry. Every change calls `saveEntry` right away; no debounce needed. Weight input: `type="text" inputMode="decimal"`. Reps inputs: `inputMode="numeric" pattern="[0-9]*"`. Each set row has a ✕ to remove it. Setting is shown with a ✎ button that turns into an inline text field and saves on blur. "Last time" uses `getLastEntry(exerciseId, sessionId)`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: entry screen with last-time and autosave`.

---

### Task 7: Exercises management, backup screen, persistent storage

**Files:**
- Create: `src/screens/Exercises.tsx`, `src/screens/Backup.tsx`, `src/db/persist.ts`
- Modify: `src/main.tsx`, `src/App.tsx`
- Test: `src/db/persist.test.ts`

**Interfaces:**
- Consumes: `listAllExercises`, `updateExercise`, `removeExercise`, `exportData`, `backupFileName`, `importData`, `getLastExportAt`, `setLastExportAt`.
- Produces: `requestPersistentStorage(): Promise<boolean>`, which returns `false` without throwing when `navigator.storage?.persist` is missing.

- [ ] **Step 1:** Write failing test `requestPersistentStorage returns false when navigator.storage is undefined`, plus one with a stubbed `persist` returning true. Run → FAIL. Implement. Run → PASS. Call it from `main.tsx` without awaiting.
- [ ] **Step 2: Exercises screen:** list with inline rename and setting edit (save on blur). Delete with `confirm()`. If the result is `'archived'`, show a short note: "Has history, so it was hidden instead".
- [ ] **Step 3: Backup screen:** **Export** builds a `File` from `JSON.stringify(exportData())`. If `navigator.canShare({ files: [file] })`, call `navigator.share({ files: [file] })`, which on iOS lets you save to Files/iCloud Drive. Otherwise use an `<a download>` blob link. Then `setLastExportAt(Date.now())` and show "Last backup: <date>". **Import**: an `<input type="file" accept="application/json,.json">`, read the text, `confirm('Replace all current data with this backup?')`, run `importData`, and show any error message.
- [ ] **Step 4:** Run `npm test` (all) → PASS. Run `npm run build` → OK.
- [ ] **Step 5:** Commit `feat: exercise management, backup, persistent storage`.

---

### Task 8: Deploy and on-device check

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md` (short: what it is, `npm run dev`, how to install on iPhone, how to back up)

- [ ] **Step 1:** Workflow: on push to `main`, run `npm ci` → `npm test` → `npm run build` → `actions/upload-pages-artifact` (`dist`) → `actions/deploy-pages`.
- [ ] **Step 2:** Commit `ci: deploy to github pages`.
- [ ] **Step 3 (needs the user):** create the GitHub repo, push, and enable Pages (source: GitHub Actions). Confirm the workflow passes and the site loads.
- [ ] **Step 4 (user, on iPhone):** open the URL in Safari → Share → Add to Home Screen. Launch from the icon and check that it runs full-screen with no Safari bars. Log a session. Turn on airplane mode, force-quit, and relaunch: it should open and the data should still be there. Export a backup to Files.

---

## Self-review notes

- Spec coverage: lifecycle (T3), last time + prefill (T3/T6), setting on the exercise (T2/T6), archive (T2/T7), picker ordering and search (T2/T5), editable and deletable past sessions (T5/T6), export/import + version (T4/T7), persist (T7), offline/install (T1/T8), light/dark + safe areas (T1), testing list (T2–T4, T6), hosting (T8).
- All five Review Focus items have tests: #1 T3/T6, #2 T3, #3 T4, #4 T2, #5 T6.
