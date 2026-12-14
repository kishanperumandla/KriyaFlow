# Roadmap, status and known issues

A living page. Items under **Candidates** are *ideas surfaced by the existing docs and code, not
commitments*; the owner decides what is built. When something ships or is decided, move it to the status
table and update [PRODUCT_SPEC](PRODUCT_SPEC.md).

## Status snapshot (2026-12-14)

| Area | State |
|---|---|
| Android app, signed release APK | Done; run on a moto g34 5G (Android 15) |
| Automated tests | 80 passing across 5 suites; `tsc --noEmit` clean |
| Lint (`npx expo lint`) | 5 errors, 1 warning (pre-existing, listed below) |
| On-device checklist ([TESTING](TESTING.md)) | 20 scenarios; open items below |
| Om counting with a real voice | **Not validated** (only synthetic signals) |
| iOS | Not built ([IOS](IOS.md)) |
| Store distribution | None (sideloaded) |
| Git | One commit ("Initial commit"); most of the project is uncommitted in the working tree |

## Open validation items

| Item | Where |
|---|---|
| Full-length Shambhavi Mahamudra run (scenarios 1, 3, 9, 10) | [TESTING](TESTING.md) |
| Om counting to 21 with the owner's voice, and false positives in the owner's room (7, 8) | Settings → Test Om detection, [OM_DETECTION](OM_DETECTION.md) |
| Real phone call / alarm during a session (18) | [AUDIO](AUDIO.md#not-yet-verified) |
| Judging the sounds by ear (2, 4, 12) | [TESTING](TESTING.md) |
| Screen-reader and font-scaling review | [DESIGN_SYSTEM](DESIGN_SYSTEM.md) |

## Known issues

Found by reading the code; none reproduced on a device unless stated.

| # | Issue | Effect | Where |
|---|---|---|---|
| 1 | Lint errors: `react-hooks/refs` (twice) at `app/om-test.tsx:13`, `react-hooks/set-state-in-effect` at `app/session.tsx:54` and `src/ui/components.tsx:60`, `react/no-unescaped-entities` at `app/settings.tsx:70`; warning `react-hooks/exhaustive-deps` at `app/session.tsx:48` | Style/correctness warnings from the React lint rules; the app runs | as listed |
| 2 | Resuming a session for a Kriya that was edited to have fewer steps than the saved `stepIndex` makes `restore()` throw inside the runner's async set-up, and nothing catches it | Blank session screen until the user goes back; Resume card persists until Start over/Discard | `src/state/useSessionRunner.ts`, `src/engine/session.ts` |
| 3 | Invalid individual Kriyas inside a valid store are dropped without being preserved | Permanent loss at next save if a schema change ever makes valid data invalid | `src/storage/migrations.ts` `validatePractices` |
| 4 | A resumed session's history entry starts at the resume time | History duration excludes pre-interruption time | `useSessionRunner.ts` (`startedAt`) |
| 5 | Editor **Cancel** discards unsaved edits without asking | Easy to lose edits | `app/practice/edit/[id].tsx` |
| 6 | 3-hour wake-lock safety timeout | A single session longer than 3 h may lose its wake lock | `SessionService.kt` |
| 7 | With a 0 s pause the next start cue cuts off the completion bell | Bell is truncated | `CueManager` (one cue at a time) |
| 8 | `engine.fail()` and `cueLibrary.register/unregister` exist but nothing calls them | Dead paths (kept for planned use) | `session.ts`, `library.ts` |
| 9 | `react-native-reanimated` (and `react-native-worklets`) are dependencies that no app code imports | Unneeded weight, unless a library needs them | `package.json` |
| 10 | `expo-splash-screen` is listed twice in `app.json` plugins | Harmless | `app.json` |
| 11 | Slug/scheme/package are still `practice` / `com.kishan.practice` while the app is KriyaFlow | Naming inconsistency; changing the package makes a different app | `app.json` |
| 12 | Stored `format` string `practice-app-export` is legacy-named | None; must not be changed or old exports stop importing | `portability.ts` |
| 13 | History chart has a fixed width of 300 | May not fill very wide or narrow screens | `app/history.tsx` |

## Candidates (not committed)

Each would start with a spec using the template in [FEATURE_GUIDE](FEATURE_GUIDE.md#4-writing-a-spec-before-building).

- **iOS support**: AVAudioEngine microphone tap, service functions as no-ops ([IOS](IOS.md)).
- **Custom sounds** chosen by the user: the library and cue manager already accept `{ uri }` sources; needs file storage, persistence and a picker ([AUDIO](AUDIO.md#custom-user-supplied-cues)).
- **Further Om-detector validation and tuning** from real recordings of the owner's chanting.
- **New step types** such as guided breathing patterns ([ADDING_STEP_TYPES](ADDING_STEP_TYPES.md)).
- **Backup/restore of settings and history** (today only Kriyas are exported).
- **Dark theme** and accessibility pass (screen-reader labels, font scaling).
- **Resilience fixes** for known issues 2, 3 and 5 above.
- **Play Store distribution** (needs privacy policy and foreground-service declarations: [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md)).
- **Make `android.versionCode` explicit** and increment per release ([BUILD_TOOLING](BUILD_TOOLING.md#versioning)).
- **Commit the working tree** in meaningful commits (currently one initial commit with most files untracked or modified).
