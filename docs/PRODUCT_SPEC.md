# Product specification

Requirements are numbered so they can be referenced from code, tests and commits.
Status: **Done** = implemented; **Verified** = also checked on a device or by an automated test
(see [TESTING](TESTING.md)); **Validate** = implemented but needs real-world validation by the owner.

## 1. Identity

| | |
|---|---|
| Name | KriyaFlow |
| Tagline | Your practice. Your rhythm. Your awareness. |
| Platform | Android only (iOS later, see [IOS](IOS.md)) |
| Stack | Expo SDK 58 (development builds), React Native 0.88, React 19, TypeScript (strict), Expo Router |
| Android package | `com.kishan.practice` |
| `app.json` slug / URL scheme | `practice` / `practice` (historical names; the display name is KriyaFlow) |
| Distribution | Sideloaded signed APK. No Play Store, no accounts, no backend |
| Built-in Kriya | Shambhavi Mahamudra (4 steps, see [KRIYA_CONFIG](KRIYA_CONFIG.md)) |

## 2. Purpose

An eyes-closed guided-practice companion. The user starts a routine (a **Kriya**), puts the phone down,
closes their eyes and follows audio cues: a soft chime starts each activity, a temple bell ends it. The
app keeps time, counts Om chants by listening, and never needs to be looked at. Everything runs on the
phone, offline.

## 3. Users and context

- A single personal user (the owner), practising daily, often for 15 to 30 minutes, **eyes closed**,
  phone placed nearby, screen possibly off or dimmed.
- No second user, no sharing, no social features.

## 4. Principles (decisions that settle design arguments)

1. **Eyes-closed first.** Nothing important may depend on looking at the screen. Sound is the interface during a session.
2. **Never guess progress.** A repetition step ends only on counted repetitions or the user's action, never on a timeout.
3. **Time is computed, not counted.** Elapsed time derives from a clock, so late or suspended timers never skew durations. (see [ARCHITECTURE](ARCHITECTURE.md#timing))
4. **Audio is best-effort.** A failed cue never affects timing or state.
5. **Practices are data, not code.** Any routine is creatable and editable in the app with no rebuild.
6. **Private by construction.** No network code, no analytics, microphone audio never stored. See [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md).
7. **User data is never silently destroyed.** Deleting a Kriya never deletes history; corrupt data is preserved for recovery; destructive actions confirm.
8. **The engine is platform-free.** `src/engine`, `src/domain`, `src/detection` import no UI or native code and are unit-tested with a fake clock.

## 5. Non-goals

No network features (sync, accounts, sharing links, telemetry, ads, update checks); no spoken/guided
voice content; no dark theme (`userInterfaceStyle: light`); no localisation (English UI, dates use the
device locale); no landscape (portrait locked); no tablets-specific layout; no multi-user profiles; no
Play Store listing (today); no iOS (today).

## 6. Glossary

| Term | Meaning |
|---|---|
| **Kriya** | UI word for a routine. Code and JSON call it a **Practice** (`Practice` type). Same thing. |
| **Step / Activity** | One part of a Kriya. UI says "step" and "activity" interchangeably; code says `Step`. |
| **Step type** | `timer`, `repetition`, `manual` (stored). |
| **Measure** | How the editor asks the user to describe a step: By time, By count, By chanting, Until I tap Done. Maps onto step types ([KRIYA_CONFIG](KRIYA_CONFIG.md#steps-and-how-they-are-measured)). |
| **Cue** | A short sound identified by an id (`chime`, `temple-bell`, `attention`), or silence (`null`). |
| **Transition** | The silent pause between two steps (`transitionSeconds`). Never after the last step. |
| **Repetition** | One counted chant (or tap). |
| **Checkpoint** | The saved snapshot of a running session, used for "Resume where you left off". |
| **Seed** | A built-in Kriya installed on first launch and restorable from Settings. |
| **Foreground service** | The Android service + notification that keeps a session alive in the background. |

## 7. Functional requirements

### 7.1 Library (Home)

| ID | Requirement | Status |
|---|---|---|
| FR-LIB-1 | On first launch the built-in Kriya is installed. | Verified |
| FR-LIB-2 | Home lists all Kriyas with name, description, step count and estimated length (prefixed `≈` when any step's length is not exact, i.e. repetition or manual). | Done |
| FR-LIB-3 | Each card has Start and Edit; tapping the card opens its details. | Done |
| FR-LIB-4 | "New Kriya" creates one via the editor. | Verified |
| FR-LIB-5 | Details page shows ordered steps with measure and summary, the pause between steps, and Start / Edit / Duplicate / Delete. | Done |
| FR-LIB-6 | Duplicate creates "`<name> copy`" with fresh ids for the Kriya and every step. | Verified (tests) |
| FR-LIB-7 | Delete asks for confirmation, removes only the Kriya, keeps history, and clears a resume checkpoint that pointed to it. | Done (by code reading; not covered by a test) |
| FR-LIB-8 | Settings → Restore default Kriyas re-installs the built-ins as shipped without touching the user's own Kriyas. | Done |
| FR-LIB-9 | An empty library shows guidance (create one or restore defaults). | Done |

### 7.2 Editor

| ID | Requirement | Status |
|---|---|---|
| FR-EDT-1 | Edit name, description and pause between steps (0 to 600 s). | Verified |
| FR-EDT-2 | Add, duplicate, remove (never the last), and reorder (up/down) steps. | Done |
| FR-EDT-3 | Per step: name, measure, measure-specific values, start sound, completion sound (each may be Silent). | Verified |
| FR-EDT-4 | Choosing a sound plays it as a preview. | Done |
| FR-EDT-5 | Save validates against the schema ([limits](#9-limits-enforced-by-srcdomainschemats)); invalid input shows the messages and does not save. | Done |
| FR-EDT-6 | Edited values apply to the next session immediately, with no rebuild. | Verified |
| FR-EDT-7 | Numeric fields keep what the user typed while editing and clamp to the allowed range when the field is left. | Verified (regression fixed on device) |
| FR-EDT-8 | Changing a step's measure keeps its name and sounds and resets type-specific values to defaults. | Done |

### 7.3 Session

| ID | Requirement | Status |
|---|---|---|
| FR-SES-1 | Start plays the first step's start cue immediately. | Verified |
| FR-SES-2 | While a timer step runs, no sound plays (no ticking). | Verified |
| FR-SES-3 | A timer step completes at exactly its duration and plays its completion cue. | Verified (8.0 s on device; exact in tests) |
| FR-SES-4 | Between steps there is a silent pause of `transitionSeconds` (none if 0, none after the last step); the screen shows a "Get ready" countdown and the next step's name. | Verified (3.02 s measured) |
| FR-SES-5 | A repetition step completes only when the count reaches the target; never by time. | Verified (tests) |
| FR-SES-6 | A manual step completes only when the user taps Done. | Done |
| FR-SES-7 | After the last step's completion cue the session ends as "Kriya complete"; nothing plays afterwards. | Verified |
| FR-SES-8 | Pause freezes elapsed time; Resume continues. Pausing also stops the microphone. | Verified |
| FR-SES-9 | Stop (button or Android back) asks for confirmation; stopping records the session as Stopped. | Done |
| FR-SES-10 | The session keeps running, with correct timing and cues, with the screen off or the app in the background. | Verified |
| FR-SES-11 | The screen stays on during a session and dims after a configurable idle time; a touch restores brightness. | Verified |
| FR-SES-12 | A foreground notification ("`<Kriya>`", "`<step>` · step N of M") is shown while a session runs. | Verified |
| FR-SES-13 | The session is checkpointed continuously; after a kill or crash Home offers Resume (restored **paused**, same step, same elapsed time and count), Start over, or Discard. | Verified |
| FR-SES-14 | A checkpoint older than 12 hours is ignored. | Verified (tests) |
| FR-SES-15 | Optional vibration on step start (150 ms) and completion (400 ms). | Done |
| FR-SES-16 | If the microphone is denied or fails, the session continues and the user counts with + / −. | Verified |
| FR-SES-17 | Leaving the session screen by any in-app route ends the session as Stopped (an app kill keeps the checkpoint instead). | Done (by code reading) |

### 7.4 Chant (Om) counting

| ID | Requirement | Status |
|---|---|---|
| FR-OM-1 | Automatic repetition steps count one repetition per sustained, voiced, steady-pitch sound of at least 5 s followed by a pause. | Verified on synthetic signals; **Validate** with a real voice |
| FR-OM-2 | Silence, noise, breathing, speech, coughs, clicks, short hums, glides, mains hum and the app's own cues are not counted. | Verified (tests) |
| FR-OM-3 | The microphone is on only while an automatic repetition step is actively running. | Verified |
| FR-OM-4 | Sensitivity Low / Normal / High (margin 14 / 10 / 6 dB above room noise). | Done |
| FR-OM-5 | The count is always visible; − / + correct it instantly. | Verified |
| FR-OM-6 | If nothing is counted for `silenceTimeoutSeconds` (0 = off), the reminder cue plays and the wait continues, repeating each full timeout. | Verified (20 s intervals on device) |
| FR-OM-7 | Settings → Test Om detection shows live level, noise floor, pitch, steadiness, and why a sound was ignored. | Done |
| FR-OM-8 | A one-time explanation precedes the Android microphone prompt. | Verified |

Details and limits: [OM_DETECTION](OM_DETECTION.md).

### 7.5 History

| ID | Requirement | Status |
|---|---|---|
| FR-HIS-1 | Every ended session (completed or stopped) is logged with Kriya name, start time, duration, status and steps completed of total. | Verified |
| FR-HIS-2 | History shows current streak (consecutive local days with a completed session, ending today or yesterday), completed count, total sessions, and a 7-day minutes chart (stopped sessions count toward minutes). | Verified (tests) |
| FR-HIS-3 | The user can delete one entry or all history, each with confirmation. Nothing else ever deletes history. | Done |
| FR-HIS-4 | History is capped at the 500 newest entries. | Done (by code reading; not covered by a test) |

### 7.6 Settings and data

| ID | Requirement | Status |
|---|---|---|
| FR-SET-1 | Cue volume 0 to 100 % (relative to media volume), default 80 %, persisted. | Done |
| FR-SET-2 | Preview each built-in cue. | Done |
| FR-SET-3 | Vibrate on cues (off by default); dim screen after Never / 10 s / 20 s (default) / 1 min. | Verified |
| FR-SET-4 | Om sensitivity (default Normal). | Done |
| FR-SET-5 | Shortcut to allow unrestricted battery use; shows "good" when already allowed. | Done |
| FR-SET-6 | Export all Kriyas to a JSON file through the Android share sheet; Import from a file. Import adds (never replaces), gives colliding ids fresh ones, skips invalid entries, and refuses non-Kriya or newer-version files. | Done; round-trip, id collisions, invalid entries and non-export files are covered by tests, the newer-version refusal is by code reading |
| FR-SET-7 | Restore default Kriyas (FR-LIB-8). | Done |

### 7.7 Data safety

| ID | Requirement | Status |
|---|---|---|
| FR-DAT-1 | Stored Kriyas are validated on load; invalid ones are dropped; an unreadable store is preserved under `practices.corrupt` and the defaults reinstalled. | Verified (tests) |
| FR-DAT-2 | Schema changes upgrade stored data through ordered migrations, leaving user-edited values untouched. | Verified (tests) |
| FR-DAT-3 | Settings and history are stored on the device only. | Done |

### 7.8 Branding

| ID | Requirement | Status |
|---|---|---|
| FR-BRD-1 | Ivory / muted gold / deep purple palette, Cormorant Garamond headings, Inter body, vector lotus mark. | Done |
| FR-BRD-2 | Branded animated splash (about 1.3 s hold) after the native splash, using the same lotus in the same place. | Done |
| FR-BRD-3 | Adaptive and monochrome Android icons generated from the shared lotus geometry. | Done |

## 8. Non-functional requirements

| ID | Requirement | Evidence |
|---|---|---|
| NFR-1 Offline | Works with no network. The release build declares no `INTERNET` permission. | Verified on release build |
| NFR-2 Privacy | Microphone audio is analysed in memory and discarded; nothing is recorded, stored or sent. | [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md) |
| NFR-3 Timing | Cue lands at the configured boundary within one engine tick (250 ms) regardless of screen state. Late ticks are credited to the next phase and never stretch later steps. | Verified (tests, device) |
| NFR-4 Reliability | The session survives screen-off and backgrounding (foreground service, wake lock, native heartbeat). Some OEMs may still kill it ([ANDROID_BUILD](ANDROID_BUILD.md#android-limitations)). | Verified on moto g34 / Android 15 |
| NFR-5 Resilience | No crash from missing native module, failed audio, denied permissions or corrupt stored data. | Verified (tests, device) |
| NFR-6 Testability | Engine, detector, storage and cue manager run under Jest in milliseconds with injected clock/ports. | 80 tests passing |
| NFR-7 Footprint | Long sessions do not leak: native players are released about 7 s after a session ends; the wake lock has a 3-hour safety timeout. | By code reading |
| NFR-8 Accessibility | Large touch targets on session controls; sound-first operation. No formal screen-reader audit has been done. | Not audited |

## 9. Limits (enforced by `src/domain/schema.ts`)

| Field | Range |
|---|---|
| Kriya name / step name | non-empty after trimming |
| Steps per Kriya | at least 1 (no upper bound) |
| `transitionSeconds` | integer 0 to 600 |
| Timer `durationSeconds` | integer 1 to 21 600 (6 h) |
| `targetRepetitions` | integer 1 to 1000 |
| `silenceTimeoutSeconds` | integer 0 to 3600 |
| `expectedSecondsPerRepetition` | 1 to 120 (estimate only) |
| History entries kept | 500 |
| Resume checkpoint lifetime | 12 h |
| Wake lock safety timeout | 3 h (a single session longer than this may lose its wake lock) |

## 10. Dependencies on the platform

Android 13+ asks for the notification permission at session start; Android 14+ requires foreground-service
types, which the app declares (`mediaPlayback`, plus `microphone` when counting). The oldest Android
version supported is whatever Expo SDK 58 defaults to; the app has only been exercised on Android 15.
