# Architecture

## Why this stack

React Native + TypeScript with Expo development builds. The practice engine is plain TypeScript with no
UI or platform imports, so it is unit-tested in milliseconds with a fake clock. The few Android-only
needs (foreground service, microphone stream) live in one small Kotlin module. Flutter would have
worked equally well for Android-only; TypeScript was chosen for testability and the audio libraries.

## Layers

```
app/                      Screens (Expo Router). They only observe state and call actions.
src/ui/                   Theme, shared components, ring, formatting, auto-dim.
src/state/                Zustand stores + useSessionRunner (wires everything for one session).
src/engine/               PracticeSession: the state machine. No UI, no platform. Injected Clock + AudioPort.
src/domain/               Zod schema, step-type registry, practice operations, seed practices.
src/audio/                Cue library (id → sound) and CueManager (plays one cue at a time).
src/detection/            OmDetector (pure DSP) + MicListener (native mic → detector).
src/platform/             Thin wrappers over the native module and permissions.
src/storage/              Key-value port, repositories, migrations, import/export, history.
modules/practice-session/ Kotlin: foreground service + microphone stream (Android only).
tools/generate-sounds.js  Synthesises the built-in chime, bell and reminder.
```

## Session lifecycle

```
idle → running ⇄ paused
          ↓
     transitioning → running (next step) → … → completed
          ↓                                     
       stopped / error
```

For each step the engine: plays the start cue → runs the step until its type says it is complete →
plays the completion cue → (unless it was the last step) waits the transition silently → next step.
A step's completion rule comes from the registry (`src/domain/stepTypes.ts`): timers complete by
elapsed time, repetition steps when the count reaches the target, manual steps when the user taps Done.

## Timing

**JS timers stop when the screen is off or the app is backgrounded** (React Native drives them from display
frames; verified on a real phone). So the engine is also ticked by a **native heartbeat**: a thread in
`modules/practice-session`, kept running by the foreground service's wake lock, sends an `onTick` event to
JS every 250 ms. Events reach the JS thread directly, with no display involved. Verified with the app
backgrounded and with the screen off: cues landed on time and the microphone kept running.

Elapsed time is `banked + (clock.now() − segmentStart)`. Nothing counts ticks, so a delayed or
suspended timer still reports the right remaining time; the driver just calls `tick()` four times a
second, and also immediately when the app returns to the foreground. Overflow past a boundary is
credited to the next phase so late ticks do not stretch later steps.

## Reliability decisions

- Audio is best-effort: a failed or interrupted cue never touches timing (`session.cue()` swallows errors).
- Repetition steps never advance by guesswork: only counted repetitions or the user can finish them.
- A foreground service with a notification and a partial wake lock keeps the process alive;
  the screen stays on (keep-awake) and dims after a few seconds.
- The session checkpoints to storage on every change (throttled). After a crash or kill the Home screen
  offers "Resume where you left off" (restores paused, same step, same elapsed time and count) or "Start over".
- Practices are validated on load; corrupt entries are dropped and corrupt files are kept under
  `practices.corrupt` for recovery. Schema changes go through `src/storage/migrations.ts`.

## Privacy

No network code exists in the app. Microphone audio is analysed in memory frame by frame and discarded.
