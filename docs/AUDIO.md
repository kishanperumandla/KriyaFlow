# Audio

Sound is the interface of a session, so cues must be dependable and must never be able to break timing.

## Pieces

| Piece | File | Role |
|---|---|---|
| Cue library | `src/audio/library.ts` | Registry `id → { label, description, source, builtIn }` |
| Cue manager | `src/audio/cueManager.ts` | Plays cues through `expo-audio`; implements the engine's `AudioPort` |
| Volume setting | `src/state/audioSettings.ts` | Persisted 0..1 volume (default 0.8), pushes into the manager |
| Sound assets | `assets/sounds/*.wav` | The three built-in sounds |
| Generator | `tools/generate-sounds.js` | Synthesises those files |

## Built-in cues

| Id | Label | Used for | Length |
|---|---|---|---|
| `chime` | Soft chime | default **start** cue of a step | 2.2 s |
| `temple-bell` | Temple bell | default **completion** cue | 6.5 s |
| `attention` | Gentle reminder | reserved: Om step heard nothing for too long (`ATTENTION_CUE` in `src/engine/ports.ts`) | 2.6 s |

A step stores a cue **id** (or `null` for silence), not a file. Unknown ids play nothing and raise no
error. The editor offers every library cue plus Silent; the `attention` cue is also selectable there, but
its reserved meaning is the silence reminder.

## Playback rules (`CueManager`)

- **One cue at a time.** `play()` stops anything still ringing first. Consequence: with a 0-second pause
  between steps, the next start chime cuts off the previous completion bell.
- Players are created lazily and **reused**; each `play()` seeks to 0 and plays. `preload()` creates a
  player ahead of time (the runner preloads every cue a Kriya uses before it starts, so the first chime
  has no load delay).
- **All failures are swallowed.** A throwing player is discarded and rebuilt on next use. Nothing here can
  affect the engine.
- `configure()` (idempotent) sets the audio mode: plays in silent mode, `duckOthers` interruption mode,
  `shouldPlayInBackground: true`, `allowsRecording: false`, not routed to the earpiece. If configuring
  fails it carries on with defaults.
- `setVolume(v)` clamps to 0..1 and applies to loaded players. `release()` frees native players; the
  runner calls it 7 s after a session ends.
- Volume is **relative** to the phone's media volume; the user must raise the media volume to hear cues
  with eyes closed.

## Interplay with the microphone

The chime, bell and reminder would be heard by the microphone. The runner calls the detector's
`suppressFor(3000)` on every step start and every silence reminder, and the detector discards any partial
chant when suppression begins ([OM_DETECTION](OM_DETECTION.md)).

## Replacing the built-in sounds

Overwrite `assets/sounds/<same name>.wav` (16-bit PCM WAV; mono is fine) and rebuild/reload. Names must
not change unless you also change `library.ts`. Regenerating from scratch: `node tools/generate-sounds.js`
(deterministic output; normalised to −3 dBFS peak; 44.1 kHz mono). **Do not run the generator if you have
replaced a file with your own recording**; it overwrites all three.

## Adding a built-in cue

1. Put the `.wav` in `assets/sounds/`.
2. Add an entry to `builtIns` in `src/audio/library.ts` with `require('../../assets/sounds/<file>.wav')`.
3. It then appears in the editor's sound chips and Settings → Cues automatically.
4. (Optional) add it to `tools/generate-sounds.js` so it can be regenerated.
5. Tests: `__tests__/cueManager.test.ts` asserts the three built-ins; update it.

## Custom (user-supplied) cues

The registry already supports them (`cueLibrary.register({ id, label, description, source: { uri }, builtIn: false })`,
`unregister`; built-ins are protected from removal) and the cue manager handles `{ uri }` sources. There
is **no UI** and **no persistence** for custom cues yet; a feature that adds them must decide where files
and registrations are stored ([FEATURE_GUIDE](FEATURE_GUIDE.md#recipe-e-a-new-stored-thing)) and re-register
them at startup before any Kriya that references them can play.

## Not yet verified

Behaviour when a phone call or alarm takes audio focus mid-session is untested on a real device (timers
are unaffected by design; cues may be missed). See [TESTING](TESTING.md) scenario 18 and [ROADMAP](ROADMAP.md).
