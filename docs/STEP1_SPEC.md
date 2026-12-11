# SUB SHEET: Step 1 spec (taxonomy, rules, contracts)

Status: **locked for Step 2 (Antigravity UI/UX) and Step 3 (engine + tests)**. Types: [`src/core/types.ts`](../src/core/types.ts). Full sample puzzle: [`docs/sample-puzzle-1.json`](sample-puzzle-1.json) (embedded in §4). The Step 3 engine (`src/core`) implements these rules; its output for the 15 sample examples is what §4 lists and `tests/sample.test.ts` asserts. The Step 1 reference implementation ([`docs/reference/step1-reference.ts`](reference/step1-reference.ts)) predates the widened voice-leading bonus (§2.3): its moves, tiers, rarity and colour numbers still match, its voice-leading numbers do not.

## 0. What the inspection of Reharm and Reharm Lab found

Read: `IO_GAMES/Reharm/src` (types, theory/*, share/*, ui/labChip) and Lab's `apps/web/src/deepLink.ts`, `packages/theory-core` (types, rule ids).

| Question | Finding | Consequence |
|---|---|---|
| How are chords stored? | REHARM: `ChordInput {root: flat NoteName, quality (10 palette values), symbol}` plus an internal `Chord` (numeric root, `ChordType` with ~45 suffixes and interval arrays, `parseChord`). Lab: `ChordEvent {root: spelled, quality (13), extensions[], alterations[], bass}`. | SUB SHEET's `Chord` is the Lab shape (spelling kept, structure explicit) plus a canonical `symbol`. The engine converts via `symbol` into REHARM's `Chord` for the copied theory code. |
| Melodies? | REHARM `MelodyNote {midi, barIndex 0-3, startBeat 0-based, durationBeats, isAccent}`; legality checks only "accented or at least 1 beat" notes (`isCheckedNote`). Lab `NoteEvent {at: {bar, beat} 1-based, beats, pitch "Bb4"}`. | SUB SHEET `MelodyNote` is Lab-style (1-based, spelled pitch) with an authored `weight` that encodes the same strong/passing rule. |
| Move ids, badges, scoring? | REHARM `BadgeId`: `tritone-sub`, `backdoor-dominant`, `modal-borrow`, `chromatic-mediant`, … Lab bridge slugs (`BRIDGE_MOVES`): `tritone-sub`, `backdoor-dominant`, `modal-interchange`, `chromatic-mediant`, `secondary-ii-v`, `upper-structure`, `diminished-pivot`, `lydian-sharp4`. REHARM scores a whole 4-bar loop (rarity 50 + melody colour 25 + bass flow 25) with four Spice tiers. | SUB SHEET move ids reuse the Lab slugs wherever the concept is the same (4 exact: `tritone-sub`, `backdoor-dominant`, `modal-interchange`, `chromatic-mediant`; the rest map through `labSlug`). Tiers and base points are new (Krillion), because REHARM's tiers grade a loop, not a bar. |
| **The deep link** | **It is not a URL hash.** Lab links are query strings: `?tune=&key=&level=&move=&pick=&keep=&tempo=&play=`, plus the bridge params `?move=<slug>&from=reharm\|reharm-daily&mode=changes` (`deepLink.ts`). The `#42:CMaj7.AbMaj7.Db7s11.CMaj9` fragment is REHARM's own friend-share format (`share/codec.ts`), a different thing. | `ReharmLabDeepLinkPayload` is a query payload. `tune` must be an id in Lab's library and `from` only accepts two values today, so three small Lab changes are needed (§5). |

Deliberate divergences from REHARM (so nobody "fixes" them):

1. **Single `bVII7 → I` is Modal Interchange here**, not Backdoor Dominant (REHARM badges it Deep). In SUB SHEET Backdoor is the two-chord `iv7 | bVII7` cadence only (it is also what Lab's `modal.backdoorTwoFive` teaches).
2. **A dominant `b9` in the melody is legal only if that dominant resolves** (down a fifth or down a half step). REHARM allows `b9`, `#9`, `b13` on any dominant.
3. **No-move bars score 0.** REHARM gives a floor of 6 rarity points for "no named device"; a daily game that scores a copy-paste of the original would be farmable.
4. Spelling is kept (Lab style); REHARM normalises to flats. Rules compare pitch classes, so `C#7` and `Db7` are the same move.

## 1. The 12 lead-sheet moves

### 1.1 Notation and shared definitions

- `T` tonic pitch class; all intervals are pitch-class distances mod 12; `up(A, B) = (root(B) − root(A)) mod 12`.
- `O` the original chord of the target bar, `N` the next original chord (never the player's pick), `X` a single submission, `F`/`S` the first/second half of a split.
- Quality families: **maj** = `maj, maj7, 6`; **min** = `m, m7, m6`; **hd** = `m7b5`; **dom** = `7` (any extensions/alterations; `7sus4` is *not* dom because it has no 3rd); **dim** = `dim7`.
- `diatonic(X)`: root, 3rd, 5th and 7th are all in the major scale of `T`.
- `V(N)` = the dominant a fifth above `N` (`root(N)+7`). Its guide tones are its 3rd (`root+4`) and 7th (`root+10`).
- Detection reads **structure** (root + quality family), never the symbol text. Extensions and alterations never change detection except for `altered-color`. A submission is classified only after it passes melody legality (§2.2).
- v1 daily charts are major-key only; the minor-key mirror (borrowing from the parallel major) is out of scope. The minor-flavoured and modal archetypes (iv, bVII, bVI) are all judged inside a major frame: every chart is authored in a major key and the borrowed set below is relative to that tonic.

### 1.2 Move table

| `moveId` | Label | Mode | Tier | Base | Priority | Lab slug |
|---|---|---|---|---|---|---|
| `relative-sub` | Relative / Diatonic Sub | single | Common | 22 | 12 | none |
| `secondary-dominant` | Secondary Dominant | single | Common | 32 | 9 | `secondary-dominant`* |
| `ii-v-split` | ii–V Split | split | Common | 30 | 5 | `secondary-ii-v` |
| `altered-color` | Altered / Upper-Structure Color | single | Smooth | 44 | 11 | `upper-structure` |
| `modal-interchange` | Modal Interchange | single | Smooth | 48 | 10 | `modal-interchange` |
| `dim-passing-split` | Diminished Passing Split | split | Smooth | 54 | 4 | `diminished-pivot` |
| `dim-v7` | Rootless / Diminished V7 | single | Smooth | 58 | 8 | `diminished-pivot` |
| `tritone-sub` | Tritone Sub | single | Spicy | 68 | 7 | `tritone-sub` |
| `chromatic-mediant` | Chromatic Mediant | single | Spicy | 72 | 6 | `chromatic-mediant` |
| `backdoor-dominant` | Backdoor Cadence | split | Spicy | 80 | 3 | `backdoor-dominant` |
| `tritone-ii-v` | Tritone ii–V Interpolation | split | Master | 88 | 2 | `tritone-sub` |
| `coltrane-pivot` | Coltrane Major-3rds Pivot | split | Master | 92 | 1 | `coltrane-changes`* |

\* not in Lab's `BRIDGE_MOVES` yet (Lab change L3). Tier ranges: Common 20–35, Smooth 40–60, Spicy 65–84, Master 85–100; `types.ts` exports `TIER_POINT_RANGE`.

### 1.3 Per move: reveal sentence, detection rule, anti-cheese

Splits are `Beats 1–2 | Beats 3–4`. "Resolves down a fifth" means `up(S, N) = 5`.

**1-chord subs**

1. **`relative-sub`** (Common 22). *"Same job, different chord: a relative minor or major shares three of the four notes and keeps the function."*
   Detect: `O` ∈ maj ∪ min ∪ hd (not dom); `X` ∈ maj ∪ min ∪ hd, `diatonic(X)`, shares ≥ 3 chord tones with `O`; and (`O` maj → `root(X)` ∈ {`root(O)−3`, `root(O)+4`}) or (`O` min/hd → `root(X) = root(O)+3`). Examples: `Cmaj7 → Em7/Am7`, `Dm7 → Fmaj7`, `Fmaj7 → Dm7/Am7`.
   Guard: a dominant `O` is never relative-subbed (that is `dim-v7`).
2. **`secondary-dominant`** (Common 32). *"A dominant a fifth above the next chord, so the bar leans into it as if it were home."*
   Detect: `X` dom; `up(X, N) = 5`; `N` diatonic and **not the tonic** (a V7 into I is the original function, not a secondary). Guard: the same dominant re-voiced is not a new move: `X` is rejected when `O` is itself a dominant on the same root.
3. **`altered-color`** (Smooth 44). *"Same chord, same job, with an altered or upper-structure tension that colours the melody."*
   Detect: `root(X) = root(O)`, `bass(X) = bass(O)`, same family (dom→dom, maj→maj), and `X` carries ≥ 1 of `b9, #9, #11, b13, #5` that `O` does not. Plain `9`/`13` do not count. Guard: legality still applies, so the tension must not clash with the melody.
4. **`modal-interchange`** (Smooth 48). *"A chord borrowed from the parallel minor (iv, bVI, bVII, bIII, iiø) darkens the bar without changing where it goes."*
   Detect: `X` not diatonic and in the borrowed set, as scale-degree offset from `T` + family: iv (5, min), bVI (8, maj), bVII (10, dom or maj), bIII (3, maj), iiø (2, hd). Slot guard: `root(O) ≠ T` (a tonic bar is mediant territory), **except** a dominant `bVII7` (quality `7` only) with `N` = tonic, which is allowed anywhere (so a single `bVII7 → I` is always modal interchange, never backdoor; a `bVIImaj7` over a tonic bar stays mediant territory).
5. **`dim-v7`** (Smooth 58). *"A diminished seventh is a rootless dominant b9: it holds the V's 3rd and 7th and pulls to the next chord."*
   Detect: `X` is dim7 and its pitch classes contain both guide tones of `V(N)` (`root(N)+11` and `root(N)+5`; e.g. `Bdim7` for `V(C)=G7`). Guard: the resolution is read from `N`, so `Bdim7` before `Am7` does not count (it holds `D` but not `G#`, the 3rd of `E7`); `Bdim7` before `Cmaj7`, `C#dim7` before `Dm7` do.
6. **`tritone-sub`** (Spicy 68). *"The dominant a tritone away shares the same 3rd and 7th (swapped) and slides down a half step instead of down a fifth."*
   Detect: `X` dom (quality `7`: real 3rd and minor 7th); `root(X) = root(N)+1` (resolves **down a half step** to `N`); `N` diatonic. Because of that interval `X`'s 3rd/7th are exactly the 7th/3rd of `V(N)`.
   Guards: `Db7` over a bar that goes anywhere else is nothing; `Db7sus4` (no 3rd), `Dbmaj7` and `Db7` that resolve up a half step do not match.
7. **`chromatic-mediant`** (Spicy 72). *"Move the tonic a third to a major chord that shares only one note: a cinematic colour shift."*
   Detect: `root(O) = T` and `O` maj; `X` ∈ maj (never dom); `up(O, X)` ∈ {3, 4, 8, 9} (bIII, III, bVI, VI). Examples over `Cmaj7`: `Ebmaj7`, `Emaj7`, `Abmaj7`, `Amaj7`. Guard: only the tonic bar can be a mediant target; the same chord over `Fmaj7` is `modal-interchange`.

**2-chord bar splits**

8. **`ii-v-split`** (Common 30). *"Insert the ii that sets up your V: two chords in one bar, landing a fifth below."*
   Detect: `F` ∈ min ∪ hd; `S` dom; `up(F, S) = 5`; `up(S, N) = 5` (`S` resolves down a fifth); `N` diatonic. Example: `G7 → Dm7 | G7`.
9. **`dim-passing-split`** (Smooth 54). *"Keep the chord, then step up a half step through a diminished seventh into the next chord."*
   Detect: `root(F) = root(O)` and same family as `O`; `S` dim7 with `root(S) = root(F)+1`; `root(N) = root(S)+1`. Example: `Cmaj7 → Cmaj7 | C#dim7` into `Dm7`.
10. **`backdoor-dominant`** (Spicy 80). *"The backdoor ii–V: iv7 then bVII7 approaches home from a whole step above."*
    Detect: `F` ∈ min ∪ hd; `S` dom; `up(F, S) = 5`; `root(S) = T+10`; `root(N) = T` (resolves **up a whole step** to the tonic). Guard: `Fm7 | Bb7` before anything but the tonic is not a backdoor cadence (it can be a `tritone-ii-v`).
11. **`tritone-ii-v`** (Master 88). *"Replace the V with a ii–V a tritone away; the new dominant slides down a half step."*
    Detect: `F` ∈ min ∪ hd; `S` dom; `up(F, S) = 5`; `root(N) = root(S) − 1`. Example: `G7 → Abm7 | Db7` into `Cmaj7`. Guide tones are those of `V(N)`.
12. **`coltrane-pivot`** (Master 92). *"Drop in a tonic a major third above your target, then its dominant: one stop on Coltrane's major-thirds cycle."*
    Detect: `N` maj; `F` ∈ maj with `root(F) = root(N)+4`; `S` dom with `root(S) = root(N)+7`. Example: `Emaj7 | G7 → Cmaj7` (Lab's `symmetric.coltraneSubstitution`: "V/III – IIImaj7 – V – I").

### 1.4 Tie-break priority

A submission gets **one** classification: the lowest `priority` number among the moves it matches; the rest go to `alsoMatched` (diagnostic, never scored). A **split** can only match split moves and a **single** only single moves; a legal split that matches nothing is `none`.

`coltrane-pivot` (1) › `tritone-ii-v` (2) › `backdoor-dominant` (3) › `dim-passing-split` (4) › `ii-v-split` (5) › `chromatic-mediant` (6) › `tritone-sub` (7) › `dim-v7` (8) › `secondary-dominant` (9) › `modal-interchange` (10) › `altered-color` (11) › `relative-sub` (12).

Principle: split beats single; then higher base wins; then the more specific shape wins. Known overlaps the order resolves: `Abmaj7` over `Cmaj7` (mediant over modal); `Ebm7 | Ab7` before `G7` is `tritone-ii-v` (its second half alone would be a `tritone-sub`); `Fm7 | Bb7` into `Cmaj7` is `backdoor-dominant`, into `Am7` it is `tritone-ii-v`. Detection sets are otherwise disjoint by resolution interval, which is the point of the anti-cheese guards.

### 1.5 No-move rule

Legal but unclassified (`none`) scores **0**, with no colour or voice-leading bonus. Submitting `X` identical to `O` (same structure and bass) is rejected `unchanged`; a split whose halves are identical is rejected `identical-halves`.

## 2. Daily session, legality, scoring

### 2.1 Session

One chart (8 bars, 4/4, major) and five rounds, always in this order. Rounds are independent: `prevChord`/`nextChord` are always the **original** chart chords, never earlier picks, so a round can be solved, shared and replayed in any order.

| Round | Slot | Target bar function | Modes | Featured moves (hint chips only) |
|---|---|---|---|---|
| R1 Tonic Sub | `tonic` | I (`N` = the next chord) | single or split | relative-sub, chromatic-mediant |
| R2 Pre-Dominant Sub | `predominant` | ii or IV, `N` = V | single or split | relative-sub, ii-v-split |
| R3 Dominant Sub | `dominant` | V7, `N` = I | single or split | tritone-sub, dim-v7 |
| R4 Modal/Deceptive Sub | `modal` | a non-tonic diatonic bar (IV in the sample) with a diatonic `N` | single or split | modal-interchange, secondary-dominant |
| R5 Boss Split-Bar Turnaround | `boss` | V7 into I (turnaround bar) | **split only** | ii-v-split, backdoor-dominant, coltrane-pivot |

0–100 per round, **500 max**. "Featured" never changes scoring: any legal named move scores. Chart authoring constraint (checked by `auditChart` and `tests/bank.test.ts`, for every chart in every daily key): every round must have at least **5 distinct legal named substitutions** including at least one Common, one Spicy and one Master, so no round is a dead end.

### 2.2 Melody legality

A submission is **legal** only if no checked melody note clashes with the chord sounding under it. Illegal submissions cannot be locked: the UI shows the reason and the offending note; no score is produced.

**Checked notes (strong-beat vs passing tolerance).** The notes of the target bar with `weight: "strong"` are checked. Authoring rule for `weight`: a note is `strong` if it is accented, lasts ≥ 1 beat, or (in a split) starts on beat 3; otherwise `passing` and **free** (that is the passing-tone tolerance: eighth-note neighbours and approach tones never reject a chord). Only notes shorter than 1 beat and unaccented may be authored `passing`. In a **split**, a note whose onset is exactly beat 3 is always checked, whatever its `weight`.

**Which chord.** Single: `X` for the whole bar. Split: onset before beat 3 → `F`; onset at or after beat 3 → `S`. A checked note that starts in the first half and is still sounding after beat 3 (`beat + durationBeats > 3`) is checked against **both** chords (reason `sustain-across-split` when it is the second chord it clashes with). A note that ends exactly at beat 3 (`beat + durationBeats = 3`) belongs to the first half only; a note that starts exactly on beat 3 belongs to the second half only.

**Clash test** (REHARM's `clashFor`, plus the `b9` guard), for chord `C` and melody pitch class `m`, `rel = (m − root(C)) mod 12`:
1. `m` is a chord tone of `C` (root to 7th, including its alterations and slash bass) → legal.
2. `C` is dom and `rel` is `#9` (3) or `b13` (8) → legal.
3. `C` is dom and `rel` is `b9` (1) → legal **only if `C` resolves**: the chord that follows it (`S` for an `F` dominant, `N` for the last chord) is a fifth below or a half step below (`up(C, next)` = 5 or 11). Otherwise reject `unresolved-b9`. This is the "valid dominant b9 resolution" exception.
4. `rel = 3` against a chord with a major 3rd that is not dom (natural 3 vs `#9`), or `rel = 10` against a chord with a major 7th (b7 vs maj7) → reject `cross-relation`.
5. `m` is a minor 9th (one semitone) above any chord tone → reject `minor-9th`.
6. Otherwise legal (9ths, 11ths, #11, 13ths on their chords).

Consequences worth testing: over `dim7` only chord tones and the notes a whole step above them are legal; `E` over `Fm7` is a `minor-9th` (above `Eb`); `B` over `Bb7` that goes to `Cmaj7` is `unresolved-b9`.

**Authoring test:** the original chart must be legal under its own original chords for every checked note.

### 2.3 Round score (0–100)

```
if illegal            : not scoreable (cannot be locked)
if moveId == none     : total = 0
else total = min(100, rarityBase + melodyColorBonus + voiceLeadingBonus)
```

- **`rarityBase`**: the move's `basePoints` (§1.2).
- **`melodyColorBonus`** (0–10): over the checked notes (de-duplicated: a sustained note counts once, against its onset chord), `p(n) = colorPoints(chord, pitch)`, REHARM's table verbatim: root 0; 5th 1; 3rd 2; minor 3rd 2 (a body tone) or `#9` on a dominant 4; 7th (b7 or maj7) 3; 9th 4 (2.5 if the chord's body has the 2); 11th/4th 2 if body else 3.5; `#11` 5 (2 if body); `b13`/`#5` 4 on a dominant, 2.5 if body, else 3; `b9` 4 on a dominant, else 0; 6th/13th 4 (3 if body). Then `melodyColorBonus = round(10 × min(1, avg(p) / 4.4))`. The `3rd/7th/9th/#11` the brief names are exactly the high-value rows.
- **`voiceLeadingBonus`** (0–10, widened from 0–5 on Itai's decision): the chords in order are `[X, N]` (single) or `[F, S, N]` (split). For each consecutive pair `a → b`: `d` = pitch-class distance of the **bass** notes (slash bass if present, else root), `bassPts = [2.4, 6, 5.8, 4.4, 4, 4.6, 1][d] / 6`; `retention = |pcs(a) ∩ pcs(b)| / min(|pcs(a)|, |pcs(b)|)`; `guide` = mean over the guide tones (3rd and 7th) of `a` of `[1, 0.85, 0.55, 0.25, 0, 0, 0][k]`, where `k` is the distance in semitones from that guide tone to the nearest tone of `b` (so a guide tone that holds or steps counts, a leap does not). `smooth = 0.4·bassPts + 0.2·retention + 0.4·guide`. Then `voiceLeadingBonus = round(10 × clamp((mean(smooth) − 0.62) / 0.22, 0, 1))`. The weights and the 0.62–0.84 window are calibrated so that the legal named moves of the sample puzzle spread over the whole 0–10 range (the old 0–5 version clustered on 2–3). The round total still caps at 100, so the 100-point ceiling is reachable by a strong Master move (`clamped: true` when the raw sum is above 100).
- Rounding is `Math.round` (half up).

Worked example, R1 `Bb7` into `Am7`: checked notes `G5` (13th of `Bb7`: 4) and `E5` (#11: 5) → avg 4.5 → `10 × min(1, 4.5/4.4)` = 10. Bass `Bb → A` is 1 semitone (`bassPts = 1`); `Bb7 {Bb D F Ab}` and `Am7 {A C E G}` share nothing (retention 0); the guide tones are `D` (2 semitones from `C`/`E`: 0.55) and `Ab` (1 from `G`/`A`: 0.85), so `guide = 0.70` and `smooth = 0.4·1 + 0.2·0 + 0.4·0.70 = 0.68` → `10 × (0.68−0.62)/0.22` = 2.7 → 3. Total `68 + 10 + 3 = 81`.

Session total = sum of five round totals (0–500). Share text: `SUB SHEET #N  total/500` plus one cell per round tier (⬜ none, 🟩 common, 🟦 smooth, 🟧 spicy, 🟪 master).

### 2.4 Reharm Lab reuse map

SUB SHEET is a separate app like REHARM: **copy** the pure files, don't depend on Lab's workspace packages (theory-core isn't published). Source: `IO_GAMES/Reharm/src` unless stated.

| Module | Action | Notes |
|---|---|---|
| `theory/pitch.ts` (`mod12`, `parsePitchClass`, `parseMidi`, `pcDistance`) | **Copy as is** | |
| `theory/chords.ts` (`CHORD_TYPES`, `parseChord`, `chordPcs`, `bassPc`, `isDominant`, …) | **Copy as is** | SUB SHEET `Chord` → REHARM `Chord` through `symbol`; Lab quality `maj7` maps through REHARM's `maj7→Maj7` alias. Add a symbol round-trip test. |
| `theory/key.ts` (`makeKey`, `isDiatonic`, `degreeOf`, `borrowedLabel`) | **Copy as is** | `borrowedLabel` backs `modal-interchange`. |
| `theory/legality.ts` (`clashFor`, `isCheckedNote`, `findClashes`) | **Copy, then extend** | Extend for: authored `weight`, half-bar assignment, `sustain-across-split`, and the `b9`-must-resolve guard (a `next` argument). Drop `consonantHint` for v1. |
| `theory/scorer.ts` (`colorPoints`, `intervalRole`, `BASS_STEP_POINTS`) | **Copy the tables; rewrite the totals** | `scoreProgression`, percentile curve, badges and `SpiceTier` are 4-bar-loop concepts: do not copy. Bass flow becomes per-transition (`[F, S, N]`). |
| `theory/analysis.ts` (`devicesForPair`) | **Reference only** | REHARM's predicates are looser (see §0 divergences). The 12 rules in §1.3 are new, written per move with `N`-based resolution checks; keep `DEVICE_PLAIN` wording where it fits the reveal copy. |
| `theory/voicing.ts`, `audio/*` (engine, leads, pianos, samples, patterns) | **Copy for Step 4 (audio)** | Extend `engine.ts` scheduling and `timeline.ts` (`LOOP_BEATS = 16`, bar-level chord changes) to change chord at beat 3 for splits, and to loop the 8-bar chart or one target bar with its neighbours. |
| `puzzles/index.ts` (`mulberry32`, epoch, `puzzleNumberForDate`) | **Copy the date/seed helpers** | SUB SHEET has its own epoch and bank (`subsheet-NNNN`); `bank.json` format (4-bar `PITCH/BEATS` strings) does not carry over. |
| `share/daily.ts` (`DailyRecord`, `localDateKey`, `shouldReplace`) | **Copy, extend** | New key `daily:v1:subsheet`; the hub's `gameId` union needs `"subsheet"` (ReharmLab-Dailys data contract). |
| `share/codec.ts`, `share/storage.ts` | **Extend** | Five rounds instead of four chords, and a split encodes as two symbols; reuse `encodeSymbol`/`decodeSymbol`. New fragment format is a Step 3 decision. |
| `ui/labChip.ts` (`labMoveUrl`) | **Copy, extend** | `labMoveUrl` already builds `?move=<slug>&from=reharm`; SUB SHEET sends `from=subsheet` (L1). |
| Lab `packages/theory-core` `voiceLeading.ts`, `rulesAdvanced.ts` (`symmetric.coltraneSubstitution`) | **Read only** | Source of truth for the Coltrane and backdoor wording; do not import. |

## 3. Contracts

All in [`src/core/types.ts`](../src/core/types.ts) (zero imports, `tsc --strict` clean): `LeadSheetChart`, `SubSheetRound`, `MelodyNote`, `BarSubmission`, `ValidationResult`, `MoveClassification`, `RoundScoreBreakdown`, `DailySessionResult`, `SharePayload`, `ReharmLabDeepLinkPayload`, plus `Chord`, `DailyPuzzle`, `MoveDefinition`, `MoveId`/`MOVE_IDS`, `MoveTier`/`TIER_POINT_RANGE` and the scoring constants.

Lab link built from the payload (query string, `#` in `F#` escaped, `@ . : ,` left readable, exactly Lab's `writeDeepLink`):

```
https://itailiors.github.io/reharm-lab/?tune=subsheet-0001&key=C&level=3&move=tritone-sub&tempo=96&play=1&from=subsheet
```

`move` is a bridge slug taken from the move table's Lab slug column (the move the player landed; absent when none), so the player arrives in the Coach on that concept.

## 4. Sample puzzle: SUB SHEET #1 "Porch Light"

Chart in C major, 96 bpm: `| Cmaj7 | Am7 | Dm7 | G7 | Cmaj7 | Fmaj7 | G7 | Cmaj7 |`, rounds on bars 1, 3, 4, 6, 7. All 15 examples below are legal, classified and scored by the Step 3 engine (voice leading 0–10); the totals are what `tests/sample.test.ts` asserts.

| Round (bar) | Submission | Move | Tier | Base | Colour | Voice | **Total** |
|---|---|---|---|---|---|---|---|
| R1 (bar 1, `Cmaj7` → `Am7`) | `Em7` | relative-sub | Common | 22 | 2 | 4 | **28** |
| | `Bb7` | tritone-sub | Spicy | 68 | 10 | 3 | **81** |
| | `Fm7 \| Bb7` | tritone-ii-v | Master | 88 | 10 | 5 | **100** (103 raw, clamped) |
| R2 (bar 3, `Dm7` → `G7`) | `Fmaj7` | relative-sub | Common | 22 | 4 | 4 | **30** |
| | `Ab7` | tritone-sub | Spicy | 68 | 8 | 5 | **81** |
| | `Ebm7 \| Ab7` | tritone-ii-v | Master | 88 | 8 | 6 | **100** (102 raw, clamped) |
| R3 (bar 4, `G7` → `Cmaj7`) | `Dm7 \| G7` | ii-v-split | Common | 30 | 4 | 7 | **41** |
| | `Db7` | tritone-sub | Spicy | 68 | 7 | 9 | **84** |
| | `Abm7 \| Db7` | tritone-ii-v | Master | 88 | 8 | 8 | **100** (104 raw, clamped) |
| R4 (bar 6, `Fmaj7` → `G7`) | `Dm7` | relative-sub | Common | 22 | 4 | 7 | **33** |
| | `Fm7` | modal-interchange | Smooth | 48 | 4 | 7 | **59** |
| | `Ebm7 \| Ab7` | tritone-ii-v | Master | 88 | 10 | 6 | **100** (104 raw, clamped) |
| R5 (bar 7, `G7` → `Cmaj7`, split only) | `Dm7 \| G7` | ii-v-split | Common | 30 | 6 | 7 | **43** |
| | `Fm7 \| Bb7` | backdoor-dominant | Spicy | 80 | 6 | 5 | **91** |
| | `Emaj7 \| G7` | coltrane-pivot | Master | 92 | 4 | 5 | **100** (101 raw, clamped) |

(R4's middle example is Smooth, not Spicy, because the round is the modal one.) Best-of-examples session: 5 × 100 = 500. Widening the voice-leading bonus means a strong Master move now often reaches the 100 cap; the tier ranges and the Common/Smooth/Spicy totals still separate cleanly.

Also checked, as negative tests for Step 3: R1 `Fm7` (whole bar) → rejected `minor-9th` (`E5` above `Eb`); R3 `Fm7 | Bb7` → rejected `unresolved-b9` (`B4` against `Bb7`, which goes up a whole step to `Cmaj7`); R1 `Cmaj7` → `unchanged`; R1 `Dm7` (legal against the melody, but no named move over `Cmaj7` into `Am7`) → `none`, total 0. Also covered by the anti-cheese guards: `Db7sus4` before `Cmaj7` is not a tritone sub, `Fm7 | Bb7` before `Am7` is `tritone-ii-v`, not backdoor.

Full schema-valid JSON (`DailyPuzzle`, also at `docs/sample-puzzle-1.json`):

```json
{
  "schema": 1,
  "puzzleNumber": 1,
  "dateKey": "2026-12-07",
  "chart": {
    "schema": 1,
    "chartId": "subsheet-0001",
    "title": "Porch Light",
    "key": {
      "tonic": "C",
      "mode": "major"
    },
    "meter": [
      4,
      4
    ],
    "tempo": 96,
    "bars": [
      {
        "bar": 1,
        "chord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"}
      },
      {
        "bar": 2,
        "chord": {"root":"A","quality":"m7","extensions":[],"alterations":[],"symbol":"Am7"}
      },
      {
        "bar": 3,
        "chord": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"}
      },
      {
        "bar": 4,
        "chord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"}
      },
      {
        "bar": 5,
        "chord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"}
      },
      {
        "bar": 6,
        "chord": {"root":"F","quality":"maj7","extensions":[],"alterations":[],"symbol":"Fmaj7"}
      },
      {
        "bar": 7,
        "chord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"}
      },
      {
        "bar": 8,
        "chord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"}
      }
    ],
    "melody": [
      {"id":"b1n1","bar":1,"beat":1,"pitch":"G5","durationBeats":2,"weight":"strong"},
      {"id":"b1n2","bar":1,"beat":3,"pitch":"E5","durationBeats":1,"weight":"strong"},
      {"id":"b1n3","bar":1,"beat":4,"pitch":"D5","durationBeats":0.5,"weight":"passing"},
      {"id":"b1n4","bar":1,"beat":4.5,"pitch":"C5","durationBeats":0.5,"weight":"passing"},
      {"id":"b2n1","bar":2,"beat":1,"pitch":"E5","durationBeats":2,"weight":"strong"},
      {"id":"b2n2","bar":2,"beat":3,"pitch":"C5","durationBeats":1,"weight":"strong"},
      {"id":"b2n3","bar":2,"beat":4,"pitch":"B4","durationBeats":1,"weight":"strong"},
      {"id":"b3n1","bar":3,"beat":1,"pitch":"F5","durationBeats":1.5,"weight":"strong"},
      {"id":"b3n2","bar":3,"beat":2.5,"pitch":"E5","durationBeats":0.5,"weight":"passing"},
      {"id":"b3n3","bar":3,"beat":3,"pitch":"D5","durationBeats":1,"weight":"strong"},
      {"id":"b3n4","bar":3,"beat":4,"pitch":"C5","durationBeats":1,"weight":"strong"},
      {"id":"b4n1","bar":4,"beat":1,"pitch":"F5","durationBeats":2,"weight":"strong"},
      {"id":"b4n2","bar":4,"beat":3,"pitch":"D5","durationBeats":1,"weight":"strong"},
      {"id":"b4n3","bar":4,"beat":4,"pitch":"B4","durationBeats":1,"weight":"strong"},
      {"id":"b5n1","bar":5,"beat":1,"pitch":"E5","durationBeats":1,"weight":"strong"},
      {"id":"b5n2","bar":5,"beat":2,"pitch":"G5","durationBeats":1,"weight":"strong"},
      {"id":"b5n3","bar":5,"beat":3,"pitch":"E5","durationBeats":2,"weight":"strong"},
      {"id":"b6n1","bar":6,"beat":1,"pitch":"C5","durationBeats":2,"weight":"strong"},
      {"id":"b6n2","bar":6,"beat":3,"pitch":"F5","durationBeats":1,"weight":"strong"},
      {"id":"b6n3","bar":6,"beat":4,"pitch":"D5","durationBeats":1,"weight":"strong"},
      {"id":"b7n1","bar":7,"beat":1,"pitch":"B4","durationBeats":2,"weight":"strong"},
      {"id":"b7n2","bar":7,"beat":3,"pitch":"D5","durationBeats":1,"weight":"strong"},
      {"id":"b7n3","bar":7,"beat":4,"pitch":"F5","durationBeats":1,"weight":"strong"},
      {"id":"b8n1","bar":8,"beat":1,"pitch":"C5","durationBeats":4,"weight":"strong"}
    ],
    "rights": {
      "kind": "original",
      "holder": "Itai Lior",
      "year": 2026
    }
  },
  "rounds": [
    {
      "index": 1,
      "slot": "tonic",
      "label": "R1 Tonic Sub",
      "targetBar": 1,
      "allowedModes": [
        "single",
        "split"
      ],
      "prevChord": null,
      "originalChord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"},
      "nextChord": {"root":"A","quality":"m7","extensions":[],"alterations":[],"symbol":"Am7"},
      "featuredMoves": [
        "relative-sub",
        "chromatic-mediant"
      ]
    },
    {
      "index": 2,
      "slot": "predominant",
      "label": "R2 Pre-Dominant Sub",
      "targetBar": 3,
      "allowedModes": [
        "single",
        "split"
      ],
      "prevChord": {"root":"A","quality":"m7","extensions":[],"alterations":[],"symbol":"Am7"},
      "originalChord": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"},
      "nextChord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"},
      "featuredMoves": [
        "relative-sub",
        "ii-v-split"
      ]
    },
    {
      "index": 3,
      "slot": "dominant",
      "label": "R3 Dominant Sub",
      "targetBar": 4,
      "allowedModes": [
        "single",
        "split"
      ],
      "prevChord": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"},
      "originalChord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"},
      "nextChord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"},
      "featuredMoves": [
        "tritone-sub",
        "dim-v7"
      ]
    },
    {
      "index": 4,
      "slot": "modal",
      "label": "R4 Modal/Deceptive Sub",
      "targetBar": 6,
      "allowedModes": [
        "single",
        "split"
      ],
      "prevChord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"},
      "originalChord": {"root":"F","quality":"maj7","extensions":[],"alterations":[],"symbol":"Fmaj7"},
      "nextChord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"},
      "featuredMoves": [
        "modal-interchange",
        "secondary-dominant"
      ]
    },
    {
      "index": 5,
      "slot": "boss",
      "label": "R5 Boss Split-Bar Turnaround",
      "targetBar": 7,
      "allowedModes": [
        "split"
      ],
      "prevChord": {"root":"F","quality":"maj7","extensions":[],"alterations":[],"symbol":"Fmaj7"},
      "originalChord": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"},
      "nextChord": {"root":"C","quality":"maj7","extensions":[],"alterations":[],"symbol":"Cmaj7"},
      "featuredMoves": [
        "ii-v-split",
        "backdoor-dominant",
        "coltrane-pivot"
      ]
    }
  ],
  "examples": {
    "1": [
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"E","quality":"m7","extensions":[],"alterations":[],"symbol":"Em7"}
        },
        "expectedMoveId": "relative-sub",
        "expectedTier": "common",
        "expected": {"rarityBase":22,"melodyColorBonus":2,"voiceLeadingBonus":4,"total":28}
      },
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"Bb","quality":"7","extensions":[],"alterations":[],"symbol":"Bb7"}
        },
        "expectedMoveId": "tritone-sub",
        "expectedTier": "spicy",
        "expected": {"rarityBase":68,"melodyColorBonus":10,"voiceLeadingBonus":3,"total":81}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"F","quality":"m7","extensions":[],"alterations":[],"symbol":"Fm7"},
          "secondHalf": {"root":"Bb","quality":"7","extensions":[],"alterations":[],"symbol":"Bb7"}
        },
        "expectedMoveId": "tritone-ii-v",
        "expectedTier": "master",
        "expected": {"rarityBase":88,"melodyColorBonus":10,"voiceLeadingBonus":5,"total":100}
      }
    ],
    "2": [
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"F","quality":"maj7","extensions":[],"alterations":[],"symbol":"Fmaj7"}
        },
        "expectedMoveId": "relative-sub",
        "expectedTier": "common",
        "expected": {"rarityBase":22,"melodyColorBonus":4,"voiceLeadingBonus":4,"total":30}
      },
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"Ab","quality":"7","extensions":[],"alterations":[],"symbol":"Ab7"}
        },
        "expectedMoveId": "tritone-sub",
        "expectedTier": "spicy",
        "expected": {"rarityBase":68,"melodyColorBonus":8,"voiceLeadingBonus":5,"total":81}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"Eb","quality":"m7","extensions":[],"alterations":[],"symbol":"Ebm7"},
          "secondHalf": {"root":"Ab","quality":"7","extensions":[],"alterations":[],"symbol":"Ab7"}
        },
        "expectedMoveId": "tritone-ii-v",
        "expectedTier": "master",
        "expected": {"rarityBase":88,"melodyColorBonus":8,"voiceLeadingBonus":6,"total":100}
      }
    ],
    "3": [
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"},
          "secondHalf": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"}
        },
        "expectedMoveId": "ii-v-split",
        "expectedTier": "common",
        "expected": {"rarityBase":30,"melodyColorBonus":4,"voiceLeadingBonus":7,"total":41}
      },
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"Db","quality":"7","extensions":[],"alterations":[],"symbol":"Db7"}
        },
        "expectedMoveId": "tritone-sub",
        "expectedTier": "spicy",
        "expected": {"rarityBase":68,"melodyColorBonus":7,"voiceLeadingBonus":9,"total":84}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"Ab","quality":"m7","extensions":[],"alterations":[],"symbol":"Abm7"},
          "secondHalf": {"root":"Db","quality":"7","extensions":[],"alterations":[],"symbol":"Db7"}
        },
        "expectedMoveId": "tritone-ii-v",
        "expectedTier": "master",
        "expected": {"rarityBase":88,"melodyColorBonus":8,"voiceLeadingBonus":8,"total":100}
      }
    ],
    "4": [
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"}
        },
        "expectedMoveId": "relative-sub",
        "expectedTier": "common",
        "expected": {"rarityBase":22,"melodyColorBonus":4,"voiceLeadingBonus":7,"total":33}
      },
      {
        "submission": {
          "mode": "single",
          "chord": {"root":"F","quality":"m7","extensions":[],"alterations":[],"symbol":"Fm7"}
        },
        "expectedMoveId": "modal-interchange",
        "expectedTier": "smooth",
        "expected": {"rarityBase":48,"melodyColorBonus":4,"voiceLeadingBonus":7,"total":59}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"Eb","quality":"m7","extensions":[],"alterations":[],"symbol":"Ebm7"},
          "secondHalf": {"root":"Ab","quality":"7","extensions":[],"alterations":[],"symbol":"Ab7"}
        },
        "expectedMoveId": "tritone-ii-v",
        "expectedTier": "master",
        "expected": {"rarityBase":88,"melodyColorBonus":10,"voiceLeadingBonus":6,"total":100}
      }
    ],
    "5": [
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"D","quality":"m7","extensions":[],"alterations":[],"symbol":"Dm7"},
          "secondHalf": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"}
        },
        "expectedMoveId": "ii-v-split",
        "expectedTier": "common",
        "expected": {"rarityBase":30,"melodyColorBonus":6,"voiceLeadingBonus":7,"total":43}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"F","quality":"m7","extensions":[],"alterations":[],"symbol":"Fm7"},
          "secondHalf": {"root":"Bb","quality":"7","extensions":[],"alterations":[],"symbol":"Bb7"}
        },
        "expectedMoveId": "backdoor-dominant",
        "expectedTier": "spicy",
        "expected": {"rarityBase":80,"melodyColorBonus":6,"voiceLeadingBonus":5,"total":91}
      },
      {
        "submission": {
          "mode": "split",
          "firstHalf": {"root":"E","quality":"maj7","extensions":[],"alterations":[],"symbol":"Emaj7"},
          "secondHalf": {"root":"G","quality":"7","extensions":[],"alterations":[],"symbol":"G7"}
        },
        "expectedMoveId": "coltrane-pivot",
        "expectedTier": "master",
        "expected": {"rarityBase":92,"melodyColorBonus":4,"voiceLeadingBonus":5,"total":100}
      }
    ]
  }
}
```

## 5. Reharm Lab changes this needs (not done: Lab is a separate repo)

- **L1** `deepLink.ts` `BridgeSource` accepts `"subsheet"` (today `readBridgeLink` only accepts `reharm-daily` and `reharm`).
- **L2** Lab bundles each SUB SHEET chart as a tune with id `chartId` (`rights: original`), because `tune` must be a library id (`useShareableLink` waits for `baseTune.id === link.tune`, so an unknown id probably never applies; unverified). Recommended over a `chart=` payload: the daily bank is finite and original, and it needs no new parsing. SubSheet ships a `toLabTune(chart)` converter in Step 3 (types are already Lab-shaped).
- **L3** `BRIDGE_MOVES` gets `secondary-dominant` → `functional.secondaryDominant` and `coltrane-changes` → `symmetric.coltraneSubstitution`.

Until L1 to L3 land, the "Open in Reharm Lab" button degrades to `?move=<existing slug>&from=reharm`, which works today.

## 6. Decisions for Itai

1. **Decided (Itai): bundle the daily charts in Lab (L2).** Each new chart needs a Lab release before its day, so the chart bank is authored ahead of time and shipped to Lab in batches. No `chart=` import link.
2. **Decided (Itai): the voice-leading bonus is widened to 0–10** (§2.3), the round total still capped at 100. Calibrated so legal moves spread over the whole range; Master moves often clamp at 100.
3. **Decided (Itai): single `bVII7 → I` is Smooth Modal Interchange, not Backdoor** (divergence 1). Backdoor is only the two-chord `iv7 | bVII7` split.
