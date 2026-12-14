# Troubleshooting

Symptom → likely cause → fix. Setup details: [ANDROID_BUILD](ANDROID_BUILD.md). Tools for investigating on
a phone: [TESTING](TESTING.md) tips (`adb logcat`, `dumpsys`).

## Build and install

| Symptom | Cause | Fix |
|---|---|---|
| Gradle fails with Java/Kotlin version errors | Android Studio's bundled JDK is too new | Use **JDK 17**: `export JAVA_HOME=/opt/homebrew/opt/openjdk@17` |
| Build hangs or fails downloading the NDK | Gradle's automatic NDK download stalls | Install it by hand: `sdkmanager "ndk;27.1.12297006"` |
| `adb devices` lists nothing / "unauthorized" | Charge-only cable, USB debugging off, prompt not accepted | Data-capable cable; enable USB debugging; accept the prompt on the phone |
| Install fails with signature / "package conflicts" | Debug and release builds use different keys | Export Kriyas (Settings), uninstall the old app, install, import |
| Release build installs but is signed with the debug key | `keystore.properties` missing, so `withReleaseSigning` fell back | Restore `keystore/` and `keystore.properties` from backup, rebuild |
| Lost the release keystore | Not backed up | You cannot update an installed release app: uninstall (data lost), install the new build signed with a new key. **Prevention: back up the keystore.** |
| `android/` is missing or odd after changing `app.json` or plugins | It is generated | `npx expo prebuild --platform android --no-install` (or `npm run build:release`); never hand-edit |
| A native change does not show up | JS reload does not rebuild native code | Rebuild and reinstall the dev build |
| Packages fail to install / peer-dependency errors | Mixed package managers or versions | Use `npx expo install <pkg>`; the project relies on `.npmrc` (`legacy-peer-deps`); run `npx expo-doctor`, `npx expo install --fix` |
| App opens but cannot reach Metro | Dev build needs the dev server | `adb reverse tcp:8081 tcp:8081` then `npm start` |

## Running a session

| Symptom | Cause | Fix |
|---|---|---|
| No sound | Media volume low; cue volume (Settings) low; cue set to Silent in the editor | Raise media volume (cues are relative to it), check Settings volume, check the step's sounds. Silent mode does **not** block cues. |
| Bell is cut off by the next chime | Pause between steps is 0 s and only one cue plays at a time | Set a pause of a few seconds ([AUDIO](AUDIO.md)) |
| Timing stops with the screen off | Native module missing (old dev build), or the OS killed the service | Rebuild the dev build; Settings → Allow unrestricted battery use; some OEMs (Xiaomi, Oppo, OnePlus, Samsung) kill background apps regardless |
| Session ended by itself on a very long Kriya | Wake lock safety timeout is 3 h | Keep single sessions under 3 h or extend the timeout in `SessionService.kt` ([NATIVE_MODULE](NATIVE_MODULE.md)) |
| No notification | Notification permission declined (Android 13+) | Allow it in Android Settings → Apps → KriyaFlow; the session still runs |
| "Resume where you left off" does not appear | Checkpoint older than 12 h, the Kriya was deleted, the session was ended normally (checkpoint cleared), or you discarded it | Expected behaviour ([DATA_MODEL](DATA_MODEL.md)) |
| Resume opens a blank screen | By code reading: the Kriya was edited to have fewer steps than the saved step index, so restoring throws | Go back, choose Start over/Discard. Tracked in [ROADMAP](ROADMAP.md#known-issues) |

## Om (chant) counting

| Symptom | Cause | Fix |
|---|---|---|
| Nothing is counted | Microphone denied; phone far away; chant under 5 s; too quiet | Allow the mic (Android Settings → Apps → KriyaFlow → Permissions); move the phone closer; raise Sensitivity; use **Settings → Test Om detection** to see why a sound is ignored |
| Counts when you did not chant | Another steady voice or hum, 5+ s, in 70 to 400 Hz, loud and near the phone | Lower Sensitivity, move the phone away from the source, or switch that step to counting with + |
| Reminder sound keeps playing | Nothing counted for the step's silence timeout | Set "Remind me if nothing heard for" to 0 or a longer time; or correct with + |
| "Microphone access is off…" message | Permission denied | Count with +/−, or grant permission |
| Counts late | By design the count is made when the chant ends | Normal: the bell rings about half a second after the last M |

More: [OM_DETECTION](OM_DETECTION.md).

## Data

| Symptom | Cause | Fix |
|---|---|---|
| A Kriya vanished after an update | Failed validation, so it was dropped on load | Restore from an export file; if the whole library was unreadable it is preserved under the `practices.corrupt` key |
| Built-in Kriya missing | You deleted it | Settings → Restore default Kriyas |
| Import: "This file is not a Kriya export." | Not a file produced by Export | Export from the app and edit that |
| Import: "…made by a newer version of the app." | Export from a newer schema | Update the app |
| History survived deleting a Kriya | By design | Delete from the History screen |

## Development

| Symptom | Fix |
|---|---|
| Native module is `null` in tests | Expected; the wrappers are no-ops under Jest |
| Engine test is slow or flaky | You are using real time; use `FakeClock` from `__tests__/helpers.ts` |
| Lint reports problems you did not cause | 5 errors and 1 warning already exist ([ROADMAP](ROADMAP.md#known-issues)); only make sure you add none |
| Expo API behaves differently from what you remember | Expo changes every SDK; read the docs for the installed version (`expo ~58`) |

## Useful commands

```bash
adb devices
adb shell dumpsys activity services com.kishan.practice     # is the foreground service running?
adb shell dumpsys audio                                       # who is recording / playing?
adb logcat --pid=$(adb shell pidof com.kishan.practice)       # app log
adb reverse tcp:8081 tcp:8081                                  # dev build → Metro
npx expo-doctor                                                # dependency/config diagnosis
```
