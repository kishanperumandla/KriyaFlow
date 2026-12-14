# Session engine and runner

Two pieces run a session:

- **`PracticeSession`** (`src/engine/session.ts`): a pure state machine. No UI, no timers, no platform
  APIs. Everything it needs is injected (a `Clock` and an `AudioPort`, `src/engine/ports.ts`).
- **`useSessionRunner`** (`src/state/useSessionRunner.ts`): the React hook that wires one engine instance
  to the real world: audio, foreground service, native heartbeat, microphone, storage, vibration, keep-awake.

Rule: **session behaviour changes go in the engine and are unit-tested; platform behaviour goes in the
runner.** Overview and rationale: [ARCHITECTURE](ARCHITECTURE.md). Requirements: [PRODUCT_SPEC](PRODUCT_SPEC.md#73-session).

## Engine API

```ts
new PracticeSession(practice, clock, audio)

start()                       // plays step 0's start cue; throws if already started
restore(snapshot)             // resumes PAUSED, no start cue; throws if snapshot ≠ this practice / step missing
pause() / resume()
stop()                        // ends as 'stopped'
fail(message)                 // ends as 'error' (exists; the runner does not currently call it)
tick()                        // call ~4×/s while active; advances time, completes steps, silence reminders
addRepetition(n = 1)
setRepetitions(n)             // manual correction; floors, clamps at ≥ 0
finishStep()                  // user says the current step is done
subscribe(listener) → unsubscribe     // listener(state, event?)
getState() → SessionState
snapshot() → SessionSnapshot
```

### `SessionState`

`status`, `practiceId`, `stepIndex`, `stepCount`, `step`, `phase` (`step` | `transition`), `repetitions`,
`elapsedMs` (of the current step or transition), `remainingMs` (null if not time-bound), `progress`
(0..1 or null), `error?`.

`progress`: timer = elapsed / duration; repetition = count / target; manual = null; transition =
elapsed / `transitionSeconds`.

### Status values

`idle` → `running` ⇄ `paused`; `running` → `transitioning` (between steps) → `running`; terminal:
`completed`, `stopped`, `error`. `paused` can occur in a step or in a transition (the phase is kept).

### Events (second argument to listeners)

`step-started`, `step-completed`, `silence`, `completed`, `stopped`. Listeners also receive a call with
**no event** on every `tick()` and every state change, so subscribers must tolerate ~4 calls per second.

### `SessionSnapshot`

`{ practiceId, stepIndex, phase, elapsedMs, repetitions, savedAt }`.

## Rules (each is covered by `__tests__/session.test.ts` unless noted)

1. **Elapsed = banked + (now − segmentStart).** No counting of ticks. Pausing banks the elapsed time.
2. **Step completion** is delegated to the step-type registry (`src/domain/stepTypes.ts`):
   timer = elapsed ≥ duration; repetition = count ≥ target; manual = never by itself.
3. **Completing a step** plays its completion cue, emits `step-completed`, then:
   last step → status `completed`, no transition, no further sound;
   `transitionSeconds = 0` → next step begins immediately (its start cue will cut off a still-ringing bell, see [AUDIO](AUDIO.md));
   otherwise a silent transition phase starts.
4. **Overflow credit.** If a tick arrives late, the time past the boundary is credited to the next phase,
   so a delayed tick does not stretch later steps. `finishStep()` credits nothing (the user chose the moment).
5. **Repetition input** (`addRepetition`, `setRepetitions`) is accepted only while a repetition step is in
   the running (not paused, not transition) phase. Raising the count resets the silence timer; lowering it
   does not. Reaching the target completes the step.
6. **Silence reminder**: only for repetition steps in `automatic` mode with `silenceTimeoutSeconds > 0`.
   When `elapsed − lastActivity ≥ timeout`, plays the reserved `attention` cue, emits `silence`, and
   re-arms for another full timeout. It never ends the step.
7. **`finishStep()`** completes the current step immediately for any type (the UI only exposes it on
   manual steps; calling it on a timer acts as "skip"). Ignored outside a running step.
8. **`pause()`** only acts while running (step or transition); **`resume()`** only while paused.
   **`stop()`** and **`fail()`** act on any active session; after they run, input is ignored.
9. **Audio is best-effort**: `cue()` swallows sync throws and rejected promises; a `null` cue is silence.
10. **`restore()`** puts the session in `paused` at the saved step/phase/elapsed/count with the silence
    timer reset to the restored elapsed time; it does not replay the start cue.

## The runner (`useSessionRunner`)

`useSessionRunner(practice, resume)` returns `{ state, mic, micMessage, chantingSeconds, justCounted,
pause, resume, stop, setRepetitions, finishStep }`. It creates the engine once per `(practice, resume)`.

### Start-up sequence

1. Configure audio (`cueManager.configure()`); preload every step's start and completion cues.
2. If any step is a repetition step in `automatic` mode ("needs mic"): ask for microphone permission
   (with the up-front explanation). Denied → `mic = 'denied'` and a message; the session still runs.
3. Ask for the notification permission (Android 13+).
4. Start the foreground service (`"Starting…"`; microphone type only if granted and needed).
5. Activate keep-awake (tag `practice`).
6. Create the engine; subscribe; **restore** from the checkpoint if `resume` and it matches this Kriya,
   otherwise **start**.
7. Start two tick sources: a JS `setInterval` (250 ms, works with the screen on) and the native
   heartbeat (works with the screen off). Both call `session.tick()`; extra ticks are harmless. An
   `AppState` change to `active` ticks immediately.

### While running

| Engine event | Runner action |
|---|---|
| `step-started` | vibrate 150 ms (if enabled); update the notification to "`<step>` · step N of M"; suppress mic for 3 s (our own chime) |
| `step-completed` | count it toward `stepsCompleted`; vibrate 400 ms (if enabled) |
| `silence` | suppress mic for 3 s (our own reminder) |
| any change | `syncMic`: microphone **on only** when status is `running` and the step is an automatic repetition step; otherwise off |
| any change | checkpoint to storage on every event, and otherwise at most every 2 s |
| `completed` / `stopped` / `error` | `finish()` (below) |

Detected chants call `session.addRepetition()` and pulse the ring. The live "chant Ns" readout updates
about 5 times per second.

### Ending

`finish()` runs exactly once: stop timers and the native heartbeat, stop the microphone, **clear the
checkpoint**, **append a history entry** (`completed`, or `stopped` for everything else including
`error`), release keep-awake, stop the foreground service.

**Leaving the screen** (component unmount) while still active stops the session and records it as
`stopped` with the same cleanup. **An app kill never reaches that code**, which is why the checkpoint
stays on disk and Home offers Resume. Native audio players are released 7 s after the session ends so a
final bell can ring out.

### Behaviours worth knowing

- A resumed session's history entry starts at the **resume** time, so its duration excludes the time
  before the interruption. Steps completed before the interruption are counted (the runner starts
  `stepsDone` at the restored step index).
- The runner never calls `engine.fail()`; microphone problems degrade to manual counting instead of ending the session.
- If the native module is absent (tests, old dev build) every platform call is a no-op and the JS
  `setInterval` is the only tick source; sessions then work only with the screen on.

## Extending the engine

Add a step type: [FEATURE_GUIDE → recipe](FEATURE_GUIDE.md#recipe-a-a-new-activity-step-type). Add a new
engine event: extend `SessionEvent`, emit it from the engine, handle it in the runner's `onEvent`, add a
test with `FakeClock` (`__tests__/helpers.ts`). Keep the engine free of `react-native`, `expo-*` and
`Date.now()` (use the injected clock).
