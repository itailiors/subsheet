# SUB SHEET — Motion, Micro-Interaction & Audio-Reactive Visual Spec

> **Motion Philosophy:** *Crisp mechanical press & conductor baton precision.* Animations feel like snapping brass music-stand clips, turning vellum chart pages, and slamming a rubber ink stamp onto paper — never floaty, spongy, or neon-pulsing.

---

## 1. Timing Tokens & Curves

Defined in `design/tokens.css` and `design/tokens.json`:

| Token | Value | Use Case |
|---|---|---|
| `--dur-instant` | `90ms` | Press-down button tactile depression (`translate(1px, 1px)`) |
| `--dur-fast` | `160ms` | Beat pulse, half-bar tab switch, A/B crossfade |
| `--dur-normal` | `240ms` | Single <-> Split accordion divider, spotlight bar glide |
| `--dur-slow` | `360ms` | Drawer slide-in, modal entrance, "See Other Moves" expand |
| `--dur-stamp` | `420ms` | Rubber ink-stamp reveal slam (`scale(1.45) rotate(-7deg)` -> `scale(1) rotate(-3deg)`) |
| `--dur-score` | `520ms` | 3-part score breakdown bar fill (`rarityBase`, `melodyColorBonus`, `voiceLeadingBonus`) |
| `--ease-crisp` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Default UI transitions, drawers, accordions |
| `--ease-stamp` | `cubic-bezier(0.18, 1.32, 0.34, 1)` | Slight mechanical overshoot for ink-stamp impact |
| `--ease-playhead` | `cubic-bezier(0.25, 0.1, 0.25, 1)` | Conductor beat/bar step progression |
| `--ease-clash` | `cubic-bezier(0.36, 0.07, 0.19, 0.97)` | Horizontal red-pencil clash wobble (`±4px`) |

### `prefers-reduced-motion: reduce`
- All `--dur-*` tokens collapse to `1ms`.
- Playhead updates swap immediately to crisp static border/tint highlight without sweep interpolation.
- Ink-stamp reveal fades in flat at final `-3deg` angle without `scale(1.45)` slam.
- Clash wobble is disabled; offending melody pill highlights immediately in crimson with `clash-alert.svg`.

---

## 2. Five Signature Choreographies

### 2.1 Continuous 8-Bar Playhead Sweep
- **Beat Tick (`Beats 1..4`):** On every beat (`1, 2, 3, 4`), the active bar displays a 4-segment beat progress rail along its bottom barline (`2px` height in `--playhead-line`) and a soft background wash (`--playhead-bar`).
- **Half-Bar Awareness (Beats 1 vs 3):** When a bar is in `split` mode, Beats 1–2 illuminate the left half (`Beats 1–2`) and Beats 3–4 shift the highlight seamlessly across the dashed beat-3 divider to the right half (`Beats 3–4`).
- **Melody Pill Sync:** Any `MelodyNote` pill matching the active bar & current beat briefly scales `1.0 -> 1.08` (`90ms`) in `--accent-bluenote` so the player sees and hears strong vs. passing notes lock into the harmony.

### 2.2 Target Bar `Single <-> Split (½ + ½)` Accordion Divider
- Toggling `Split`:
  - `Beats 1–2` chord cell retains the left slot while the dashed `1.5px` vertical beat-3 divider draws downward (`scaleY(0 -> 1)`, `240ms`, `--ease-crisp`) and the `Beats 3–4` slot unfolds horizontally (`opacity 0 -> 1`).
  - Bottom dock reveals the `Beats 1–2 | Beats 3–4` selector bar in sync (`160ms`).
- Toggling back to `Single` collapses the right half cleanly into the whole-bar chord cell.

### 2.3 `Vanilla <-> Your Sub` A/B Visual Crossfade
- Flipping `Vanilla` <-> `Your Sub`:
  - Lead-sheet chord text cross-dissolves (`opacity 1 -> 0.25 -> 1`, `160ms`) with a `2px` vertical micro-shift so the eye catches exactly which bar(s) changed.
  - When `Vanilla` is active, substituted bars display a subtle `ORIG` hairline tag in `--ink-muted` and dim the amber sub highlight slightly to signal auditioning the baseline chart.

### 2.4 Validation Feedback: Clash Wobble vs. Ink-Stamp Slam
- **Melody Clash (`legal === false`):**
  - Offending melody pill above the target bar receives `.is-clashing`: `240ms` 3-cycle horizontal shake (`0 -> -4px -> 4px -> -3px -> 2px -> 0`), crimson fill (`--clash-bg`), and `1.5px solid --clash-border`.
  - Clash banner enters with a subtle `4px` upward snap (`160ms`).
- **Legal 0-pt (`moveId === "none"`):**
  - Dashed neutral stone frame (`--none-border`) fades in (`160ms`) with a gentle `coach-bulb` nod (`scale 0.92 -> 1`). Zero shake, zero red.
- **Named Move Stamp Slam (`moveId !== "none"`):**
  - `0ms -> 220ms`: Stamp badge scales down from `1.45` to `0.96` rotating `-7deg -> -3deg` (`--ease-stamp`), landing cleanly onto the card.
  - `180ms -> 340ms`: Card title, tier badge, and 1-sentence explanation fade in (`opacity 0 -> 1`).
  - `220ms -> 520ms`: Three score meter bars (`Move Rarity`, `Melody Color`, `Voice Leading`) animate `width: 0% -> target%` (`--dur-score`, `--ease-crisp`) while the tabular score ticks up cleanly.

### 2.5 Round-to-Round Spotlight Glide
- Advancing from `R1 -> R2 -> ... -> R5` shifts the amber highlighter tape border (`--tape-border`) and mounts the Melody Contour Rail cleanly above the new target bar (`240ms`, `--ease-crisp`). Completed rounds retain a small colored tier pip (`🟩/🟦/🟧/🟪/⬜`) in the bar corner.

---

## 3. Framework-Agnostic Visual Trigger Hooks

Aligned directly to `src/core/types.ts` so Step 3/4 Audio & Engine code can drive the UI deterministically without coupling:

```ts
import type {
  BarHalf,
  BarSubmission,
  DailySessionResult,
  MoveClassification,
  RoundScoreBreakdown,
  SubmissionMode,
  ValidationResult,
} from "../../src/core/types";

export interface SubSheetVisualHooks {
  /** Fired on every quarter-note tick during Tone.js Transport playback. barIdx: 1..8, beatIdx: 1..4 */
  onBeat(barIdx: number, beatIdx: 1 | 2 | 3 | 4): void;

  /** Fired when playback or editor focus crosses beat 1 or beat 3 inside a bar. */
  onHalfBarChange(barIdx: number, half: BarHalf): void;

  /** Fired when the user toggles Single vs Split (½ + ½) on the active target bar. */
  onToggleSplit(mode: SubmissionMode): void;

  /** Fired when toggling between original chart harmony and player substitution. */
  onAbSwitch(mode: "vanilla" | "sub"): void;

  /** Fired immediately after Step 3 validator evaluates the current draft submission. */
  onValidate(result: ValidationResult, submission: BarSubmission): void;

  /** Fired on LOCK SUB when a legal submission is classified and scored. */
  onMoveStamp(classification: MoveClassification, breakdown: RoundScoreBreakdown): void;

  /** Fired when Round 5 locks and the 5-round session summary opens. */
  onSessionComplete(result: DailySessionResult): void;
}
```

### Hook Contract Notes
- `onBeat(barIdx, beatIdx)` MUST remain idempotent and zero-allocation so Tone.js `Transport.scheduleRepeat` callbacks never drop frames.
- `onValidate(result, submission)` clears previous clash states whenever `result.legal === true`.
- `onMoveStamp` receives the exact `RoundScoreBreakdown` and triggers the `420ms` ink-stamp slam followed by `520ms` 3-bar score fill.
- `onSessionComplete` unlocks the Session Finale view and pre-populates `SharePayload` + `ReharmLabDeepLinkPayload`.
