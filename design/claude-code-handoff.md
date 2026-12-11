# SUB SHEET — Claude Code Handoff Contract

> **Purpose:** Map every visual component, CSS token, SVG/PNG asset, state transition, and motion hook directly onto `src/core/types.ts` and `docs/STEP1_SPEC.md` so Step 3 (engine + tests) and Step 4 (Tone.js audio + app shell) integrate with zero design drift.

---

## 1. Component-to-TypeScript Interface Mapping (`src/core/types.ts`)

| Visual Component | Source Contract (`src/core/types.ts`) | Required Visual Behavior |
|---|---|---|
| **Cover / Audio Unlock Gate** | `DailyPuzzle` (`puzzleNumber`, `dateKey`, `chart.title`, `chart.key`, `chart.tempo`) | Displays `SUB SHEET #<puzzleNumber>`, `"<title>"`, `<tonic> <mode>`, `<tempo> BPM`, `5 Bars`. Single `▶ Play Chart` CTA unlocks Tone.js/Web Audio `AudioContext`. |
| **Chart Header & Round Pips** | `DailyPuzzle.rounds` (`SubSheetRound[]`), `DailySessionResult.total` (`0–500`) | Displays 5 pips (`R1`–`R5`). Locked pips color-coded via `MoveTier \| "none"`. Score uses `font-variant-numeric: tabular-nums`. |
| **2×4 Lead-Sheet Grid** | `LeadSheetChart.bars` (`ChartBar[]`, 8 bars) | 2 rows × 4 columns (`[A]` bars 1–4, `[B]` bars 5–8), crisp `1.5px` barlines, thick-thin closing `\|\|` on bar 8. |
| **Target Bar Spotlight & Resolution Arrow** | `SubSheetRound` (`targetBar`, `originalChord`, `nextChord`, `allowedModes`) | Amber highlighter tape border on `targetBar`, `──▶ <nextChord.symbol>` arrow on right barline. `allowedModes` locks `Single` tab when `["split"]` (R5). |
| **Melody Contour Rail** | `MelodyNote[]` filtered by `bar === round.targetBar` | Solid filled pills for `weight === "strong"`, hollow outlined pills for `weight === "passing"`, ordered by `beat` (`1..4.5`). |
| **Half-Bar Split Editor** | `BarSubmission` (`mode: "single"` vs `"split"`, `firstHalf`, `secondHalf`), `BarHalf` | Toggle sets `mode`. In `"split"`, taps on `Beats 1–2` / `Beats 3–4` set active `BarHalf` (`"first"` / `"second"`). |
| **2-Tap Chord Input Dock** | `Chord` (`root`, `quality`, `extensions`, `alterations`, `bass`, `symbol`) | Root buttons (`PitchName`), quality pills (`ChordQuality`), optional extensions (`9/11/13`), alterations (`b9/#9/#11/b13/#5/b5`), slash `bass`. |
| **Clash Feedback Banner** | `ValidationResult` (`legal: false`, `reason`, `half`, `offending`, `message`) | Highlights `offending.noteId` melody pill in crimson (`--clash-*`), wobbles pill, shows `message` and `reason` tag (`minor-9th`, `cross-relation`, `unresolved-b9`, `sustain-across-split`, `unchanged`, `identical-halves`, `mode-not-allowed`). |
| **0-pt Neutral Coach Banner** | `MoveClassification` (`moveId: "none"`, `tier: "none"`), `SubSheetRound.featuredMoves` | Neutral stone + dashed border (`--none-*`, **never error red**), displays `0 pts` + coaching tip + clickable `featuredMoves` hint chips. |
| **Move Stamp Reveal & Score Breakdown** | `MoveClassification`, `RoundScoreBreakdown` (`rarityBase`, `melodyColorBonus`, `voiceLeadingBonus`, `total`, `highlights`, `bassPath`) | Loads stamp asset by `classification.moveId`, slams stamp (`420ms`), renders `explanation`, animates 3 bars (`rarityBase`, `melodyColorBonus`, `voiceLeadingBonus`), renders `highlights` chips and `bassPath` arrows, plus `guideTonesShared`. |
| **Session Finale** | `DailySessionResult` (`rounds`, `total`, `bestRound`, `moveIds`), `MAX_SESSION_POINTS` (`500`) | Recap of all 5 bars, `Vanilla` vs `Full Reharmed` toggle, earned stamp shelf (`moveIds`), `"Remix in Reharm Lab ->"` CTA. |
| **Reharm Lab Bridge CTA** | `ReharmLabDeepLinkPayload` (`tune`, `key`, `level`, `move`, `tempo`, `play`, `from: "subsheet"`) | Serializes query string per `STEP1_SPEC.md §3 & §5`. Note: until Lab changes `L1–L3` ship, degrade `from` to `"reharm"` and omit pending slugs (`secondary-dominant`, `coltrane-changes`) if Lab doesn't accept them yet, or map cleanly per `STEP1_SPEC.md §5`. |
| **Viral Share Modal** | `SharePayload` (`puzzleNumber`, `emojiCardText`, `total`, `roundTiers`, `moveIds`) | Renders `SUB SHEET #<N>  <total>/500` + `⬜/🟩/🟦/🟧/🟪` row (`½` marker for split rounds) and copies `emojiCardText` to clipboard. |

---

## 2. Complete 12-Slug Asset Lookup (`MOVE_IDS` Exact Match)

Every single `MoveId` in `src/core/types.ts` has **both** a crisp vector SVG and a 512×512 PNG stamp in `assets/badges/`:

| Exact `MoveId` | Tier | Token Prefix | Vector SVG Path | Raster PNG Path (512×512) | PNG Origin |
|---|---|---|---|---|---|
| `relative-sub` | `common` | `--tier-common-*` | `assets/badges/relative-sub.svg` | `assets/badges/relative-sub.png` | `image-generator` |
| `secondary-dominant` | `common` | `--tier-common-*` | `assets/badges/secondary-dominant.svg` | `assets/badges/secondary-dominant.png` | `image-generator` |
| `ii-v-split` | `common` | `--tier-common-*` | `assets/badges/ii-v-split.svg` | `assets/badges/ii-v-split.png` | `image-generator` |
| `altered-color` | `smooth` | `--tier-smooth-*` | `assets/badges/altered-color.svg` | `assets/badges/altered-color.png` | `image-generator` |
| `modal-interchange` | `smooth` | `--tier-smooth-*` | `assets/badges/modal-interchange.svg` | `assets/badges/modal-interchange.png` | Chrome-rasterized parity SVG |
| `dim-passing-split` | `smooth` | `--tier-smooth-*` | `assets/badges/dim-passing-split.svg` | `assets/badges/dim-passing-split.png` | `image-generator` |
| `dim-v7` | `smooth` | `--tier-smooth-*` | `assets/badges/dim-v7.svg` | `assets/badges/dim-v7.png` | `image-generator` |
| `tritone-sub` | `spicy` | `--tier-spicy-*` | `assets/badges/tritone-sub.svg` | `assets/badges/tritone-sub.png` | Chrome-rasterized parity SVG |
| `chromatic-mediant` | `spicy` | `--tier-spicy-*` | `assets/badges/chromatic-mediant.svg` | `assets/badges/chromatic-mediant.png` | `image-generator` |
| `backdoor-dominant` | `spicy` | `--tier-spicy-*` | `assets/badges/backdoor-dominant.svg` | `assets/badges/backdoor-dominant.png` | `image-generator` |
| `tritone-ii-v` | `master` | `--tier-master-*` | `assets/badges/tritone-ii-v.svg` | `assets/badges/tritone-ii-v.png` | Chrome-rasterized parity SVG |
| `coltrane-pivot` | `master` | `--tier-master-*` | `assets/badges/coltrane-pivot.svg` | `assets/badges/coltrane-pivot.png` | `image-generator` |

> **Recommendation for Dark (`club`) Theme:** In Light (`paper`) theme, `.png` stamps blend seamlessly on `#F5EFE0` cream stock (`mix-blend-mode: multiply` on `--bg-sheet`). In Dark (`club`) theme, prefer rendering the `.svg` stamp with `fill/stroke` mapped to `--tier-*-fg` or framing `.png` inside a crisp `2px` archival cream medallion (`#F5EFE0` circular/notched sticker with `2px 2px 0 #090705` shadow) so vintage cream-paper ink stamps look like authentic physical stickers pinned to the dark music stand!

### Brand & UI Icon Assets
- **Brand:** `assets/brand/logo.svg`, `assets/brand/favicon.svg`, `assets/brand/apple-touch-icon.png` (512×512), `assets/brand/og-image.png` (1200×630)
- **Icons (`assets/icons/*.svg`):** `play`, `pause`, `ab-vanilla-sub`, `split-bar`, `single-bar`, `resolution-arrow`, `reharm-lab-bridge`, `clash-alert`, `coach-bulb`, `book-moves`, `sound-on`, `sound-muted`, `share`, `stats`, `help`, `theme-paper`, `theme-club`, `paper-grain`

---

## 3. CSS Token & Theme Integration

1. Import `design/tokens.css` at app entry (`main.tsx` / `index.html`).
2. Control theme via `<html data-theme="paper">` (default) or `<html data-theme="club">` persisted under user preferences.
3. Use `TIER_POINT_RANGE` + `MoveTier` to select CSS classes:
   - `.tier-common` -> `--tier-common-fg / --tier-common-bg / --tier-common-border`
   - `.tier-smooth` -> `--tier-smooth-fg / --tier-smooth-bg / --tier-smooth-border`
   - `.tier-spicy` -> `--tier-spicy-fg / --tier-spicy-bg / --tier-spicy-border`
   - `.tier-master` -> `--tier-master-fg / --tier-master-bg / --tier-master-border`
   - `.tier-none` -> `--none-fg / --none-bg / --none-border`

---

## 4. Step 3 & Step 4 Integration Checklist

- [ ] Wire `validateSubmission(round, submission, chart.melody)` -> `hooks.onValidate(result, submission)`
- [ ] Wire `classifyAndScore(round, submission, chart.melody)` -> `hooks.onMoveStamp(classification, breakdown)`
- [ ] Wire Tone.js `Transport` quarter-note callback -> `hooks.onBeat(barIdx, beatIdx)` & `hooks.onHalfBarChange(barIdx, half)`
- [ ] Wire `AudioContext.resume()` directly inside the Cover Gate `▶ Play Chart` click handler for iOS Safari audio unlock
- [ ] Wire `ReharmLabDeepLinkPayload` builder with `STEP1_SPEC.md §5` fallback (`from=reharm` until Lab L1–L3 deploy)
- [ ] Preserve `>= 44px` hit targets on all chord buttons, mode switches, and header icon buttons
