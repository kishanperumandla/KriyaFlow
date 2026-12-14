# KriyaFlow documentation

This folder is the project's source of truth. **Before building or changing anything, find the relevant
doc below and read it first; after finishing, update it** (see [FEATURE_GUIDE](FEATURE_GUIDE.md) → Definition of done).

## Start here

| If you want to… | Read |
|---|---|
| Understand what the app is and must do | [PRODUCT_SPEC](PRODUCT_SPEC.md) |
| Add or change a feature | [FEATURE_GUIDE](FEATURE_GUIDE.md) (code map, recipes, rules, checklist) |
| Know what every screen does | [SCREENS](SCREENS.md) |
| Set up the machine and run the app | [ANDROID_BUILD](ANDROID_BUILD.md), then [TROUBLESHOOTING](TROUBLESHOOTING.md) if stuck |

## All documents

| Doc | Covers | Status |
|---|---|---|
| [PRODUCT_SPEC](PRODUCT_SPEC.md) | Purpose, scope, glossary, numbered requirements, non-functional requirements, limits | new |
| [SCREENS](SCREENS.md) | Routes, every screen's elements, actions, states and edge cases, navigation | new |
| [FEATURE_GUIDE](FEATURE_GUIDE.md) | Rules of the codebase, "I want to X → touch these files", recipes, feature template, definition of done | new |
| [ARCHITECTURE](ARCHITECTURE.md) | Layers, lifecycle diagram, timing, reliability decisions | existing |
| [SESSION_ENGINE](SESSION_ENGINE.md) | Exact engine API, state, events and rules; how `useSessionRunner` wires a session | new |
| [DATA_MODEL](DATA_MODEL.md) | Every stored key, shapes, limits, migrations, export format, corruption handling | new |
| [KRIYA_CONFIG](KRIYA_CONFIG.md) | The Kriya JSON format and in-app editing | existing |
| [ADDING_STEP_TYPES](ADDING_STEP_TYPES.md) | Short recipe for a new activity type (see drift note below) | existing |
| [AUDIO](AUDIO.md) | Cue library, cue manager, built-in sounds, audio mode, volume | new |
| [OM_DETECTION](OM_DETECTION.md) | How chant counting works and its limits | existing |
| [NATIVE_MODULE](NATIVE_MODULE.md) | The Kotlin module: API, events, foreground service, microphone, ticker | new |
| [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md) | Every permission, when it is asked, what data exists, privacy guarantees | new |
| [DESIGN_SYSTEM](DESIGN_SYSTEM.md) | Palette, fonts, spacing, shared components, branding assets, copy tone | new |
| [BUILD_TOOLING](BUILD_TOOLING.md) | `app.json`, config plugins, scripts, tools, npm scripts, release checklist | new |
| [ANDROID_BUILD](ANDROID_BUILD.md) | Dev build, release APK, installing, signing key | existing |
| [IOS](IOS.md) | What iOS would need | existing (stub) |
| [TESTING](TESTING.md) | Automated suites and the on-device checklist | existing |
| [TROUBLESHOOTING](TROUBLESHOOTING.md) | Symptom → cause → fix | new |
| [ROADMAP](ROADMAP.md) | Validation status, known limitations, candidate future work | new |

## Documentation drift found while writing these docs

The existing docs were left untouched. These are the places where they no longer match the code
(the code is right; fix the doc when you next touch it):

- **[ADDING_STEP_TYPES](ADDING_STEP_TYPES.md) step 4** says the editor has a `typeOptions` list. It does not:
  the editor chooses a step's type through the *measure* choices (`measureOptions`, `setMeasure`,
  `measureOf` in `src/domain/practiceOps.ts`). The correct, complete recipe is in
  [FEATURE_GUIDE](FEATURE_GUIDE.md#recipe-a-a-new-activity-step-type).
- **[KRIYA_CONFIG](KRIYA_CONFIG.md)** shows an example with `schemaVersion: 1` and the pre-rename step
  `alternate-breathing`. Current schema is **2** and the built-in first step is `sukha-pranayama`
  (see `src/domain/seed.ts`). The field table and rules are still correct.
- **`AGENTS.md`** says routes live in `src/app/`. This project keeps them in **`app/` at the repo root**
  (non-route code is in `src/`). Keep new routes in `app/`.

## Conventions for these docs

- Requirements have stable IDs (`FR-SES-4`). Quote the ID in commits, tests and PRs.
- "Verified" = observed on a real phone or covered by an automated test. "By code reading" = derived
  from the source but not exercised. Never write "works" for something only read.
- File references use repo-relative paths. If you move a file, search `docs/` for its old path.
