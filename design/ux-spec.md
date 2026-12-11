# SUB SHEET — Mobile-First UX & State Architecture

> **Primary Viewport:** `390×844` (portrait one-thumb mobile first)  
> **Desktop Scale-Up:** `1280×800` (two-column editorial studio layout: Lead Sheet + Feedback on the left, Chord Input Dock on the right)  
> **Tap-Target Floor:** Every interactive control (chord root, quality, bar selector, split toggle, play/A-B buttons, round pips) meets `>= 44px` minimum hit height/width.

---

## 1. Layout Grid & Thumb-Zone Ergonomics

### Mobile (`390×844`) Vertical Budget
1. **Top Chart Header (`56px`):** Compact editorial bar with `SUB SHEET #1` + tune title `"Porch Light"` (`C Maj · 96 BPM`), cumulative score badge (`000/500`), and 4 icon actions (`Theme`, `Audio`, `Book`, `Help/Stats` — `44×44px` hit areas).
2. **Round Strip (`44px`):** Horizontal 5-round progress pips (`R1`–`R5`), each showing round number + colored Krillion tier indicator once locked, plus active round label (`R1 · Tonic Sub`).
3. **2×4 Lead-Sheet Workspace (`~250px`):**
   - Two systems (`[A]` Bars 1–4, `[B]` Bars 5–8), `grid-template-columns: repeat(4, minmax(0, 1fr))` with authentic vertical barlines (`1.5px`) and a thick-thin closing double barline at Bar 8.
   - Above the active target bar: compact **melody-note contour rail** displaying that bar's `MelodyNote[]` pills (solid ink pills for `weight: "strong"`, hollow outlined pills for `weight: "passing"`), plus beat markers (`1 · 2 · 3 · 4`).
   - Inside the active target bar: warm amber highlighter tape wash, subtle resolution arrow (`──▶ nextChord`) on the right edge, and an inline **`Single` | `Split (½ + ½)`** toggle ribbon directly attached to the spotlight bar (`R5` disables `Single` with a crisp `SPLIT ONLY` lock chip).
4. **Live Feedback Slot (`~76–130px`):** Compact inline card directly below the 2×4 chart displaying whichever of the 3 live states is active (Clash alert, 0-pt Neutral Coach tip, or Locked Move Stamp Reveal + expandable `"See Other Moves"` peek).
5. **Bottom Thumb-Zone Chord Input Dock (pinned/ergonomic lower reach, `~270px`):**
   - **Audition & Action Strip:** `▶ Play` / `■ Stop` button, **`Vanilla` | `Your Sub`** A/B toggle, and bold primary **`LOCK SUB`** (or `NEXT ROUND ->` once locked) CTA.
   - **Half-Bar Selector (when `Split` active):** Two `44px`-tall segmented wells (`Beats 1–2` | `Beats 3–4`) showing the current chords (`Fm7` | `Bb7`) so one tap switches which half the keyboard edits.
   - **2-Tap Chord Selector:**
     - **Row 1–2 (Roots `C`–`B`):** Clean 6×2 grid (`44px` tall buttons) supporting enharmonic spelling toggle (`b / #`) or smart flat/sharp keys (`C, Db, D, Eb, E, F / F#, G, Ab, A, Bb, B`).
     - **Row 3 (Qualities):** Horizontal `44px` pill row (`maj7`, `m7`, `7`, `dim7`, `m7b5`, `7sus4`, `6`, `m6`, `+Alt / Slash` drawer).

### Desktop (`1280×800`) Layout
- Centered `1140px` max-width editorial spread with `24px` gutter:
  - **Left Column (`60%`):** Chart Header, Round Progress Strip, expansive 2×4 Lead-Sheet Grid (with generous bar heights and visible melody contour lanes), and Live Feedback / Move Stamp Reveal Card.
  - **Right Column (`40%`):** Sticky Transport & A/B Audition Bar, Active Target Spotlight Inspector (`Original -> Next` context + `Single/Split` mode switch), 2-Tap Chord Input Dock, and Quick Preset/Hint strip.

---

## 2. All 8 Views & States (Aligned to `STEP1_SPEC.md`)

### View 1: First-Visit Chart Cover & Tactile iOS Audio-Unlock Gate
- Styled like opening a fresh Real Book folio cover on `#F5EFE0` / `#1E1914` stock:
  - Top archival stamp: `ISSUE NO. 001 · 2026-12-07`
  - Brand lockup (`assets/brand/logo.svg`)
  - Giant `Fraunces` chart title: **"Porch Light"**
  - Metadata rule: `C MAJOR  ·  4/4  ·  96 BPM  ·  8 BARS  ·  5 SUB ROUNDS`
  - 1-line premise: *"Hear the 8-bar lead sheet, reharmonize five highlighted bars, and earn rare functional moves without clashing with the melody."*
  - Primary CTA (`52px` tall, `2px 2px 0` press shadow): **`▶ Play Chart & Unlock Audio`** (designed to unlock Web Audio / Tone.js `AudioContext` on first user gesture in mobile Safari; also offers a quiet secondary text link `Enter muted`).

### View 2: 8-Bar Lead-Sheet Workspace (2×4 System Layout)
- **System `[A]`** (Bars 1–4) and **System `[B]`** (Bars 5–8) separated by a `14px` staff-system gap.
- Each bar cell shows:
  - Subtle monospace bar index (`01`..`08`) in top-left.
  - Round pip badge (`R1`..`R5`) in top-right for the 5 playable rounds (bars 1, 3, 4, 6, 7 in `"Porch Light"`). Locked rounds display their earned tier dot (`🟩/🟦/🟧/🟪/⬜`).
  - Chord symbol centered (`Cmaj7`, `Am7`, etc.), or split vertically with a dashed `1.5px` line (`Fm7 | Bb7`) when in Split mode.
- **Active Target Bar Spotlight:**
  - Highlighted in amber highlighter tape (`--tape-bg` + `2px solid --tape-border`).
  - **Melody Contour Pills** hover cleanly in a dedicated `34px` rail right above the spotlight bar: e.g. for Bar 1 (`G5` `2b` strong, `E5` `1b` strong, `D5` `½b` passing, `C5` `½b` passing). Hovering/tapping a pill displays its beat (`Beat 1 · Strong`) and highlights its position along the beat-1..4 baseline.
  - **Resolution Arrow (`──▶`):** Positioned cleanly on the right barline edge pointing toward `nextChord` (e.g., `──▶ Am7`), visually reinforcing that substitutions resolve into the *original* next chord.
  - **Inline `Single` vs `Split (½ + ½)` Toggle:** Two crisp `44px`-tall segmented buttons mounted directly on the spotlight footer (`Single Bar` | `Split ½ + ½`). Switching to `Split` splits the bar cell smoothly into `Beats 1–2` and `Beats 3–4` halves. In **R5 Boss Split-Bar Turnaround**, `Single` shows a subtle lock state (`Split Only`) so players cannot submit a 1-chord sub.
- **Live Playhead Sweep:** During playback, a soft Blue Note vertical bar tint (`--playhead-bar`) and crisp `2px` beat cursor (`--playhead-line`) step across bars 1–8 and highlight `Beats 1–2` vs `Beats 3–4` inside split bars.

### View 3: Bottom Thumb-Zone Chord Input Dock
- **Transport & A/B Bar:**
  - `▶ Play` / `■ Stop` (`44px`)
  - **`Vanilla` | `Your Sub`** segmented A/B toggle (`44px`): flipping to `Vanilla` temporarily shows original chart chords across the chart (`Cmaj7`, `Dm7`, `G7`, etc.) with a subtle muted badge; flipping back to `Your Sub` reveals the player's draft/locked chords.
  - **`LOCK SUB`** primary CTA (`44px`, disabled with clear label if unchanged or illegal).
- **2-Tap Chord Selector:**
  - Tap 1: Root note (`C, Db, D, Eb, E, F, F#/Gb, G, Ab, A, Bb, B`).
  - Tap 2: Quality (`maj7`, `m7`, `7`, `dim7`, `m7b5`, `7sus4`, `6`, `m6`, `maj`, `m`, `aug`, `mMaj7`).
  - Optional `+ Tension / Bass` collapsible chip row (`9`, `13`, `b9`, `#9`, `#11`, `b13`, `/Bass`) so beginners stay uncluttered in 2 taps while advanced players can dial `Db7#11` or `Cmaj7/E`.

### View 4: All 3 Live Feedback States (`STEP1_SPEC.md §0 & §2.2`)
1. **Illegal / Melody Clash (`ValidationResult.legal === false`):**
   - Offending melody pill above the target bar turns **editorial crimson** (`--clash-fg` / `--clash-bg`) and runs a horizontal `240ms` pencil wobble.
   - Feedback card uses `--clash-bg` + `1.5px solid --clash-border` with `clash-alert.svg`:
     - Example (`R1 Fm7`): *"Minor-9th clash on Beat 3 — E5 rubs a half step against Eb in Fm7."*
     - Example (`R3 Fm7 | Bb7`): *"Unresolved dominant b9 — B4 over Bb7 needs resolution down a 5th or half step."*
   - `LOCK SUB` remains blocked until fixed (`No score produced`).
2. **Legal Chord, No Named Move (`0 pts` — `moveId === "none"`):**
   - **Never red.** Styled in warm neutral stone (`--none-bg`) with a `1.5px dashed --none-border` border and brass coach bulb (`coach-bulb.svg`):
   - Copy: *"Sounds legal, but no named move (0 pts) — try a Tritone Sub, Backdoor split, or Modal Interchange!"*
   - Displays round featured-move hint chips (e.g. `relative-sub`, `chromatic-mediant`) as subtle learning nudges.
3. **Legal + Named Move Reveal Stamp (`moveId !== "none"`):**
   - Triggers the **Rubber Ink-Stamp Slam** (`420ms` spring) displaying the move's vintage stamp badge (`assets/badges/<moveId>.png` / `.svg`), exact title (`Tritone ii–V Interpolation`), Krillion tier pill (`Master`), and total (`100/100`).
   - **1-Sentence Explanation:** Exact copy from `STEP1_SPEC.md §1.3` (e.g., *"Replace the V with a ii–V a tritone away; the new dominant slides down a half step."*).
   - **3-Part Score Breakdown Bars:**
     - `Move Rarity`: `88 / 92` (tier-colored bar)
     - `Melody Color`: `10 / 10` (highlights which strong melody notes earned tension color, e.g., `G5 (13th)`, `E5 (#11)`)
     - `Voice Leading`: `2 / 5` (displays bass path, e.g., `F → Bb → A`)
   - **Shared Guide Tones Pill:** Lists retained 3rd/7th pitch classes (`guideTonesShared`).

### View 5: Post-Round `"See Other Moves"` Peek
- Immediately available as a crisp accordion toggle (`See Other Moves for Bar X ▾`) inside the locked feedback card.
- Expands smoothly to show 2–3 contrasting scored possibilities for that exact round (e.g., `Smooth` vs `Spicy` vs `Master` from `sample-puzzle-1.json`) with one-tap `Audition` preview so players learn harmonic vocabulary between rounds.

### View 6: 5-Round Session Finale & Reharm Lab Bridge
- Displayed automatically after Round 5 locks (or via the `Summary` button once complete):
  - Header stamp: `SESSION COMPLETE · SUB SHEET #1 · "Porch Light"`
  - Hero tabular score: **`495 / 500`** (or player's actual total) with tier emoji strip (`🟪 🟪 🟪 🟪 🟪`).
  - **All 5 Substituted Bars Recap:** Compact list of R1–R5 showing `Original -> Your Sub`, earned Move Stamp icon, and round score.
  - **`Vanilla Chart` | `Full Reharmed Chart` Playback Toggle:** Plays/previews the full 8-bar chart with all 5 substitutions woven in at once.
  - **Earned Move Stamps Strip:** Highlights distinct `moveIds` unlocked today.
  - **Prominent Reharm Lab Bridge CTA:** **`Remix in Reharm Lab →`** (`reharm-lab-bridge.svg`, Blue Note indigo primary button) outputting/linking the exact `ReharmLabDeepLinkPayload` query string:
    `?tune=subsheet-0001&key=C&level=3&move=coltrane-changes&tempo=96&play=1&from=subsheet` (with graceful note in handoff when `from=reharm` fallback applies).

### View 7: Viral Share Modal
- Clean spoiler-free lead-sheet scorecard card ready for 1-click copy:
  ```text
  🎷 SUB SHEET #1 · "Porch Light" — 495/500
  R1 🟪½ · R2 🟪½ · R3 🟪½ · R4 🟪½ · R5 🟪½
  Moves: Tritone ii–V · Coltrane Pivot
  ```
  *(Uses exact spec tier squares `⬜ 🟩 🟦 🟧 🟪` plus optional `½` split-bar marker; never leaks the chord names.)*
- **`Copy Scorecard`** button transitions cleanly to **`✓ Copied to Clipboard`** for 2s.

### View 8: 15-Second Visual How-to-Play, Move Encyclopedia Drawer & Stats
- **15-Second How-to-Play Modal:** 3 illustrated horizontal/stacked steps with crisp mini barline diagrams:
  1. *Hear the 8-Bar Chart* (playhead + strong vs passing melody pills)
  2. *Swap or Split the Highlighted Bar* (Single chord or `½ + ½` Beat 1–2 | Beat 3–4 split)
  3. *Land Rare Functional Moves* (Common -> Smooth -> Spicy -> Master; legal non-moves score 0)
- **Move Encyclopedia Drawer (All 12 Canonical Moves):**
  - Filterable by tier (`All`, `Common`, `Smooth`, `Spicy`, `Master`) or mode (`Single`, `Split`).
  - Displays all **12 clickable cards** with their vintage stamp art (`assets/badges/<moveId>.png` & `.svg`), base points, mode badge, 1-sentence musical explanation, and canonical example over C major.
- **Stats & Settings Modal:** Played count, current/max daily streak, best score, score tier distribution histogram, plus Theme (`Paper` / `Club`) and Audio preferences.
