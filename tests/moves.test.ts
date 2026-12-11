import { describe, expect, it } from 'vitest';
import { classifyMove, matchMoves } from '../src/core/classify';
import { MOVES, MOVE_BY_ID, baseInTierRange } from '../src/core/moves';
import { MOVE_IDS, TIER_POINT_RANGE } from '../src/core/types';
import type { MoveId } from '../src/core/types';
import { key, roundOf, sub } from './helpers';

/** Classify `submission` played over original `O` going to next chord `N` in C major. */
const classify = (O: string, N: string, submission: string) => classifyMove(key(), roundOf(O, N), sub(submission));
const move = (O: string, N: string, submission: string): string => classify(O, N, submission).moveId;

describe('move table', () => {
  it('has exactly the 12 canonical moves, each with a base inside its tier', () => {
    expect(MOVES.map((m) => m.moveId).sort()).toEqual([...MOVE_IDS].sort());
    expect(MOVES).toHaveLength(12);
    for (const m of MOVES) {
      expect(baseInTierRange(m), m.moveId).toBe(true);
      const [lo, hi] = TIER_POINT_RANGE[m.tier];
      expect(m.basePoints).toBeGreaterThanOrEqual(lo);
      expect(m.basePoints).toBeLessThanOrEqual(hi);
      expect(m.explanation.length).toBeGreaterThan(20);
    }
  });

  it('gives each move a unique priority 1 to 12 in the spec order', () => {
    expect(MOVES.map((m) => m.priority).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const order = [...MOVES].sort((a, b) => a.priority - b.priority).map((m) => m.moveId);
    expect(order).toEqual([
      'coltrane-pivot', 'tritone-ii-v', 'backdoor-dominant', 'dim-passing-split', 'ii-v-split', 'chromatic-mediant',
      'tritone-sub', 'dim-v7', 'secondary-dominant', 'modal-interchange', 'altered-color', 'relative-sub',
    ]);
  });

  it('matches the spec table (mode, tier, base)', () => {
    const table: [MoveId, string, string, number][] = [
      ['relative-sub', 'single', 'common', 22], ['secondary-dominant', 'single', 'common', 32], ['ii-v-split', 'split', 'common', 30],
      ['altered-color', 'single', 'smooth', 44], ['modal-interchange', 'single', 'smooth', 48], ['dim-passing-split', 'split', 'smooth', 54],
      ['dim-v7', 'single', 'smooth', 58], ['tritone-sub', 'single', 'spicy', 68], ['chromatic-mediant', 'single', 'spicy', 72],
      ['backdoor-dominant', 'split', 'spicy', 80], ['tritone-ii-v', 'split', 'master', 88], ['coltrane-pivot', 'split', 'master', 92],
    ];
    for (const [id, mode, tier, base] of table) expect(MOVE_BY_ID[id]).toMatchObject({ mode, tier, basePoints: base });
  });
});

/** [original, next, submission] cases that must classify as the move, and cases that must not. */
const POSITIVE: Record<MoveId, [string, string, string][]> = {
  'relative-sub': [
    ['Cmaj7', 'Am7', 'Em7'], ['Cmaj7', 'Dm7', 'Am7'], ['Dm7', 'G7', 'Fmaj7'], ['Fmaj7', 'G7', 'Dm7'], ['Fmaj7', 'G7', 'Am7'],
    ['Am7', 'Dm7', 'Cmaj7'], ['Bm7b5', 'Em7', 'Dm7'],
  ],
  'secondary-dominant': [
    ['Cmaj7', 'Dm7', 'A7'], ['Fmaj7', 'G7', 'D7'], ['Cmaj7', 'Am7', 'E7'], ['Am7', 'Dm7', 'A7'], ['Dm7', 'Em7', 'B7'],
  ],
  'altered-color': [
    ['G7', 'Cmaj7', 'G7#9'], ['G7', 'Cmaj7', 'G7b9'], ['G7', 'Cmaj7', 'G7#11'], ['G7', 'Cmaj7', 'G7b13'], ['G7', 'Cmaj7', 'G7#5'],
    ['Cmaj7', 'Am7', 'Cmaj7#11'], ['G13', 'Cmaj7', 'G13b9'],
  ],
  'modal-interchange': [
    ['Fmaj7', 'G7', 'Fm7'], ['Fmaj7', 'G7', 'Abmaj7'], ['Fmaj7', 'G7', 'Bb7'], ['Fmaj7', 'G7', 'Ebmaj7'], ['Fmaj7', 'G7', 'Dm7b5'],
    ['G7', 'Cmaj7', 'Bb7'], // single bVII7 into I: modal interchange, NOT backdoor (locked decision 1)
    ['Cmaj7', 'Cmaj7', 'Bb7'], // bVII7 into the tonic is allowed even over a tonic bar
  ],
  'dim-v7': [
    ['G7', 'Cmaj7', 'Bdim7'], ['G7', 'Cmaj7', 'Ddim7'], ['G7', 'Cmaj7', 'Fdim7'], ['G7', 'Cmaj7', 'Abdim7'],
    ['Cmaj7', 'Am7', 'G#dim7'], ['Dm7', 'G7', 'F#dim7'],
    ['Cmaj7', 'Am7', 'Bdim7'], // same pitch classes as G#dim7, the rootless E7b9 into Am7
  ],
  'tritone-sub': [
    ['G7', 'Cmaj7', 'Db7'], ['G7', 'Cmaj7', 'C#7'], ['Cmaj7', 'Am7', 'Bb7'], ['Dm7', 'G7', 'Ab7'], ['Fmaj7', 'G7', 'Ab7#11'],
  ],
  'chromatic-mediant': [
    ['Cmaj7', 'Am7', 'Ebmaj7'], ['Cmaj7', 'Am7', 'Emaj7'], ['Cmaj7', 'Am7', 'Abmaj7'], ['Cmaj7', 'Am7', 'Amaj7'], ['Cmaj7', 'Dm7', 'Ab6'],
  ],
  'ii-v-split': [
    ['G7', 'Cmaj7', 'Dm7 | G7'], ['G7', 'Cmaj7', 'Dm7b5 | G7'], ['Dm7', 'G7', 'Am7 | D7'], ['Cmaj7', 'Am7', 'Bm7b5 | E7'], ['Cmaj7', 'Dm7', 'Em7 | A7'],
  ],
  'dim-passing-split': [
    ['Cmaj7', 'Dm7', 'Cmaj7 | C#dim7'], ['Dm7', 'Em7', 'Dm7 | D#dim7'], ['Fmaj7', 'G7', 'Fmaj7 | F#dim7'], ['G7', 'Am7', 'G7 | G#dim7'],
  ],
  'backdoor-dominant': [
    ['G7', 'Cmaj7', 'Fm7 | Bb7'], ['G7', 'Cmaj7', 'Fm7b5 | Bb7'], ['Fmaj7', 'Cmaj7', 'Fm7 | Bb7'],
  ],
  'tritone-ii-v': [
    ['G7', 'Cmaj7', 'Abm7 | Db7'], ['Dm7', 'G7', 'Ebm7 | Ab7'], ['Cmaj7', 'Am7', 'Fm7 | Bb7'], ['Fmaj7', 'G7', 'Ebm7 | Ab7'], ['G7', 'Cmaj7', 'Abm7b5 | Db7'],
  ],
  'coltrane-pivot': [
    ['G7', 'Cmaj7', 'Emaj7 | G7'], ['Cmaj7', 'Fmaj7', 'Amaj7 | C7'], ['Fmaj7', 'Cmaj7', 'Emaj7 | G7'],
  ],
};

describe('classifyMove: every move, positive cases', () => {
  for (const id of MOVE_IDS) {
    it(id, () => {
      for (const [O, N, s] of POSITIVE[id]) expect(move(O, N, s), `${s} over ${O} -> ${N}`).toBe(id);
    });
  }
});

/** Resolution and slot guards: these look like a move but must not score it. */
const NEGATIVE: [string, string, string, string, MoveId | 'none'][] = [
  // [why, original, next, submission, expected]
  ['relative-sub: a dominant original is never relative-subbed', 'G7', 'Cmaj7', 'Em7', 'none'],
  ['relative-sub: a whole step away is not a relative', 'Cmaj7', 'Am7', 'Dm7', 'none'],
  ['relative-sub: a chromatic major third away is a mediant, not a relative', 'Cmaj7', 'Am7', 'Ebmaj7', 'chromatic-mediant'],
  ['secondary-dominant: V7 into I is the original function', 'Dm7', 'Cmaj7', 'G7', 'none'],
  ['secondary-dominant: the next chord must be diatonic', 'Cmaj7', 'A7', 'E7', 'none'],
  ['secondary-dominant: the same dominant re-voiced is not new', 'A7', 'Dm7', 'A9', 'none'],
  ['secondary-dominant: must resolve down a fifth', 'Cmaj7', 'Dm7', 'B7', 'none'],
  ['altered-color: plain 9th/13th do not count', 'G7', 'Cmaj7', 'G9', 'none'],
  ['altered-color: a different root is not altered-color', 'G7', 'Cmaj7', 'A7#9', 'none'],
  ['altered-color: a minor original has no altered-color', 'Dm7', 'G7', 'Dm7b9', 'none'],
  ['modal-interchange: a tonic bar is mediant territory (iv over I)', 'Cmaj7', 'Am7', 'Fm7', 'none'],
  ['modal-interchange: only the borrowed degrees', 'Fmaj7', 'G7', 'Dbmaj7', 'none'],
  ['modal-interchange: iv must be minor', 'Fmaj7', 'G7', 'F7', 'none'],
  ['dim-v7: the resolution is read from N (Bdim7 before Dm7 holds no guide tone of A7)', 'Cmaj7', 'Dm7', 'Bdim7', 'none'],
  ['dim-v7: needs a diminished seventh', 'G7', 'Cmaj7', 'Bm7b5', 'none'],
  ['tritone-sub: Db7 before anything but C is nothing', 'G7', 'Am7', 'Db7', 'none'],
  ['tritone-sub: a dominant a half step BELOW the target does not match', 'Cmaj7', 'Am7', 'Ab7', 'none'],
  ['tritone-sub: sus4 has no 3rd', 'G7', 'Cmaj7', 'Db7sus4', 'none'],
  ['tritone-sub: a maj7 is not a dominant', 'G7', 'Cmaj7', 'Dbmaj7', 'none'],
  ['tritone-sub: needs a diatonic target', 'Cmaj7', 'A7', 'Bb7', 'none'],
  ['chromatic-mediant: over a non-tonic bar the same chord is modal interchange', 'Fmaj7', 'G7', 'Abmaj7', 'modal-interchange'],
  ['chromatic-mediant: never a dominant', 'Cmaj7', 'Am7', 'Eb7', 'none'],
  ['chromatic-mediant: a fifth is not a mediant', 'Cmaj7', 'Am7', 'Gmaj7', 'none'],
  ['ii-v-split: S must resolve down a fifth', 'G7', 'Cmaj7', 'Dm7 | A7', 'none'],
  ['ii-v-split: Em7 | G7 is not a ii–V (a third apart)', 'G7', 'Cmaj7', 'Em7 | G7', 'none'],
  ['ii-v-split: the target must be diatonic', 'Cmaj7', 'A7', 'Em7 | A7', 'none'],
  ['dim-passing-split: the next chord must be a half step above the dim', 'Cmaj7', 'Em7', 'Cmaj7 | C#dim7', 'none'],
  ['dim-passing-split: the first half keeps the original family', 'Cmaj7', 'Dm7', 'Cm7 | C#dim7', 'none'],
  ['backdoor: only into the tonic (it is a tritone ii-V into Am7)', 'Cmaj7', 'Am7', 'Fm7 | Bb7', 'tritone-ii-v'],
  ['backdoor: Fm7 | Bb7 before Dm7 is nothing', 'Cmaj7', 'Dm7', 'Fm7 | Bb7', 'none'],
  ['tritone-ii-v: Abm7 | Db7 before Dm7 is nothing', 'Cmaj7', 'Dm7', 'Abm7 | Db7', 'none'],
  ['coltrane-pivot: the target must be major', 'Cmaj7', 'Am7', 'Emaj7 | G7', 'none'],
  ['coltrane-pivot: the first half must be major', 'G7', 'Cmaj7', 'Em7 | G7', 'none'],
  ['a split never matches single moves: Ebm7 | Ab7 is the tritone ii–V, not a bare tritone sub', 'Dm7', 'G7', 'Ebm7 | Ab7', 'tritone-ii-v'],
];

describe('classifyMove: anti-cheese guards (resolution and slot negatives)', () => {
  for (const [why, O, N, s, expected] of NEGATIVE) {
    it(why, () => expect(move(O, N, s), `${s} over ${O} -> ${N}`).toBe(expected));
  }
});

describe('tie-breaks and alsoMatched', () => {
  it('Bb7 before Am7 over Fmaj7 is both a tritone sub and a borrowed bVII7: the tritone sub scores', () => {
    const hits = matchMoves('C', roundOf('Fmaj7', 'Am7').originalChord, roundOf('Fmaj7', 'Am7').nextChord, sub('Bb7'));
    expect(hits).toEqual(['tritone-sub', 'modal-interchange']);
    const c = classify('Fmaj7', 'Am7', 'Bb7');
    expect(c).toMatchObject({ moveId: 'tritone-sub', tier: 'spicy', alsoMatched: ['modal-interchange'] });
  });

  it('a split only matches split moves, a single only single moves', () => {
    expect(matchMoves('C', roundOf('Dm7', 'G7').originalChord, roundOf('Dm7', 'G7').nextChord, sub('Ebm7 | Ab7'))).toEqual(['tritone-ii-v']);
    for (const id of ['relative-sub', 'tritone-sub', 'chromatic-mediant']) {
      expect(MOVE_BY_ID[id as MoveId].mode).toBe('single');
    }
  });

  it('a legal split that matches nothing is none', () => {
    expect(move('Cmaj7', 'Am7', 'Dm7 | Em7')).toBe('none');
    expect(classify('Cmaj7', 'Am7', 'Dm7 | Em7')).toMatchObject({ tier: 'none', alsoMatched: [], label: 'No named move' });
  });

  it('legal chords with no named move are none (the spec example: Dm7 over Cmaj7 into Am7)', () => {
    expect(classify('Cmaj7', 'Am7', 'Dm7')).toMatchObject({ moveId: 'none', tier: 'none' });
  });
});

describe('classification output', () => {
  it('carries label, explanation and tier from the move table', () => {
    const c = classify('G7', 'Cmaj7', 'Db7');
    expect(c).toMatchObject({ moveId: 'tritone-sub', tier: 'spicy', label: 'Tritone Sub' });
    expect(c.explanation).toBe(MOVE_BY_ID['tritone-sub'].explanation);
  });

  it('names the guide tones the sub keeps (flat spellings)', () => {
    // Db7 sounds F and B: the swapped 7th and 3rd of G7
    expect(classify('G7', 'Cmaj7', 'Db7').guideTonesShared.sort()).toEqual(['B', 'F']);
    // Bdim7 holds the V's guide tones as chord tones
    expect(classify('G7', 'Cmaj7', 'Bdim7').guideTonesShared.sort()).toEqual(['B', 'F']);
    // Em7 over Cmaj7 keeps the 3rd (E) and 7th (B) of Cmaj7
    expect(classify('Cmaj7', 'Am7', 'Em7').guideTonesShared.sort()).toEqual(['B', 'E']);
    // Dm7 | G7 keeps the guide tones of G7
    expect(classify('G7', 'Cmaj7', 'Dm7 | G7').guideTonesShared.sort()).toEqual(['B', 'F']);
    // a no-move chord that drops both guide tones keeps none
    expect(classify('Cmaj7', 'Am7', 'Dm7').guideTonesShared).toEqual([]);
  });

  it('resolves against the original next chord, never the player pick (rounds are independent)', () => {
    // the same Bb7 is a tritone sub into Am7 and nothing into Dm7
    expect(move('Cmaj7', 'Am7', 'Bb7')).toBe('tritone-sub');
    expect(move('Cmaj7', 'Dm7', 'Bb7')).toBe('none');
  });
});
