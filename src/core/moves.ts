/** The 12 lead-sheet moves (docs/STEP1_SPEC.md §1.2). Static facts only; detection lives in classify.ts. */
import { type MoveDefinition, type MoveId, type MoveTier, TIER_POINT_RANGE } from './types';

export const MOVES: readonly MoveDefinition[] = [
  { moveId: 'relative-sub', label: 'Relative / Diatonic Sub', mode: 'single', tier: 'common', basePoints: 22, priority: 12, labSlug: null,
    explanation: 'Same job, different chord: a relative minor or major shares three of the four notes and keeps the function.' },
  { moveId: 'secondary-dominant', label: 'Secondary Dominant', mode: 'single', tier: 'common', basePoints: 32, priority: 9, labSlug: 'secondary-dominant',
    explanation: 'A dominant a fifth above the next chord, so the bar leans into it as if it were home.' },
  { moveId: 'ii-v-split', label: 'ii–V Split', mode: 'split', tier: 'common', basePoints: 30, priority: 5, labSlug: 'secondary-ii-v',
    explanation: 'Insert the ii that sets up your V: two chords in one bar, landing a fifth below.' },
  { moveId: 'altered-color', label: 'Altered / Upper-Structure Color', mode: 'single', tier: 'smooth', basePoints: 44, priority: 11, labSlug: 'upper-structure',
    explanation: 'Same chord, same job, with an altered or upper-structure tension that colours the melody.' },
  { moveId: 'modal-interchange', label: 'Modal Interchange', mode: 'single', tier: 'smooth', basePoints: 48, priority: 10, labSlug: 'modal-interchange',
    explanation: 'A chord borrowed from the parallel minor (iv, bVI, bVII, bIII, iiø) darkens the bar without changing where it goes.' },
  { moveId: 'dim-passing-split', label: 'Diminished Passing Split', mode: 'split', tier: 'smooth', basePoints: 54, priority: 4, labSlug: 'diminished-pivot',
    explanation: 'Keep the chord, then step up a half step through a diminished seventh into the next chord.' },
  { moveId: 'dim-v7', label: 'Rootless / Diminished V7', mode: 'single', tier: 'smooth', basePoints: 58, priority: 8, labSlug: 'diminished-pivot',
    explanation: "A diminished seventh is a rootless dominant b9: it holds the V's 3rd and 7th and pulls to the next chord." },
  { moveId: 'tritone-sub', label: 'Tritone Sub', mode: 'single', tier: 'spicy', basePoints: 68, priority: 7, labSlug: 'tritone-sub',
    explanation: 'The dominant a tritone away shares the same 3rd and 7th (swapped) and slides down a half step instead of down a fifth.' },
  { moveId: 'chromatic-mediant', label: 'Chromatic Mediant', mode: 'single', tier: 'spicy', basePoints: 72, priority: 6, labSlug: 'chromatic-mediant',
    explanation: 'Move the tonic a third to a major chord that shares only one note: a cinematic colour shift.' },
  { moveId: 'backdoor-dominant', label: 'Backdoor Cadence', mode: 'split', tier: 'spicy', basePoints: 80, priority: 3, labSlug: 'backdoor-dominant',
    explanation: 'The backdoor ii–V: iv7 then bVII7 approaches home from a whole step above.' },
  { moveId: 'tritone-ii-v', label: 'Tritone ii–V Interpolation', mode: 'split', tier: 'master', basePoints: 88, priority: 2, labSlug: 'tritone-sub',
    explanation: 'Replace the V with a ii–V a tritone away; the new dominant slides down a half step.' },
  { moveId: 'coltrane-pivot', label: 'Coltrane Major-3rds Pivot', mode: 'split', tier: 'master', basePoints: 92, priority: 1, labSlug: 'coltrane-changes',
    explanation: "Drop in a tonic a major third above your target, then its dominant: one stop on Coltrane's major-thirds cycle." },
];

export const MOVE_BY_ID: Readonly<Record<MoveId, MoveDefinition>> = Object.fromEntries(
  MOVES.map((m) => [m.moveId, m]),
) as Record<MoveId, MoveDefinition>;

export const TIER_ORDER: readonly MoveTier[] = ['common', 'smooth', 'spicy', 'master'];
export const tierRank = (t: MoveTier | 'none'): number => (t === 'none' ? -1 : TIER_ORDER.indexOf(t));

/** Every move's base points must sit inside its tier's range (checked by the test suite). */
export const baseInTierRange = (m: MoveDefinition): boolean => {
  const [lo, hi] = TIER_POINT_RANGE[m.tier];
  return m.basePoints >= lo && m.basePoints <= hi;
};

export const NO_MOVE = {
  label: 'No named move',
  explanation: 'A legal chord, but not one of the twelve named moves here, so it scores nothing.',
} as const;
