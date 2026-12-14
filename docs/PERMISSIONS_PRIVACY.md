# Permissions and privacy

## Promise to the user

KriyaFlow has **no network code** and the release build **declares no internet permission**, so it
cannot connect to anything. No accounts, analytics, crash reporters, ads or updates-over-the-air.
Microphone audio is analysed in memory frame by frame and discarded; it is never written to disk or
transmitted. Any feature that would break one of these sentences needs an explicit decision by the owner
and a rewrite of this page first.

## Permissions

Sources: the module manifest (`modules/practice-session/android/src/main/AndroidManifest.xml`),
`app.json`, Expo plugins (`expo-audio` adds the audio ones), and `plugins/withLeanReleasePermissions.js`.

| Permission | Why | Asked how / when |
|---|---|---|
| `RECORD_AUDIO` | Count Om chants | **Runtime prompt**, only when a Kriya has an automatic repetition step (at session start or in Om test). Preceded by an in-app explanation. Denial is fine: count with +/−. |
| `POST_NOTIFICATIONS` | Show the "practice in progress" notification | **Runtime prompt** at session start, Android 13+. If declined the service still runs; the notification may be hidden. |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `FOREGROUND_SERVICE_MICROPHONE` | Keep the session alive with the screen off; microphone type while counting | Install time (normal permissions) |
| `WAKE_LOCK` | CPU stays awake during a session | Install time |
| `VIBRATE` | Optional vibration cues | Install time |
| `MODIFY_AUDIO_SETTINGS` | Audio playback (appears in the generated manifest, contributed by an Expo plugin) | Install time |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Lets Settings open the "unrestricted battery use" dialog | The user taps a button in Settings; Android shows its own dialog |
| `INTERNET`, `ACCESS_NETWORK_STATE`, `SYSTEM_ALERT_WINDOW` | Metro dev server and dev menu | **Debug builds only.** Stripped from release (`withLeanReleasePermissions`) |
| `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `WRITE_SETTINGS` | none | Explicitly **blocked** in `app.json` |

Screen brightness for auto-dim uses `expo-brightness`'s app-level brightness; it does not need
`WRITE_SETTINGS`.

Verify the shipped list any time: build the release and inspect
`android/app/build/intermediates/merged_manifests/release*/` (or `aapt dump permissions app-release.apk`).
When you add a permission, check this table, the merged release manifest, and the user-facing explanation.

## Data the app keeps (all on the device)

Kriyas, history, the resume checkpoint, three settings, and cue volume ([DATA_MODEL](DATA_MODEL.md)).
No contact, location, identifier, or audio data. Exported files contain Kriyas only and go wherever the
user sends them through the Android share sheet.

Android backup: the generated manifest has `allowBackup="true"`, so Android's own device backup may
include app data for users who have it enabled. The app does not control that. Decide deliberately before
adding anything sensitive.

## Microphone behaviour (what the user should be told)

- The microphone is on **only** while an automatic repetition step is running (not while paused, in
  transitions, or on other steps).
- Android shows its microphone indicator during that time. That is expected.
- The in-app explanation shown before the Android prompt is in `src/platform/androidSession.ts`; keep it
  accurate if behaviour changes.

## Store submission notes (not applicable today; the app is sideloaded)

If it is ever published: a privacy policy stating the above; Play Console declarations for the foreground
service types (`mediaPlayback`, `microphone`) and for `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, which Play
restricts to certain use cases; and a Data safety form ("no data collected"). Check current Play policy
then; this is not a legal review.
