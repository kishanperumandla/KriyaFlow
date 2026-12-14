# Practice: personal guided practice app (Android)

An eyes-closed practice companion. Start a routine, put the phone down, close your eyes, and follow
the audio cues: a soft chime starts each activity, a temple bell ends it, and the app keeps time and
counts Om chants for you. Everything runs on the phone, offline.

- Android only (iOS is possible later; the code is platform-neutral except `modules/practice-session`).
- React Native + TypeScript, built with Expo development builds.
- Practices are data, not code: create, edit, reorder, duplicate and delete them in the app.

## Quick start

```bash
npm install
npm test                 # engine, detector, storage, audio tests
npm run typecheck
```

Run on a phone (USB debugging on): see [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).

## Documentation

| Doc | What it covers |
|---|---|
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Layers, folder structure, session lifecycle, decisions |
| [KRIYA_CONFIG](docs/KRIYA_CONFIG.md) | The Kriya JSON format, step measures, history and deleting Kriyas |
| [ADDING_STEP_TYPES](docs/ADDING_STEP_TYPES.md) | How to add a new kind of activity |
| [OM_DETECTION](docs/OM_DETECTION.md) | How Om counting works, its limits, tuning |
| [ANDROID_BUILD](docs/ANDROID_BUILD.md) | Dev build, release APK, installing without the Play Store |
| [IOS](docs/IOS.md) | What iOS would need (not built yet) |
| [TESTING](docs/TESTING.md) | Automated tests and the on-device checklist |
| [docs/README](docs/README.md) | Index of all docs and how to use them when adding a feature |
| [PRODUCT_SPEC](docs/PRODUCT_SPEC.md) | Purpose, scope, numbered requirements, limits |
| [FEATURE_GUIDE](docs/FEATURE_GUIDE.md) | Rules, "where do I change X", recipes, definition of done |
| [SCREENS](docs/SCREENS.md) | Every screen, route and state |
| [SESSION_ENGINE](docs/SESSION_ENGINE.md) | Engine API and rules; how a session is wired |
| [DATA_MODEL](docs/DATA_MODEL.md) | Stored keys, schemas, migrations, import/export |
| [AUDIO](docs/AUDIO.md) | Cues, cue manager, sounds |
| [NATIVE_MODULE](docs/NATIVE_MODULE.md) | Kotlin module: service, microphone, heartbeat |
| [PERMISSIONS_PRIVACY](docs/PERMISSIONS_PRIVACY.md) | Permissions and privacy guarantees |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Palette, fonts, components, branding assets |
| [BUILD_TOOLING](docs/BUILD_TOOLING.md) | `app.json`, config plugins, scripts, release checklist |
| [TROUBLESHOOTING](docs/TROUBLESHOOTING.md) | Symptom → cause → fix |
| [ROADMAP](docs/ROADMAP.md) | Status, known issues, candidate work |

## Branding

KriyaFlow uses an ivory / muted-gold / deep-purple palette (`src/ui/theme.ts`) and a vector lotus (`src/ui/lotusGeometry.js`). Icons and the native splash image are generated, not hand-drawn: `node tools/generate-icons.js` (needs `rsvg-convert`). The animated splash lives in `src/ui/AnimatedSplash.tsx`.
