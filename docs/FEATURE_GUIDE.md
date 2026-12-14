# Feature guide: how to change this project without searching

Use this page first when adding or changing anything. It answers three questions: **what rules must I
follow, where does the change go, and when is it done.**

## 1. Rules of the codebase

1. **Layering is one-directional.** `app/` (screens) → `src/state` (stores, runner) → `src/engine`,
   `src/domain`, `src/detection`, `src/audio`, `src/storage` → `src/platform` / `modules/` (native).
   `src/engine`, `src/domain` and `src/detection/omDetector.ts` must not import React, `react-native` or `expo-*`.
2. **Screens do not contain logic.** They render store/engine state and call actions. Rules that can be
   tested belong in `src/` with a unit test.
3. **Time comes from the injected `Clock`**, never `Date.now()` in the engine, and never from counting ticks.
4. **Timers do not run with the screen off.** Anything that must run during a session must be driven by
   the engine's `tick()` (fed by the native heartbeat), not by `setInterval`/`setTimeout`.
5. **Audio and platform calls are best-effort.** Wrap native/audio calls so a failure cannot affect the session.
6. **Data is validated at the boundary** (Zod `practiceSchema`). Stored shape changes need a migration.
7. **Destructive actions confirm; user data is never silently dropped.** History is only deleted by the user from History.
8. **No network.** Do not add any dependency or code that talks to a network ([PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md)).
9. **Install packages with `npx expo install <pkg>`**, never `npm install <pkg>` (SDK-compatible versions). The project
   uses npm (`package-lock.json`, `.npmrc` sets `legacy-peer-deps`); use `npx`, not `bunx`.
10. **Never hand-edit `android/`** (generated, git-ignored). Native changes go in `modules/`, `plugins/` or `app.json`.
11. **Expo changes between SDKs.** Before touching an Expo API, read the docs for the installed major
    version (`expo` ~58 → https://docs.expo.dev/versions/v58.0.0/); do not rely on memory.
12. **Routes live in `app/`** at the repo root; shared code lives in `src/`.
13. **Keep the Kriya/Practice naming**: UI text says "Kriya"; code, JSON and the storage format say `Practice`.

## 2. Code map: "I want to… → change these"

| I want to… | Files (in order) | Docs |
|---|---|---|
| Change how a session behaves (rules, transitions, silence) | `src/engine/session.ts`, `__tests__/session.test.ts` | [SESSION_ENGINE](SESSION_ENGINE.md) |
| Change what the runner does around a session (service, mic, storage, vibration) | `src/state/useSessionRunner.ts` | [SESSION_ENGINE](SESSION_ENGINE.md#the-runner-usesessionrunner) |
| Add a new kind of step | see [Recipe A](#recipe-a-a-new-activity-step-type) | [KRIYA_CONFIG](KRIYA_CONFIG.md) |
| Add a field to an existing step or Kriya | [Recipe B](#recipe-b-a-new-field-on-a-step-or-kriya) | [DATA_MODEL](DATA_MODEL.md) |
| Add a user setting | [Recipe C](#recipe-c-a-new-setting) | |
| Add a screen | [Recipe D](#recipe-d-a-new-screen) | [SCREENS](SCREENS.md) |
| Add a built-in sound | `assets/sounds/`, `src/audio/library.ts`, `tools/generate-sounds.js` | [AUDIO](AUDIO.md) |
| Let users add their own sounds | `src/audio/library.ts` (register exists), new storage + UI | [AUDIO](AUDIO.md#custom-user-supplied-cues) |
| Tune chant detection | `src/detection/omDetector.ts` (`defaultDetectorConfig`), `src/detection/micListener.ts` (sensitivity), `__tests__/omDetector.test.ts` | [OM_DETECTION](OM_DETECTION.md) |
| Store new data | [Recipe E](#recipe-e-a-new-stored-thing) | [DATA_MODEL](DATA_MODEL.md) |
| Change the stored schema | `src/domain/schema.ts`, `src/storage/migrations.ts`, storage tests | [DATA_MODEL](DATA_MODEL.md#migrations-srcstoragemigrationsts) |
| Add native (Android) functionality | [Recipe F](#recipe-f-native-android-functionality) | [NATIVE_MODULE](NATIVE_MODULE.md) |
| Add or change a permission | module `AndroidManifest.xml` or `app.json`, wrapper in `src/platform/` | [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md) |
| Add a history statistic | pure function in `src/storage/history.ts` + test, then `app/history.tsx` | [DATA_MODEL](DATA_MODEL.md) |
| Change look and feel | `src/ui/theme.ts`, `src/ui/components.tsx` | [DESIGN_SYSTEM](DESIGN_SYSTEM.md) |
| Change app name, icon, splash, version | `app.json`, `tools/generate-icons.js` | [BUILD_TOOLING](BUILD_TOOLING.md) |
| Change the built-in Kriya | `src/domain/seed.ts` (+ migration if existing users must change) | [KRIYA_CONFIG](KRIYA_CONFIG.md) |
| Build / sign / install | `scripts/build-release.sh`, `plugins/` | [ANDROID_BUILD](ANDROID_BUILD.md), [BUILD_TOOLING](BUILD_TOOLING.md) |
| Something is broken | | [TROUBLESHOOTING](TROUBLESHOOTING.md) |

Key files at a glance: schema `src/domain/schema.ts` · step registry `src/domain/stepTypes.ts` ·
editor helpers `src/domain/practiceOps.ts` · engine `src/engine/session.ts` · runner
`src/state/useSessionRunner.ts` · library store `src/state/practices.ts` · services `src/state/services.ts` ·
native wrapper `src/platform/androidSession.ts` · mic `src/detection/micListener.ts`.

## 3. Recipes

### Recipe A: a new activity (step) type

Example: `breathing-pattern` (inhale/hold/exhale cycles for N rounds). Today's code path (supersedes
the shorter [ADDING_STEP_TYPES](ADDING_STEP_TYPES.md)):

1. **Schema** (`src/domain/schema.ts`): add a Zod object with `type: z.literal('…')` and its fields with
   sensible `.default()`s and limits; add it to the `stepSchema` union. Existing saved data stays valid
   because new fields have defaults; only bump `SCHEMA_VERSION` + migrate if an *existing* field changes shape.
2. **Registry** (`src/domain/stepTypes.ts`): add an entry with `label`, `timeLimitMs`, `isComplete`,
   `estimate`. TypeScript will not compile until you do. The engine needs no change for this.
3. **Defaults** (`src/domain/practiceOps.ts`): add a `case` in `newStep()` so the editor can create it.
4. **User-facing choice**: if it is a new way of measuring a step, extend `Measure`, `measureLabels`,
   `measureShort`, `measureOf` and `setMeasure` in the same file. (The editor offers types through
   *measures*; there is no separate type picker.)
5. **Editor** (`app/practice/edit/[id].tsx`): `measureOptions` already derives from `Measure`; render the
   new type's fields inside the open step card next to the timer/repetition blocks.
6. **Summary text** (`src/ui/format.ts` → `stepSummary`): add a case (used on Home, details and editor).
7. **Session screen** (`app/session.tsx`): extend the `body` switch (ring value and caption) and add any
   controls under the ring.
8. **Runner** (`src/state/useSessionRunner.ts`): only if the step needs hardware (e.g. microphone) or extra
   cues during the step: update `needsMic` / `syncMic`, or call `audio.play(id)`.
9. **Tests**: engine behaviour in `__tests__/session.test.ts`; helper creators in `__tests__/helpers.ts`.
10. **Docs**: [KRIYA_CONFIG](KRIYA_CONFIG.md) (field table and measures), [PRODUCT_SPEC](PRODUCT_SPEC.md) (new FR IDs), [SCREENS](SCREENS.md).

### Recipe B: a new field on a step or Kriya

1. Add the field to the Zod schema **with a default** (old data and old export files then keep loading).
2. Set it in `newStep()` / `blankPractice()` (`practiceOps.ts`) and, if it must survive a measure change,
   in `changeStepType`.
3. Edit it in the editor; show it in `stepSummary` if relevant.
4. Use it in the engine/runner; add tests.
5. Update the limits table in [PRODUCT_SPEC](PRODUCT_SPEC.md#9-limits-enforced-by-srcdomainschemats) and [KRIYA_CONFIG](KRIYA_CONFIG.md).
6. Changing an *existing* field's type/meaning → bump `SCHEMA_VERSION`, write the migration and its test, check old export files still import.

### Recipe C: a new setting

1. Add the field (with default) to `AppSettings` in `src/state/appSettings.ts` **and** to its `partialize`.
   Do not rename the persist key; adding a field is backwards compatible.
2. Add the control in `app/settings.tsx` (reuse `Chips`, `Button`, `Row`).
3. Read it with `useAppSettings((s) => s.field)` in screens, or `useAppSettings.getState()` in non-React code (as the runner does).
4. Update [SCREENS](SCREENS.md#settings-settings) and [DATA_MODEL](DATA_MODEL.md#stored-keys).

### Recipe D: a new screen

1. Create `app/<name>.tsx` (or `app/<folder>/[param].tsx`). The file *is* the route; `_layout.tsx` already wraps everything in a headerless `Stack`.
2. Wrap in `Screen`, use `Header` for the title/back, use theme tokens.
3. Navigate with `router.push` / `<Link>` from `expo-router`; read params with `useLocalSearchParams`.
4. Load data in `useFocusEffect` if it can change elsewhere. Put logic in `src/`, not in the screen.
5. Add it to the route table in [SCREENS](SCREENS.md) and from where it is reachable.

### Recipe E: a new stored thing

1. Decide the key (`kebab-case`, versioned for Zustand: `…-v1`), the shape, and a safe default for missing/corrupt data.
2. Library-style data: a small class over the `KV` port like `HistoryStore`; register a singleton in `src/state/services.ts`.
   Preference-style data: a Zustand store with `persist` + `partialize`.
3. Tolerant parsing (never throw on bad data), caps where it can grow, tests with `memoryKV`.
4. Decide deletion semantics and add them to the table in [DATA_MODEL](DATA_MODEL.md#deletion-semantics).
5. Should it be exported? Today only Kriyas are; extending the export means a `schemaVersion` decision.

### Recipe F: native Android functionality

Follow [NATIVE_MODULE → Changing the module](NATIVE_MODULE.md#changing-the-module). In short: Kotlin
function + event → types in `modules/practice-session/index.ts` → guarded wrapper in `src/platform/` →
rebuild native app → test on a real phone with the screen off.

## 4. Writing a spec before building

Put this in the request, issue or PR description (and in [PRODUCT_SPEC](PRODUCT_SPEC.md) once agreed, with
new FR IDs):

```
Feature:            <name>
Problem / why:      <what the user cannot do today>
Behaviour:          <what happens, including empty/error/permission-denied states>
Eyes-closed impact: <does it change what happens during a session? does it need sound?>
Data:               <new fields/keys? deletion rules? migration? export?>
Engine / runner:    <changes to src/engine or the runner, new events?>
Screens:            <which screens, what controls>
Permissions/privacy:<new permission? any data leaving the phone? (must be no)>
Native:             <Kotlin needed? rebuild?>
Tests:              <engine/detector/storage tests; device checks>
Docs to update:     <list>
Out of scope:       <explicitly>
```

## 5. Definition of done

- [ ] `npm test` passes (currently 80 tests); new behaviour has tests; engine tests use the fake clock.
- [ ] `npm run typecheck` is clean.
- [ ] `npx expo lint` introduces **no new** problems. Baseline today: 5 errors and 1 warning that already
      existed (see [ROADMAP](ROADMAP.md#known-issues)); fix them when you touch those lines.
- [ ] Anything touching native code, timing, the foreground service or the microphone is tried on a real
      phone, including **screen off** and **app in background** ([TESTING](TESTING.md)).
- [ ] No new network access, and the permission table is still true ([PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md)).
- [ ] Stored-shape changes have a migration and a test; old export files still import.
- [ ] Docs updated: the relevant doc(s) in [docs/README](README.md), requirement IDs in [PRODUCT_SPEC](PRODUCT_SPEC.md), checklist rows in [TESTING](TESTING.md).
- [ ] Native change → both debug and release builds tested (they are signed differently; see [ANDROID_BUILD](ANDROID_BUILD.md)).

## 6. Pitfalls that already cost time

- JS timers stop with the screen off (hence the native heartbeat). Do not "fix" timing with `setInterval`.
- Building needs **JDK 17** (not Android Studio's newer bundled Java) and NDK 27.1.12297006 installed via `sdkmanager`
  ([TROUBLESHOOTING](TROUBLESHOOTING.md)).
- Debug and release APKs use different signing keys; switching needs an uninstall (export Kriyas first).
  **Back up `keystore/` and `keystore.properties`**: losing the key means uninstalling to update.
- Typing in numeric fields: values are clamped on blur, not per keystroke (a regression here was found on device).
- A cue started while another rings cuts it off (one cue at a time).
- Om counting is only proven on synthetic signals; changes to detection need the owner's voice to validate ([OM_DETECTION](OM_DETECTION.md)).
