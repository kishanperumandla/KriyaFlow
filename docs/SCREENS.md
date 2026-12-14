# Screens and navigation

Routing is Expo Router with files in **`app/`** (repo root). Screens only observe state and call
actions; logic lives in `src/`. Requirement IDs refer to [PRODUCT_SPEC](PRODUCT_SPEC.md).

## Route map

| Route | File | Purpose | Reached from |
|---|---|---|---|
| `/` | `app/index.tsx` | Home: list of Kriyas, resume card | app start, session end |
| `/practice/[id]` | `app/practice/[id].tsx` | Kriya details | tapping a Kriya card |
| `/practice/edit/[id]` | `app/practice/edit/[id].tsx` | Create or edit a Kriya (`id = new` creates) | Home (Edit, New Kriya), details |
| `/session?practiceId=…&resume=1` | `app/session.tsx` | The running session | Start / Resume / Start over |
| `/history` | `app/history.tsx` | Log, streak, 7-day chart | Home link |
| `/settings` | `app/settings.tsx` | Volume, cues, behaviour, data | Home link |
| `/om-test` | `app/om-test.tsx` | Live chant-detection test | Settings |

`app/_layout.tsx` is the root: it loads fonts (Cormorant Garamond 500/600, Inter 400/500), calls
`usePractices.init()`, rehydrates audio settings, holds the native splash until fonts and practices are
ready, then shows `AnimatedSplash` once, then renders a headerless `Stack` with a fade animation and the
ivory background. There are no tabs, no drawers, no modals; every sub-screen has a back button
(`Header`) except the session.

```
Home ─┬─ Start ───────────────► Session ──(ends)──► Home (replace)
      ├─ Resume / Start over ─► Session
      ├─ card ► Details ─┬─ Start ► Session
      │                  ├─ Edit ──► Editor ──(Save/Cancel: back)
      │                  ├─ Duplicate ► Details of the copy (replace)
      │                  └─ Delete ──► Home (replace)
      ├─ New Kriya ► Editor (id=new)
      ├─ History
      └─ Settings ─► Om test
```

## Home (`/`)

- Header: lotus mark, "KRIYAFLOW", title "Your Kriyas", links to History and Settings; decorative waves behind.
- **Resume card** (only if a checkpoint exists, is < 12 h old, and its Kriya still exists): "Resume where
  you left off", Kriya name and "step N of M". Buttons: **Resume** (opens session with `resume=1`),
  **Start over** (clears checkpoint, starts fresh), **Discard** (clears checkpoint). The checkpoint is
  re-read every time Home gains focus.
- **Cards**: name, description, "N steps · ≈ 21 min" (the `≈` when an estimate is not exact), Start, Edit.
- Empty state: big lotus and a hint. Bottom-pinned **＋ New Kriya**.

## Kriya details (`/practice/[id]`)

Name, description, "N steps · length · pause between steps". Each step is a numbered card showing its
measure ("By time", "By count", "By chanting", "Until Done") and summary (e.g. "5 min", "21 repetitions ·
app listens"), with "· 5 s pause ·" separators. **Edit**, **Duplicate** (then opens the copy), **Delete**
(confirmation: "Your history is kept."). Bottom-pinned **Start Kriya**. Unknown id shows "Not found".

## Editor (`/practice/edit/[id]`)

- Fields: Name, Description (multiline), "Pause between steps" (seconds).
- **Steps** are accordion cards (one open at a time; a new Kriya opens step 1). Header shows number, name
  and summary. Open card:
  - Step name.
  - "How is this step measured?": By time / By count (I tap +) / By chanting (app listens) / Until I tap Done.
  - By time: Minutes + Seconds (total is at least 1 s). By count or chanting: Target repetitions; for
    chanting also "Remind me if nothing heard for … sec (0 = off)". Until Done: no extra fields.
  - Start sound and Completion sound: chips for each library cue plus **Silent**; selecting one plays it.
  - Actions: ↑ Up, ↓ Down, Duplicate, Remove (refused for the only step: "A Kriya needs at least one step.").
- **＋ Add step** appends a 5-minute timer step and opens it.
- **Save** validates with `practiceSchema`; failure shows "Cannot save yet" with the messages and stays;
  success writes the store and goes back. **Cancel** goes back with no confirmation (unsaved edits are lost).
- Editing works on a copy; nothing persists until Save.
- Number inputs: see FR-EDT-7. A new step's type-specific defaults come from `newStep()` in
  `src/domain/practiceOps.ts`; switching measure resets those values (FR-EDT-8).

## Session (`/session`)

Layout: Kriya name and "Step N of M" at top; step name; a progress **Ring** containing a big value and a
caption; step-type controls; bottom buttons.

| State | Step title | Ring value / caption | Ring colour |
|---|---|---|---|
| Timer running | step name | `m:ss` / "remaining" | purple |
| Repetition running | step name | count / "of N" | purple |
| Manual running | step name | ∞ / "tap Done when finished" | purple |
| Transition | "Get ready" | seconds left / "Next · `<name>`" | gold |
| Paused | unchanged | unchanged / "Paused" | unchanged |
| Completed | Kriya name | ✓ with lotus / "Kriya complete" | purple, full |
| Stopped | Kriya name | – / "Stopped" | grey |

- **Repetition steps** also show a status line and round **−** / **+** buttons. Line text: "Listening…" or
  "Listening · chant Ns" while counting by microphone; the mic message when denied/failed; "Count with the +
  button" for manual counting. The ring thickens briefly (about 0.7 s) when a repetition is counted.
- **Manual steps** show a **Done** button.
- **Bottom**: Stop and Pause/Resume while active; **Back to Kriyas** once ended.
- **Stop** and the Android **back button** ask "Stop this Kriya? Your progress in this session will be lost."
  (Keep going / Stop). Once ended, back behaves normally.
- **Auto-dim**: after the configured idle time the screen drops to 8 % brightness; any touch restores it;
  leaving the screen restores it. Screen stays awake for the whole session.
- Unknown `practiceId` renders nothing. Everything that happens behind the screen (service, mic, storage)
  is in [SESSION_ENGINE](SESSION_ENGINE.md#the-runner-usesessionrunner).

## History (`/history`)

Three stats (day streak, completed, sessions), a "LAST 7 DAYS · MINUTES" bar chart (hidden when there is
no history), then entries newest first: Kriya name, date/time and length, and "Completed" or "Stopped · N
of M steps". Per-entry **Delete** and a footer **Delete all history**, each confirmed. Re-reads on focus.

## Settings (`/settings`)

Sections in order:

1. **Volume**: tap the bar, or −/+ in 10 % steps; shows the percentage.
2. **Cues**: one row per library cue (name, role). Tap to preview.
3. **During Kriya**: Vibrate on cues (Off/On); Dim the screen after (Never/10 s/20 s/1 min).
4. **Om detection**: Sensitivity (Low/Normal/High); **Test Om detection** button.
5. **Reliability**: battery-optimisation status; button to request unrestricted battery use (the status is
   re-checked about 1.5 s after returning).
6. **Your data**: Export Kriyas, Import Kriyas, Restore default Kriyas (confirmed).
7. About: lotus, app name, tagline.

Export writes `kriyas-YYYY-MM-DD.json` to the cache folder and opens the Android share sheet. Import opens
the document picker. Both report failures in an alert ("Export failed" / "Import failed" plus the reason).

## Om test (`/om-test`)

Start/Stop listening (asks for microphone permission with the same explanation as a session), a large
count of chants heard, a level meter (purple when the current frame is voiced) with a black line at the
learned noise floor, a one-line readout (voiced or not, pitch in Hz, steadiness 0 to 1, seconds in the
current chant), and a log of the last 8 events: "✓ Counted: 12.1 s at 140 Hz" or "✗ Ignored 2.3 s sound:
too short" (reasons: too short, low voiced ratio, unstable pitch). Uses the saved sensitivity. Nothing
recorded.

## Cross-cutting UI rules

- Destructive actions always confirm with a native `Alert`.
- Primary actions are pinned at the bottom (`fab` style) so they are thumb-reachable.
- Lists re-read their source on focus (`useFocusEffect`), so returning from another screen is always current.
- Styling: [DESIGN_SYSTEM](DESIGN_SYSTEM.md).
