# Practice configuration

Practices are stored on the phone and edited in the app (Home → Edit, or New practice). Export/import
(Settings → Your data) uses the same JSON shown here, so you can also edit a file by hand.

## Format

```json
{
  "id": "shambhavi-mahamudra",
  "name": "Shambhavi Mahamudra",
  "description": "My daily Shambhavi Mahamudra Kriya",
  "transitionSeconds": 5,
  "schemaVersion": 1,
  "steps": [
    { "id": "alternate-breathing", "name": "Alternate Nostril Breathing", "type": "timer",
      "durationSeconds": 300, "startCue": "chime", "completionCue": "temple-bell" },
    { "id": "om-chanting", "name": "Om Chanting", "type": "repetition",
      "targetRepetitions": 21, "detectionMode": "automatic", "silenceTimeoutSeconds": 60,
      "expectedSecondsPerRepetition": 14, "startCue": "chime", "completionCue": "temple-bell" }
  ]
}
```

| Field | Meaning |
|---|---|
| `transitionSeconds` | Silent pause between activities. 0 = none. Never applied after the last activity. |
| `type` | `timer`, `repetition` or `manual` (see below). |
| `startCue`, `completionCue` | Cue id from the sound library, or `null` for silence. Built-ins: `chime`, `temple-bell`, `attention`. |
| `durationSeconds` | (timer) length. |
| `targetRepetitions` | (repetition) how many counts finish the step. |
| `detectionMode` | (repetition) `automatic` uses the microphone; `manual` counts with the + button only. |
| `silenceTimeoutSeconds` | (repetition, automatic) play the reminder cue if nothing is counted for this long, then keep waiting. 0 = off. |
| `expectedSecondsPerRepetition` | (repetition) only used for the "≈ 21 min" estimate. |

Step types: **timer** ends by itself; **repetition** ends at the target count (never by time);
**manual** ends when you tap Done.

## In the app

- **New practice**: Home → New practice. Add activities, choose a type, set values, pick sounds
  (tapping a sound previews it), reorder with ↑/↓, Save.
- **Edit / Duplicate / Delete**: from the practice card or its details page.
- Changes apply to the next session immediately; no rebuild needed.
- **Restore defaults**: Settings → Restore default practices (your own practices are untouched).

## Steps and how they are measured

A Kriya is a named, ordered list of **steps**. In the editor each step asks "How is this step measured?":

| Choice | Stored as |
|---|---|
| By time | `timer` |
| By count (I tap +) | `repetition`, `detectionMode: manual` |
| By chanting (app listens) | `repetition`, `detectionMode: automatic` |
| Until I tap Done | `manual` |

## History and deletion

Deleting a Kriya (including the built-in one) never deletes history. History is removed only by you,
from the History screen: one entry at a time, or "Delete all history".

## Migration (schema v2)

The Kriya formerly stored under an earlier name is renamed to Shambhavi Mahamudra (step 1 "Sukha Pranayama") on first launch
after updating, only where you had not customised the names. History and the resume checkpoint are re-pointed to the new id.
