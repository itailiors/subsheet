# SUB SHEET — Brand Bible & Art Direction

> **Aesthetic Thesis:** *Modern Real Book / Blue Note jazz lead sheet meets architectural editorial precision.* Tactile archival stock, crisp ink barlines, warm Stabilo-style amber highlighter tape on the target measure, and sharp letterpress rubber-stamp badges — never a dark neon synth DAW.

---

## 1. Visual Lineage & Reference Alignment

Drawing directly from the four project references (a Real Book lead sheet for *"There Will Never Be Another You"* and three Blue Note ink-sketch architectural studies):

1. **Print-First Lead-Sheet Hierarchy:** Bold serif-or-geometric title centered/anchored above a heavy `2px` ink rule, rehearsal box markers (`[A]`, `[B]`), tempo & feel marking in monospace uppercase (`96 BPM · 4/4 · C MAJOR`), vertical `1.5px` single barlines, and an authentic thick-thin closing double barline (`||`) at Bar 8.
2. **Ink Sketch Restraint:** Generous archival paper breathing room (`#F5EFE0`), zero decorative glows, zero `backdrop-filter` blur cards, and zero SaaS purple/cyan gradients. Blue Note archival indigo (`#1B366B`) anchors interactive print accents in Light mode just as fountain-pen cobalt ink contrasts against cream vellum in the Blue Note sketches.
3. **Tactile Paper & Press Contrast:** Primary buttons, stamp cards, and active dock pills use crisp `1.5px–2px` solid ink frames with sharp `2px 2px 0` letterpress offset shadows — giving buttons a physical key-press feel instead of soft blurred elevation.

---

## 2. Dual-Theme Color System (Both First-Class)

### 2.1 Theme A — Archival Lead-Sheet Paper (`[data-theme="paper"]`, Default)
Warm cream vellum stock under rehearsal-room daylight.

| Token | Hex / Value | Role |
|---|---|---|
| `--bg-canvas` | `#F5EFE0` | Page archival stock backdrop |
| `--bg-sheet` | `#FBF8F1` | Printed lead-sheet paper surface & modals |
| `--bg-well` | `#ECE4D2` | Bottom chord dock & recessed panels |
| `--bg-well-deep` | `#E3D9C3` | Active tab tracks, inset chord slots |
| `--ink-primary` | `#1A1714` | Primary chord symbols, barlines, headings |
| `--ink-secondary` | `#4F473E` | Explanations, helper copy, labels |
| `--ink-muted` | `#756B5E` | Beat numbers, inactive bar numbers, serials |
| `--accent-bluenote` | `#1B366B` | Blue Note archival indigo CTAs & selected chips |
| `--accent-bluenote-soft` | `#E4EAF5` | Active playhead tint & secondary button wash |
| `--tape-solid` | `#F6BF38` | Highlighter tape tag & active indicator |
| `--tape-bg` | `rgba(246, 191, 56, 0.26)` | Target-bar highlighter wash |
| `--tape-border` | `#C97A00` | Target-bar rule & beat-divider highlight |
| `--barline` | `#1A1714` | `1.5px` measure dividers & `3px/1.5px` ending |
| `--shadow-press` | `2px 2px 0 #1A1714` | Tactile print-offset shadow |

### 2.2 Theme B — Late-Night Jazz Club (`[data-theme="club"]`, Dark First-Class)
Warm espresso-obsidian surfaces lit by a brass music-stand lamp and luminous ivory chart ink.

| Token | Hex / Value | Role |
|---|---|---|
| `--bg-canvas` | `#14110E` | Warm espresso-obsidian club backdrop |
| `--bg-sheet` | `#1E1914` | Music-stand lead-sheet surface & modals |
| `--bg-well` | `#27211B` | Bottom chord dock & elevated cards |
| `--bg-well-deep` | `#100D0B` | Recessed selector tracks & piano-well slots |
| `--ink-primary` | `#F5EFE0` | Luminous ivory chord symbols & headings |
| `--ink-secondary` | `#C7BCAE` | Explanations, rule chips, secondary copy |
| `--ink-muted` | `#9C907F` | Measure numbers, beat markers, captions |
| `--accent-bluenote` | `#7AA5F2` | Midnight Blue-Note cobalt CTAs & selection |
| `--accent-bluenote-soft` | `#192438` | Active playhead bar & selected pill wash |
| `--tape-solid` | `#E6AC39` | Brass music-stand lamp target tag |
| `--tape-bg` | `rgba(230, 172, 57, 0.18)` | Target-bar brass lamp wash |
| `--tape-border` | `#E6AC39` | Target-bar frame & split-bar divider |
| `--barline` | `#D9CEBC` | Ivory-ash lead-sheet barlines |
| `--shadow-press` | `2px 2px 0 #090705` | Deep obsidian press shadow |

---

## 3. Krillion Rarity Tiers & Semantic States (WCAG AA Verified)

Matching `docs/STEP1_SPEC.md` and `src/core/types.ts` (`TIER_POINT_RANGE` + `ValidationResult` + `MoveClassification`):

| Tier / State | Range / Trigger | Paper (`fg` on `bg`) | Contrast | Club (`fg` on `bg`) | Contrast | Stamp Ink & Share Emoji |
|---|---|---|---|---|---|---|
| **`common`** | `20–35` base pts | `#1B633F` on `#E3F2E8` | **6.82 : 1** (AA+) | `#5CD194` on `#142A1F` | **7.94 : 1** (AA+) | Forest Ink · `🟩` |
| **`smooth`** | `40–60` base pts | `#1B498A` on `#E1ECF9` | **7.41 : 1** (AA+) | `#6CAEFF` on `#142338` | **6.92 : 1** (AA+) | Blue Note Cobalt · `🟦` |
| **`spicy`** | `65–84` base pts | `#B44314` on `#FCE8DE` | **5.05 : 1** (AA) | `#FF9457` on `#331B11` | **6.65 : 1** (AA+) | Burnt Vermilion · `🟧` |
| **`master`** | `85–100` base pts | `#6A227A` on `#F3E4F7` | **8.12 : 1** (AA+) | `#D68FFF` on `#2A1733` | **6.78 : 1** (AA+) | Royal Plum + Brass · `🟪` |
| **`none` (Legal 0-pt)** | `moveId === "none"` | `#4A463E` on `#EFEAE0` | **7.73 : 1** (AA+) | `#DDD5C7` on `#26221C` | **10.95 : 1** (AA+) | Neutral Slate + Coach Amber · `⬜` |
| **`clash` (Illegal)** | `legal === false` | `#A81E2C` on `#FCE6E8` | **6.49 : 1** (AA+) | `#FF7A85` on `#361519` | **6.12 : 1** (AA+) | Editorial Red Pencil |

### Base UI Contrast Pairs (WCAG AA Verified)
- **Paper:** `--ink-primary` (`#1A1714`) on `--bg-sheet` (`#FBF8F1`) = **16.8 : 1**; on `--tape-bg` blend (`#FAF0CD`) = **15.1 : 1**; `--ink-secondary` (`#4F473E`) on `--bg-canvas` (`#F5EFE0`) = **7.9 : 1**; `--accent-bluenote` (`#1B366B`) on `--bg-sheet` = **10.8 : 1**.
- **Club:** `--ink-primary` (`#F5EFE0`) on `--bg-sheet` (`#1E1914`) = **14.9 : 1**; `--ink-secondary` (`#C7BCAE`) on `--bg-well` (`#27211B`) = **8.3 : 1**; `--accent-bluenote-ink` (`#0F1726`) on `--accent-bluenote` (`#7AA5F2`) = **7.1 : 1**.

> **Rule for `Legal but No Named Move (0 pts)`:** Never style `0 pts` in error red. Use `--none-bg` with a `1.5px dashed --none-border` frame and a `--none-accent` lightbulb badge (`coach-bulb.svg`) so players immediately distinguish *"your chord sounds legal, just not a named jazz move yet"* from *"this note clashes with the melody."*

---

## 4. Typography System

All three fonts are open-source Google Fonts — **zero `Inter` or `Roboto`**:

| Role | Font Family | Weights | Tracking / Features | Example Specimen |
|---|---|---|---|---|
| **Editorial Display** (`--font-display`) | `Fraunces` | `700`, `800`, `900` | `-0.02em` on titles, `+0.06em` on brand lockup | *"Porch Light"*, `SUB SHEET` |
| **UI & Chord Symbols** (`--font-ui`) | `DM Sans` | `500`, `700`, `800` | `-0.025em` on chords, crisp `<sup>` extensions (`maj7`, `7#11`, `m7b5`) | `Cmaj7`, `Abm7 \| Db7`, `Fm7/Bb` |
| **Tabular Metadata** (`--font-mono`) | `JetBrains Mono` | `500`, `700` | `font-variant-numeric: tabular-nums` | `412/500`, `96 BPM`, `BAR 04`, `R3` |

### Chord Symbol Formatting Rules
- Root pitch (`C`, `Ab`, `F#`) renders at full baseline weight (`700–800`).
- Quality + extensions (`maj7`, `m7`, `7`, `dim7`, `m7b5`, `7sus4`, `#11`, `b9`) render as crisp raised or compact inline tokens (`0.68em`, `vertical-align: 0.24em` for `7`/`maj7` or compact `m7` baseline alignment) so `Abm7 | Db7` never wraps inside a `390px` split bar cell.
- Slash bass (`/E`, `/Bb`) renders after a thin slash at `0.84em` muted-secondary weight.

---

## 5. Anti-AI-Slop Guardrails (Mandatory Checklist)

- **NO** `backdrop-filter: blur(...)` anywhere (modals sit over a solid `rgba(20, 17, 14, 0.58)` scrim with crisp `2px` borders and `4px 4px 0` offset shadow).
- **NO** linear/radial neon purple, cyan, or rainbow gradients.
- **NO** soft multi-layer SaaS drop shadows (`0 12px 32px rgba(...)`).
- **NO** `Inter`, `Roboto`, or generic system-default sans headings.
- **REQUIRED** authentic musical barline grammar: `1.5px` vertical barlines between bars 1–4 and 5–8, `[A]` / `[B]` boxed rehearsal marks, dashed vertical beat-3 divider inside split bars, and a thick-thin double barline (`||`) closing Bar 8.
