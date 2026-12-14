# Design system

Tokens and components live in `src/ui/`. Reuse them; do not hard-code colours, fonts or spacing in screens
(a few legacy one-off colours exist, noted below).

## Principles

- **Calm.** Warm ivory ground, generous space, no bright or alarming colours, no gratuitous motion.
- **Light theme only** (`userInterfaceStyle: light`). A dark theme would be a new feature: see
  [FEATURE_GUIDE](FEATURE_GUIDE.md).
- **Readable at arm's length** during a session: very large numerals, large buttons.
- **Sound before sight**: UI is secondary during a session (see [PRODUCT_SPEC](PRODUCT_SPEC.md#4-principles-decisions-that-settle-design-arguments)).

## Colour (`src/ui/theme.ts`)

| Token | Hex | Use |
|---|---|---|
| `bg` | `#FAF3E6` | screen background (also splash and `backgroundColor` in `app.json`) |
| `surface` | `#FFFBF3` | cards, inputs, stat tiles |
| `sand` | `#EBDDC3` | tracks, unselected fills |
| `line` | `#E2D3B7` | borders, dividers |
| `ink` | `#2E2340` | primary text |
| `inkSoft` | `#6F6580` | secondary text, captions |
| `accent` | `#4A2C7A` | primary actions, progress, links (deep purple) |
| `accentDeep` | `#35205A` | emphasised meta text, brand name |
| `gold` | `#B98A3E` | transition ring, lotus |
| `goldLight` | `#E8C77A` | lotus highlight |
| `onAccent` | `#FFF8EC` | text on purple |

Semantic one-offs used directly in screens: success green `#5E7A4F` (completed, counted), error red
`#9A3B26` (errors, remove), resume card `#F3E8D2` / border `#DCC79B`. If you need a new colour, add a
token here first.

## Type

| Token | Font | Use |
|---|---|---|
| `fonts.display` | Cormorant Garamond 500 | big numerals |
| `fonts.displayBold` | Cormorant Garamond 600 | titles, step names, card titles |
| `fonts.body` | Inter 400 | body text |
| `fonts.bodyMedium` | Inter 500 | labels, buttons, eyebrow text (letter-spaced, uppercase) |

Fonts load in `app/_layout.tsx`; the app shows nothing until they and the practices are ready. Numerals
use `lining-nums` / `tabular-nums` so digits do not jump. Reference sizes: Home title 38, session numeral
84 (64 when the value is longer than 4 characters), step name 34.

## Spacing

`space = { xs: 6, sm: 12, md: 20, lg: 32, xl: 48 }`. Screen padding is `space.md`. Bottom action bars are
absolutely positioned at `bottom: space.md`; scrolling content leaves 120 to 140 px of bottom padding so
nothing hides behind them.

## Shared components (`src/ui/components.tsx`)

| Component | Notes |
|---|---|
| `Screen` | Safe-area wrapper with the background colour. Wrap every non-session screen in it. |
| `Header({ eyebrow, title, back, right })` | Eyebrow (small caps), title, back button. |
| `Button({ label, onPress, kind, disabled, style })` | `kind`: `primary` (purple), `ghost` (outlined), `danger`. |
| `Card({ children, onPress, style })` | Rounded surface; tappable when `onPress` is given. |
| `Label`, `Field`, `NumberField` | Form pieces. `NumberField` keeps typed text and clamps to `min`/`max` on leaving the field (FR-EDT-7); has an optional `suffix`. |
| `Chips({ options, value, onChange })` | Single-choice pills; generic over the value type (supports `null`, used for "Silent"). |
| `Row({ title, sub, right, onPress })` | List row (Settings → Cues). |

Other visuals: `Ring` (circular progress with children in the centre; the session screen switches `stroke` from 10 to 16
for about 0.7 s as a count pulse), `Lotus` (vector mark; `halo`, `opacity`), `Waves` (decorative header waves),
`WeekChart` (7 bars, minutes), `AnimatedSplash`.

## Branding assets

- **Lotus geometry** is defined once in `src/ui/lotusGeometry.js`; the in-app vector (`Lotus.tsx`) and the
  generated icons both use it, so they cannot drift apart.
- **Generated, not hand-drawn:** `node tools/generate-icons.js` (needs `rsvg-convert`; `brew install librsvg`)
  writes `assets/icon.png`, the Android adaptive icon layers (foreground / background / monochrome),
  and `splash-icon.png` (`favicon.png` is not produced by the generator). Edit the generator or geometry, not the PNGs.
- **Adaptive icon background** is `#3B2266` (`app.json`). Splash background `#FAF3E6`, image width 280.
- **Animated splash** (`src/ui/AnimatedSplash.tsx`): shown right after the native splash, which draws the
  same lotus in the same place so the hand-over is seamless; holds about 1.3 s, shows the tagline
  ("Your practice. Your rhythm. / Your awareness."), then fades out and calls `onDone`.
- Brand voice: tagline above; plain, gentle, second-person copy ("Resume where you left off"); never
  alarming. Never mention the organisation the practice comes from (owner's explicit decision).

## Motion

Minimal: splash fade, screen fade transitions, ring progress, a brief ring thickening on a counted chant,
auto-dim. Reanimated is installed as a dependency but no app code uses it; the splash uses React Native `Animated`. Prefer the simplest
option that stays smooth and never animate during a session in ways that need attention.

## Accessibility notes

Touch targets on session controls are 52 px or larger with extra `hitSlop`; text contrast is high on ivory.
Not yet done: screen-reader labels throughout (only one control, the history Delete, has an `accessibilityLabel`),
dynamic font scaling review. Candidates in [ROADMAP](ROADMAP.md).
