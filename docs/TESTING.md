# Testing

## Automated (run `npm test`)

| Suite | Covers |
|---|---|
| `session.test.ts` | Engine: first chime, no sound while timing, bell at exactly 5:00, silent 5 s transition, next chime, Om needs 21 counts (never time-based), no transition after the last step, pause/resume/stop, late/suspended ticks, overflow credit, silence reminder, manual correction, audio failures, snapshot/restore, edited durations, brand-new practice without engine changes, schema defaults |
| `omDetector.test.ts` | Genuine chants (12 s, 21 in a row, higher voice, quiet, over noise, dropouts, any chunk size) and rejections (silence, noise, breathing, speech, clicks, glides, mains hum, own-cue suppression) |
| `cueManager.test.ts` | One cue at a time, volume, errors swallowed, background-capable audio mode |
| `storage.test.ts` | Persistence, seeds, corrupt data, import/export, checkpoints (12 h expiry), history streaks, practice editing helpers |
| `pcm.test.ts` | Microphone data decoding |

These use a fake clock; a 16-minute practice runs in milliseconds.

## On-device checklist (your 20 scenarios)

Legend: ✅ verified on a real phone (moto g34 5G, Android 15) during development using short practices
(8 s timers), with evidence from the phone's own logs; 🧪 covered by automated tests only;
👂 needs your ears or voice; ☐ not yet done.

| # | Scenario | Status |
|---|---|---|
| 1 | Complete Shambhavi Mahamudra run end to end | ☐ do once at full length; a 3-step short version ran to "Kriya complete" ✅ |
| 2 | First start chime | ✅ played at step start; 👂 judge the sound |
| 3 | First 5 min timer | 🧪 exact in tests; ☐ one full-length run |
| 4 | Completion bell | ✅ played exactly at 8.0 s on an 8 s step; 👂 judge the sound |
| 5 | Silent transition | ✅ 3 s configured, measured 3.02 s between bell and next chime, no other sound |
| 6 | Next start chime | ✅ |
| 7 | Om counting to 21 | 👂 needs your voice: Settings → Test Om detection first |
| 8 | False positives | 🧪 breathing, speech, noise, clicks, glides, hum rejected in tests; ✅ a short sound was rejected as "too short" on the phone; 👂 try your room |
| 9 | Second 5 min timer | 🧪 |
| 10 | Final 6 min timer | 🧪 |
| 11 | Final bell, nothing after | ✅ session ended on "Kriya complete", service stopped |
| 12 | No ticking | ✅ no cue between start chime and bell in the logs; 👂 confirm by ear |
| 13 | Edited duration applies next session | 🧪; ✅ editor saves values as typed (a bug here was found and fixed) |
| 14 | New practice without code change | ✅ created in the editor, survived an app restart, started |
| 15 | Pause / resume | 🧪; ✅ restored session shows "Paused" with frozen time |
| 16 | Screen off | ✅ ticks, reminder cues (exactly 20 s apart) and the microphone kept running with the display off |
| 17 | App in background | ✅ cues on time while the activity was paused; microphone started in background |
| 18 | Audio interruptions (call, alarm) | ☐ please test with a real call; timers are unaffected by design 🧪 |
| 19 | Microphone denied | ✅ clear message, manual counting finished the step |
| 20 | Restart / interrupted session | ✅ killed the app mid-timer → "Resume where you left off" → resumed paused at the right time |

Also verified on the signed **release** build: standalone launch with no dev server, up-front microphone
explanation then Android prompts, a real Shambhavi Mahamudra run starting at 5:00, screen dimming to 8 %
after 20 idle seconds and restoring on touch, and the foreground service stopping when a session is stopped.
The release APK holds no INTERNET permission, so it cannot connect to a network at all.

**Found and fixed during on-device testing:** numeric fields lost typed values when the keyboard was
dismissed with Back; JavaScript timers stop when the screen is off (fixed with a native heartbeat, see
ARCHITECTURE); the "1 activities" plural; permission prompt now explains why first.

Tips: `adb shell dumpsys activity services com.kishan.practice` shows the foreground service;
`adb shell dumpsys audio` shows active recording/playback; `adb logcat --pid=$(adb shell pidof com.kishan.practice)`
shows the app's own audio and lifecycle events.
