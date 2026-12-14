# Om detection

**Status: implemented and tested on synthetic signals; real-world accuracy must be validated by you** using
Settings → Test Om detection. Do not rely on it unattended until you have.

## What it listens for

A chant is one sustained, voiced sound. The detector (`src/detection/omDetector.ts`) works on 32 ms frames
of 16 kHz audio and, per frame, measures loudness, pitch and how periodic the sound is. A frame is "voiced" when it is
clearly above the room's noise level, periodic, and between 70 and 400 Hz. Voiced frames are grouped into a
segment; the segment ends after 0.6 s of silence (your breath). It is counted as **one chant** only if it:

1. lasts at least 5 s (a 12 s Om = 4 s A + 4 s U + 4 s M passes comfortably),
2. is at least 75 % voiced (short dropouts are tolerated), and
3. has steady pitch (at least 70 % of frame-to-frame pitch changes under 2 semitones).

The count is made when the chant ends, so the final bell rings about half a second after your last M.

## What it ignores (tested)

Silence, steady room noise, breathing, speech, coughs and clicks, short hums, sirens/gliding pitch,
very low mains hum (< 70 Hz), and sound while the app is playing its own cues (the microphone is
muted for 3 s after every cue, and the microphone is only on during the Om activity).

## Known limits

- **Another steady voice or hum, 5+ seconds, in the 70-400 Hz range and loud, close to the phone,
  will be counted.** Chant alone, or keep the phone nearer to you than to other sources.
- Very quiet chanting far from the phone may be missed. Raise Sensitivity (Settings) or move the phone closer.
- A very long continuous sound (> 30 s) is counted once, not as several Oms.
- Phones with aggressive built-in noise suppression can weaken a steady hum. The app asks Android for the
  unprocessed microphone source when the phone supports it.

## When it is wrong

- The count is always visible, and **−** / **+** on the session screen correct it instantly.
- If nothing is counted for the configured time (default 60 s) a gentle reminder plays and the app keeps waiting.
- The step never ends by timeout or guess; only counted chants or you can finish it.
- Per activity you can switch counting to Manual in the editor.

## Tuning

Settings → Om detection → Sensitivity (Low / Normal / High) changes how far above room noise a chant must be
(14 / 10 / 6 dB). The Om test screen shows the live level, the learned noise floor (black line), pitch,
steadiness, and why a sound was ignored. Other thresholds are in `defaultDetectorConfig`.

## Privacy

Audio is analysed in memory and discarded. Nothing is written to disk or sent anywhere.
