/**
 * SUB SHEET: core contracts (Step 1, locked).
 *
 * Zero dependencies, types and constants only. The rules these types carry live in
 * docs/STEP1_SPEC.md; the engine (Step 3) implements them as pure, deterministic functions.
 *
 * Alignment with Reharm Lab (packages/theory-core/src/types.ts):
 *   PitchName, TimePos (1-based bar and beat), Quality and the ChordEvent shape are the same,
 *   so a SUB SHEET chart converts to a Lab `Tune` without re-spelling anything.
 * Alignment with REHARM (IO_GAMES/Reharm/src/types.ts): MelodyNote carries what its legality engine
 * needs (strong vs passing); the pitch maths (mod12, clashFor, colorPoints) is copied, not re-invented.
 */

// ---------------------------------------------------------------------------
// Pitch and chord vocabulary (Lab-compatible)
// ---------------------------------------------------------------------------

/** Spelled pitch class, e.g. "Bb", "F#". Spelling is kept for display; every rule compares pitch classes. */
export type PitchName = string;

/** Spelled pitch with octave, Lab's NoteEvent format. Octave 4 contains middle C: "C4" = MIDI 60. */
export type SpelledPitch = string;

/** Lab's `Quality`, verbatim. */
export type ChordQuality =
  | "maj" | "m" | "maj7" | "6" | "7" | "m7" | "m6" | "mMaj7"
  | "m7b5" | "dim7" | "7sus4" | "aug" | "maj7#5";

export type ChordExtension = "9" | "11" | "13";
export type ChordAlteration = "b9" | "#9" | "#11" | "b13" | "#5" | "b5";

/** One chord. `symbol` is the canonical display and share-card spelling; the other fields are the structure. */
export interface Chord {
  root: PitchName;
  quality: ChordQuality;
  /** Natural extensions, e.g. ["9"]. */
  extensions: ChordExtension[];
  /** Altered tones, e.g. ["b9", "#11"]. */
  alterations: ChordAlteration[];
  /** Slash bass, when it is not the root. */
  bass?: PitchName;
  /** "Db7#11", "Cmaj7/E". Must round-trip through the chord parser (Step 3). */
  symbol: string;
}

export interface KeyInfo {
  tonic: PitchName;
  /** v1 daily charts are all major; the type keeps minor open for later. */
  mode: "major" | "minor";
}

// ---------------------------------------------------------------------------
// Chart, melody, rounds
// ---------------------------------------------------------------------------

/**
 * A melody note. `bar` and `beat` are 1-based like Lab's TimePos; beat may be fractional (2.5 = the "and" of 2).
 * `weight` is authored with the chart and checked by the validator (docs §2.2):
 *   "strong"  = accented, or at least one beat long, or on a half-bar boundary (beat 1 or 3) in a split;
 *   "passing" = everything else; free, except as stated for half-bar boundaries.
 */
export interface MelodyNote {
  id: string;
  bar: number;
  beat: number;
  pitch: SpelledPitch;
  durationBeats: number;
  weight: "strong" | "passing";
}

/** One original chord per bar (v1 charts are whole-bar). */
export interface ChartBar {
  bar: number;
  chord: Chord;
}

export interface LeadSheetChart {
  schema: 1;
  /** Stable id, also the Lab tune id for the deep link: "subsheet-0001". */
  chartId: string;
  title: string;
  key: KeyInfo;
  meter: [4, 4];
  /** Quarter-note bpm. */
  tempo: number;
  bars: ChartBar[];
  melody: MelodyNote[];
  /** Same meaning as Lab's `Tune.rights`: only original melodies ship. */
  rights: { kind: "original"; holder: string; year: number };
}

/** Which move families a round is themed around. Shown as a hint only; any move may still score. */
export type RoundSlot = "tonic" | "predominant" | "dominant" | "modal" | "boss";
export type SubmissionMode = "single" | "split";

export interface SubSheetRound {
  /** 1 to 5. */
  index: 1 | 2 | 3 | 4 | 5;
  slot: RoundSlot;
  /** "R1 Tonic Sub". */
  label: string;
  /** 1-based bar in the chart. */
  targetBar: number;
  /** R1 to R4 accept both; R5 (boss) accepts only "split". */
  allowedModes: SubmissionMode[];
  /** Neighbours are ALWAYS the original chart chords, never the player's earlier picks (rounds are independent). */
  prevChord: Chord | null;
  originalChord: Chord;
  nextChord: Chord;
  /** Hint chips on the round card; they never change scoring. */
  featuredMoves: MoveId[];
}

export interface RoundExample {
  submission: BarSubmission;
  expectedMoveId: MoveId | "none";
  expectedTier: MoveTier | "none";
  /** Hand-checked by the Step 1 reference script; the Step 3 engine tests must reproduce these exactly. */
  expected: { rarityBase: number; melodyColorBonus: number; voiceLeadingBonus: number; total: number };
}

/** One day's puzzle: one chart, five rounds. */
export interface DailyPuzzle {
  schema: 1;
  /** "SUB SHEET #1". */
  puzzleNumber: number;
  /** Local calendar date, YYYY-MM-DD (the same rule as REHARM's daily hub record). */
  dateKey: string;
  chart: LeadSheetChart;
  rounds: [SubSheetRound, SubSheetRound, SubSheetRound, SubSheetRound, SubSheetRound];
  /** Authoring and test aid only; never shipped to the client in production builds. */
  examples?: Record<1 | 2 | 3 | 4 | 5, RoundExample[]>;
}

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

export const MOVE_IDS = [
  // 1-chord subs
  "relative-sub",
  "dim-v7",
  "modal-interchange",
  "secondary-dominant",
  "chromatic-mediant",
  "tritone-sub",
  "altered-color",
  // 2-chord bar splits (beats 1-2 | beats 3-4)
  "ii-v-split",
  "backdoor-dominant",
  "dim-passing-split",
  "tritone-ii-v",
  "coltrane-pivot",
] as const;
export type MoveId = (typeof MOVE_IDS)[number];

/** Krillion rarity tiers. */
export type MoveTier = "common" | "smooth" | "spicy" | "master";

/** Inclusive base-point range of each tier. Every move's `basePoints` must sit inside its tier's range. */
export const TIER_POINT_RANGE: Readonly<Record<MoveTier, readonly [number, number]>> = {
  common: [20, 35],
  smooth: [40, 60],
  spicy: [65, 84],
  master: [85, 100],
};

/** Reharm Lab's bridge slugs (apps/web/src/deepLink.ts BRIDGE_MOVES). */
export type LabBridgeSlug =
  | "tritone-sub" | "backdoor-dominant" | "modal-interchange" | "chromatic-mediant"
  | "secondary-ii-v" | "upper-structure" | "diminished-pivot" | "lydian-sharp4";
/** Slugs SUB SHEET needs that Lab does not have yet (Lab change L3 in the spec). */
export type PendingLabSlug = "secondary-dominant" | "coltrane-changes";

/** Static facts about one move (the table lives in docs/STEP1_SPEC.md §1 and moves.ts in Step 3). */
export interface MoveDefinition {
  moveId: MoveId;
  label: string;
  mode: SubmissionMode;
  tier: MoveTier;
  basePoints: number;
  /** One sentence, shown on reveal. */
  explanation: string;
  /** Lower wins when a submission matches several moves. 1 to 12, unique. */
  priority: number;
  /** Where "Learn this in Reharm Lab" goes. null = no Lab page for it (diatonic moves). */
  labSlug: LabBridgeSlug | PendingLabSlug | null;
}

// ---------------------------------------------------------------------------
// Submission and validation
// ---------------------------------------------------------------------------

export type BarSubmission =
  | { mode: "single"; chord: Chord }
  | { mode: "split"; firstHalf: Chord; secondHalf: Chord };

/** Which part of the bar a note or a chord belongs to. */
export type BarHalf = "whole" | "first" | "second";

export type ClashKind = "minor-9th" | "cross-relation" | "unresolved-b9" | "sustain-across-split";
export type RejectReason = ClashKind | "unchanged" | "identical-halves" | "mode-not-allowed" | "unparseable-chord";

export type ValidationResult =
  | { legal: true; checkedNotes: number }
  | {
      legal: false;
      reason: RejectReason;
      half: BarHalf;
      /** The melody note that rubs, when the reason is a clash. */
      offending?: { noteId: string; bar: number; beat: number; pitch: SpelledPitch; against: PitchName; chordSymbol: string };
      /** One plain sentence for the clash toast. */
      message: string;
    };

// ---------------------------------------------------------------------------
// Classification and scoring
// ---------------------------------------------------------------------------

export interface MoveClassification {
  /** "none" = legal but no named move: scores 0 base. */
  moveId: MoveId | "none";
  tier: MoveTier | "none";
  label: string;
  /** Shown on reveal. */
  explanation: string;
  /**
   * Pitch classes (spelled flat by default) of the original function's 3rd and 7th that the submission
   * keeps. For tritone-sub, tritone-ii-v and dim-v7 the reference is the implied dominant (N.root + 7).
   */
  guideTonesShared: PitchName[];
  /** Other moves the submission also matched, in priority order (diagnostics; never scored). */
  alsoMatched: MoveId[];
}

export interface MelodyHighlight {
  noteId: string;
  pitch: SpelledPitch;
  chordSymbol: string;
  /** "3rd", "7th", "9th", "#11", "b9" ... */
  role: string;
  points: number;
}

export interface RoundScoreBreakdown {
  round: 1 | 2 | 3 | 4 | 5;
  classification: MoveClassification;
  /** The move's `basePoints`; 0 for "none". */
  rarityBase: number;
  /** 0 to 10. */
  melodyColorBonus: number;
  /** 0 to 10 (widened from 0 to 5 in Step 3). */
  voiceLeadingBonus: number;
  /** min(100, rarityBase + melodyColorBonus + voiceLeadingBonus). */
  total: number;
  /** True when the raw sum was above 100. */
  clamped: boolean;
  /** Strong notes that earned colour, best first (reveal copy). */
  highlights: MelodyHighlight[];
  /** Bass pitch classes, e.g. ["Db", "C"]. */
  bassPath: PitchName[];
}

export interface RoundResult {
  round: 1 | 2 | 3 | 4 | 5;
  submission: BarSubmission;
  score: RoundScoreBreakdown;
}

export interface DailySessionResult {
  puzzleNumber: number;
  dateKey: string;
  rounds: RoundResult[];
  /** Sum of the five round totals, 0 to 500. */
  total: number;
  bestRound: 1 | 2 | 3 | 4 | 5;
  /** Distinct named moves the player landed, for the unlock shelf. */
  moveIds: MoveId[];
  completedAt: number;
}

export interface SharePayload {
  puzzleNumber: number;
  url: string;
  /** "SUB SHEET #1  412/500" plus a one-line emoji grid, one cell per round tier. */
  emojiCardText: string;
  total: number;
  roundTiers: [MoveTier | "none", MoveTier | "none", MoveTier | "none", MoveTier | "none", MoveTier | "none"];
  moveIds: MoveId[];
}

// ---------------------------------------------------------------------------
// Reharm Lab bridge
// ---------------------------------------------------------------------------

/**
 * "Open Today's Chart in Reharm Lab". NOT a URL hash: Lab links are query strings
 * (apps/web/src/deepLink.ts writeDeepLink), e.g.
 *   https://itailiors.github.io/reharm-lab/?tune=subsheet-0001&key=C&level=3&move=tritone-sub&tempo=96&play=1&from=subsheet
 * Field names and meanings match Lab's `DeepLink`; `from` extends Lab's `BridgeSource` (Lab change L1).
 */
export interface ReharmLabDeepLinkPayload {
  /** Lab library tune id. SUB SHEET charts must exist in Lab's bundled tunes (Lab change L2). */
  tune: string;
  /** Tonic to play it in, spelled as given ("Bb", "F#"). */
  key?: string;
  /** Dial level 0 to 4. */
  level?: 0 | 1 | 2 | 3 | 4;
  /**
   * A bridge slug (opens that Coach concept) or a Lab positional move id (`ruleId@bar.beat`).
   * Slugs are lowercase words joined by hyphens, never containing "." or "@".
   */
  move?: LabBridgeSlug | PendingLabSlug | string;
  /** bpm when it is not the chart's own (Lab accepts 40 to 320). */
  tempo?: number;
  /** Offer to start the band on arrival. */
  play?: boolean;
  from: "subsheet";
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const ROUND_COUNT = 5;
export const MAX_ROUND_POINTS = 100;
export const MAX_SESSION_POINTS = ROUND_COUNT * MAX_ROUND_POINTS;
export const MAX_MELODY_COLOR_BONUS = 10;
/** Widened from 5 to 10 in Step 3 (docs/STEP1_SPEC.md §2.3). */
export const MAX_VOICE_LEADING_BONUS = 10;
