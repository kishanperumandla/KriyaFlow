# Native module: `practice-session` (Android, Kotlin)

The only platform-specific code in the app. It exists because three needs cannot be met from JavaScript:

1. **Keep the process alive** with the screen off (foreground service + notification + wake lock).
2. **Tick the engine with the screen off**: React Native's JS timers are driven by display frames and
   stop when the display is off. A native thread sends a heartbeat instead.
3. **Stream microphone PCM** for chant detection.

```
modules/practice-session/
  index.ts                       TypeScript surface (types + optional-module loader)
  expo-module.config.json        registers the Kotlin module for Android
  android/build.gradle
  android/src/main/AndroidManifest.xml
  android/src/main/java/expo/modules/practicesession/
      PracticeSessionModule.kt   functions, events, microphone, ticker
      SessionService.kt          foreground service, notification, wake lock
  android/src/main/res/drawable/ic_stat_practice.xml    notification icon
```

JavaScript never imports the module directly: `src/platform/androidSession.ts` (service, permissions,
ticker, battery) and `src/detection/micListener.ts` (microphone) wrap it. The module is loaded with
`requireOptionalNativeModule`, so it is `null` in Jest and in a dev build made before the module existed;
every wrapper is then a safe no-op.

## Module API (`index.ts`)

| Function | Kind | What it does |
|---|---|---|
| `startForeground(title, text, withMicrophone)` | async | Starts (or updates) the foreground service and its notification. Called at session start and on every step start to refresh the text. |
| `stopForeground()` | async | Stops the microphone and the service (removes the notification). |
| `startTicker(intervalMs)` | async | Starts a heartbeat thread (`HandlerThread "practice-tick"`); restarts if running. |
| `stopTicker()` | async | Stops it. |
| `startMicrophone(sampleRate)` | async | Starts `AudioRecord`: mono, 16-bit PCM, chunks of 100 ms. No-op if already recording. |
| `stopMicrophone()` | async | Stops recording and waits up to 500 ms for the thread. |
| `isIgnoringBatteryOptimizations()` | sync → boolean | Whether the app is exempt from battery optimisation. |
| `requestIgnoreBatteryOptimizations()` | async | Opens Android's system dialog for the exemption. |

| Event | Payload | When |
|---|---|---|
| `onTick` | `{ t }` (`SystemClock.elapsedRealtime()`) | every `intervalMs` while the ticker runs |
| `onAudio` | `{ data }` base64 of little-endian signed 16-bit PCM | every ~100 ms while recording |
| `onMicError` | `{ message }` | permission denied, recorder failed to initialise, read error, exception |

The module also stops the microphone and ticker in its `OnDestroy`.

## Microphone details

- Source: `UNPROCESSED` when the device reports support (API 24+), because built-in noise suppression can
  erase a steady hum; otherwise `MIC`.
- Buffer: `max(minBufferSize, 4 chunks)`. Thread name `practice-mic`.
- Permission failure arrives as an `onMicError` **event** ("Microphone permission denied"), not as a
  rejected promise; `MicListener` handles both paths.
- JS decodes with `src/platform/pcm.ts` (`decodePcm16`, tested in `__tests__/pcm.test.ts`) and feeds
  `OmDetector.push`. Audio is never written to disk.

## Foreground service (`SessionService`)

| Property | Value |
|---|---|
| Notification channel | `practice_session`, name "Kriya session", importance LOW, no sound, no badge |
| Notification id | 4711 |
| Notification | ongoing, silent, only-alert-once, category service; tapping opens the app |
| Foreground type (API 29+) | `mediaPlayback`, plus `microphone` when requested; if Android refuses the microphone type it falls back to `mediaPlayback` only |
| Wake lock | partial wake lock `practice:session`, safety timeout **3 hours** |
| Restart policy | `START_NOT_STICKY` (a killed service is not restarted) |
| Stop | intent action `expo.modules.practicesession.STOP` |

The manifest in the module declares the service with `foregroundServiceType="mediaPlayback|microphone"`.

## Permissions this module contributes

`FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `FOREGROUND_SERVICE_MICROPHONE`, `RECORD_AUDIO`,
`POST_NOTIFICATIONS`, `WAKE_LOCK`, `VIBRATE`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`. Full table with
reasons and prompt timing: [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md).

## Changing the module

1. Edit the Kotlin, then mirror the change in `modules/practice-session/index.ts` (types for functions and events).
2. Expose it to the app through a wrapper in `src/platform/` (or `src/detection/`); keep every call
   guarded so a missing module cannot crash JS.
3. **Rebuild the native app**; a JS reload is not enough: `npx expo run:android`, or the gradle steps in
   [ANDROID_BUILD](ANDROID_BUILD.md). Never edit the generated `android/` folder by hand; it is
   regenerated from `app.json`, `plugins/` and `modules/` (Continuous Native Generation).
4. New permission? Add it to the module's `AndroidManifest.xml`, add it to
   [PERMISSIONS_PRIVACY](PERMISSIONS_PRIVACY.md), and request it at runtime in the wrapper when it is a dangerous permission.
5. Test on a **real phone**, with the screen off and the app backgrounded (the failure modes of this module
   do not appear in an emulator or in Jest). Useful commands: [TESTING](TESTING.md) tips.

## iOS

`expo-module.config.json` lists only `android`. For iOS the microphone stream would be an `AVAudioEngine`
tap and the service functions would become no-ops: [IOS](IOS.md).
