# Data model and storage

All data lives on the device in AsyncStorage (`@react-native-async-storage/async-storage`), behind a tiny
port (`src/storage/kv.ts`: `getItem` / `setItem` / `removeItem`) so storage logic is tested with an
in-memory fake (`memoryKV`). Nothing is sent anywhere.

## Stored keys

| Key | Written by | Shape | Notes |
|---|---|---|---|
| `practices` | `PracticeRepo` (`src/storage/practiceRepo.ts`) | `{ schemaVersion: 2, practices: Practice[] }` | The Kriya library |
| `practices.corrupt` | `PracticeRepo.load` | raw string | Copy of an unreadable library, kept for recovery |
| `history` | `HistoryStore` (`src/storage/history.ts`) | `HistoryEntry[]`, newest first | Capped at 500 |
| `active-session` | `SessionStore` (`src/storage/sessionStore.ts`) | `SessionSnapshot` | Resume checkpoint; ignored after 12 h |
| `app-settings-v1` | Zustand persist (`src/state/appSettings.ts`) | `{ state: { vibration, omSensitivity, dimAfterSeconds }, version }` | Defaults: `false`, `'normal'`, `20` |
| `audio-settings-v1` | Zustand persist (`src/state/audioSettings.ts`) | `{ state: { volume }, version }` | Default `0.8` |

Services are singletons in `src/state/services.ts` (`practiceRepo`, `sessionStore`, `historyStore`).
Zustand stores: `usePractices` (library, import/export, restore defaults), `useAppSettings`, `useAudioSettings`.

## Types

### Practice (`src/domain/schema.ts`, Zod; `SCHEMA_VERSION = 2`)

```
Practice { id, name, description = '', transitionSeconds = 5 (0..600), steps: Step[] (≥1), schemaVersion = 2 }
Step (discriminated on `type`), every step has { id, name, startCue = 'chime', completionCue = 'temple-bell' } (cues: string | null)
  timer       + durationSeconds (1..21600)
  repetition  + targetRepetitions (1..1000), detectionMode = 'automatic' | 'manual', silenceTimeoutSeconds = 60 (0..3600), expectedSecondsPerRepetition = 14 (1..120)
  manual      (no extra fields)
```

Field meanings and examples: [KRIYA_CONFIG](KRIYA_CONFIG.md). `Step`, `Practice`, `StepType` types are
inferred from the schema; never hand-write a parallel type.

### HistoryEntry

`{ id, practiceId, practiceName, startedAt, endedAt, status: 'completed' | 'stopped', stepsCompleted, stepCount }`
(timestamps are epoch ms). The name is copied at the time, so deleting or renaming a Kriya does not alter
past entries.

Derived (pure functions in `history.ts`, tested): `currentStreak(entries, now)` (consecutive local days
with a completed session, ending today or yesterday); `weekMinutes(entries, now)` (minutes per local day
for the last 7 days, stopped sessions included).

### SessionSnapshot

`{ practiceId, stepIndex, phase, elapsedMs, repetitions, savedAt }` ([SESSION_ENGINE](SESSION_ENGINE.md)).

## Load behaviour (`PracticeRepo.load`)

1. Key absent (`null`) → install seeds and save them. An **empty array is respected**: if the user deleted
   everything, the library stays empty (Settings → Restore default Kriyas brings the built-in back).
2. Present → parse, **migrate** to the current version, **validate** each practice, drop invalid or
   duplicate-id ones, and save back if the version changed.
3. Whole-store failure (invalid JSON, migration error) → the raw text is stored at `practices.corrupt`,
   seeds are installed.

Caveat: invalid *individual* practices inside an otherwise valid store are dropped without being kept
anywhere, and the loss becomes permanent at the next save. Only whole-store failures are preserved.

## Migrations (`src/storage/migrations.ts`)

`migrate(stored)` upgrades one version at a time. Current chain: **v1 → v2** renames the built-in Kriya
(`inner-engineering` → `shambhavi-mahamudra`, step `alternate-breathing` → `sukha-pranayama`) and only
touches fields still holding the originally shipped values. `migrateLegacyAuxData`
(`src/storage/legacyRename.ts`) runs on every launch to re-point history entries and the checkpoint to the
new id; it is idempotent.

To change the stored shape: bump `SCHEMA_VERSION`, add a `case N:` that converts N → N+1, add a test next
to the existing "v1 -> v2 migration" tests, and make sure old **export files** still import (import runs
`migrate` too).

## Export / import (`src/storage/portability.ts`)

File format:

```json
{ "format": "practice-app-export", "schemaVersion": 2, "practices": [ /* Practice[] */ ] }
```

(`format` is a historical constant; do not rename it or older exports stop importing.)

Import rules: invalid JSON → "This file is not valid JSON."; wrong `format` → "This file is not a Kriya
export."; `schemaVersion` greater than the app's → "This file was made by a newer version of the app.";
older versions are migrated; invalid practices are skipped and counted; a practice whose id already
exists gets a fresh id; imports are always **added**, never replace. History and settings are not part
of an export.

## Deletion semantics

| Action | Kriya | History | Checkpoint | Settings |
|---|---|---|---|---|
| Delete a Kriya | removed | kept | cleared if it was for that Kriya | kept |
| Delete history entry / all | kept | removed | kept | kept |
| Restore default Kriyas | built-ins reset, own Kriyas kept | kept | kept | kept |
| Session ends or user stops | kept | entry added | cleared | kept |

There is no "reset everything" action; uninstalling the app (or clearing its data in Android settings)
removes all data. Debug and release builds are signed differently, so switching between them requires an
uninstall: export Kriyas first ([ANDROID_BUILD](ANDROID_BUILD.md)).

## Adding stored data

Prefer a small class over a port (`KV`) like `HistoryStore`, with a single key, tolerant parsing (return a
safe default on bad data), and tests with `memoryKV`. Persisted preferences use a versioned key
(`…-v1`) via Zustand `persist` with `partialize` so only data, not functions, is saved. Recipes:
[FEATURE_GUIDE](FEATURE_GUIDE.md).
