import { describe, expect, it } from 'vitest';
import { scoreSubmission } from '../src/core/score';
import type { DailySessionResult, MoveId } from '../src/core/types';
import { QUALITIES_MAIN, chordFromDraft, draftFromChord, hasTension, initialRoundDraft, rootNamesForKey, submissionFromDraft, toggleTension } from '../src/ui/builder';
import {
  TIER_EMOJI, buildSessionResult, buildSharePayload, isComplete, labBridgeUrl, liveTotal, lockedCount, shareUrlFor, winningMove,
} from '../src/ui/session';
import { type Locks } from '../src/ui/session';
import { bucketFor, emptyStats, movesProgress, recordSession } from '../src/ui/stats';
import { STORAGE_KEY, defaultSave, loadSave, writeSave } from '../src/ui/store';
import { PUZZLE, ch, sampleRound, sub } from './helpers';

const best = ['Bb7', 'Ebm7 | Ab7', 'Db7', 'Fm7', 'Emaj7 | G7'] as const;
function fullLocks(answers: readonly string[] = best): Locks {
  const locks: Locks = {};
  answers.forEach((text, i) => {
    const round = sampleRound((i + 1) as 1 | 2 | 3 | 4 | 5);
    const submission = sub(text);
    locks[i + 1] = { submission, score: scoreSubmission(PUZZLE.chart, round, submission) };
  });
  return locks;
}

describe('chord builder', () => {
  it('starts on the original chord and builds the same symbol back', () => {
    const d = initialRoundDraft(ch('Cmaj7'));
    expect(d.mode).toBe('single');
    expect(chordFromDraft(d.first).symbol).toBe('Cmaj7');
    expect(submissionFromDraft(d)).toMatchObject({ problem: null, submission: { mode: 'single' } });
  });
  it('toggles extensions and alterations independently', () => {
    let d = draftFromChord(ch('G7'));
    d = toggleTension(d, 'b9');
    d = toggleTension(d, '13');
    expect(hasTension(d, 'b9') && hasTension(d, '13')).toBe(true);
    expect(chordFromDraft(d).symbol).toBe('G13b9');
    d = toggleTension(d, 'b9');
    expect(hasTension(d, 'b9')).toBe(false);
  });
  it('builds a split submission and spells roots for the key', () => {
    const d = initialRoundDraft(ch('G7'));
    d.mode = 'split';
    d.first = draftFromChord(ch('Dm7'));
    expect(submissionFromDraft(d).submission).toMatchObject({ mode: 'split', firstHalf: { symbol: 'Dm7' }, secondHalf: { symbol: 'G7' } });
    expect(rootNamesForKey('D')).toContain('F#');
    expect(rootNamesForKey('Bb')).toContain('Eb');
    expect(QUALITIES_MAIN).toHaveLength(8);
  });
});

describe('session result and share card', () => {
  const locks = fullLocks();
  const result = buildSessionResult(PUZZLE, locks, 123);
  it('totals the five rounds and tracks the distinct moves', () => {
    expect(isComplete(locks)).toBe(true);
    expect(lockedCount(locks)).toBe(5);
    expect(liveTotal(locks)).toBe(result.total);
    expect(result.total).toBe(81 + 100 + 84 + 59 + 100);
    expect(result.moveIds).toEqual(['tritone-sub', 'tritone-ii-v', 'modal-interchange', 'coltrane-pivot']);
    expect(result.bestRound).toBe(2);
    expect(isComplete({ 1: locks[1] })).toBe(false);
  });
  it('writes a spoiler-free card: tiers, half markers and move names, never chord symbols', () => {
    const p = buildSharePayload(PUZZLE, result, 'https://x.test/?puzzle=1');
    expect(p.emojiCardText).toBe([
      '🎷 SUB SHEET #1 · "Porch Light" — 424/500',
      'R1 🟧 · R2 🟪½ · R3 🟧 · R4 🟦 · R5 🟪½',
      'Moves: Tritone Sub · Tritone ii–V Interpolation · Modal Interchange · Coltrane Major-3rds Pivot',
    ].join('\n'));
    expect(p.roundTiers).toEqual(['spicy', 'master', 'spicy', 'smooth', 'master']);
    for (const sym of ['Bb7', 'Ab7', 'Db7', 'Fm7', 'Emaj7', 'G7']) expect(p.emojiCardText).not.toContain(sym);
    expect(shareUrlFor('https://x.test', '/play/', 7)).toBe('https://x.test/play/?puzzle=7');
  });
  it('uses the tier squares from the spec', () => {
    expect(TIER_EMOJI).toEqual({ none: '⬜', common: '🟩', smooth: '🟦', spicy: '🟧', master: '🟪' });
  });
  it('a 0-point round shows as a white square and adds no move name', () => {
    const l = fullLocks(['Dm7', 'Ebm7 | Ab7', 'Db7', 'Fm7', 'Emaj7 | G7']);
    const r = buildSessionResult(PUZZLE, l, 1);
    expect(buildSharePayload(PUZZLE, r, 'u').emojiCardText).toContain('R1 ⬜');
    expect(r.moveIds).not.toContain('none' as MoveId);
  });
});

describe('Reharm Lab bridge link', () => {
  const result = buildSessionResult(PUZZLE, fullLocks(), 1);
  it('picks the best named move, the later round winning a tie', () => {
    expect(winningMove(result)).toBe('coltrane-pivot');
    expect(winningMove(buildSessionResult(PUZZLE, fullLocks(['Bb7', 'Ab7', 'Db7', 'Fm7', 'Dm7 | G7']), 1))).toBe('tritone-sub');
  });
  it('builds the full deep link to the bundled tune with key, tempo and winning slug', () => {
    expect(labBridgeUrl(PUZZLE, result, true)).toBe(
      'https://itailiors.github.io/reharm-lab/?tune=subsheet-0001&key=C&level=3&move=coltrane-changes&tempo=96&play=1&from=subsheet',
    );
  });
  it('falls back to ?move=<slug>&from=reharm until Lab ships (pending slugs are dropped)', () => {
    expect(labBridgeUrl(PUZZLE, result, false)).toBe('https://itailiors.github.io/reharm-lab/?from=reharm');
    const tritone = buildSessionResult(PUZZLE, fullLocks(['Bb7', 'Ab7', 'Db7', 'Fm7', 'Dm7 | G7']), 1);
    expect(labBridgeUrl(PUZZLE, tritone, false)).toBe('https://itailiors.github.io/reharm-lab/?move=tritone-sub&from=reharm');
  });
  it('still builds a link before the session is finished', () => {
    expect(labBridgeUrl(PUZZLE, null, true)).toContain('tune=subsheet-0001&key=C');
  });
});

describe('stats', () => {
  const mk = (dateKey: string, total: number, moveIds: MoveId[] = []): DailySessionResult => ({
    puzzleNumber: 1, dateKey, rounds: [], total, bestRound: 1, moveIds, completedAt: 0,
  });
  it('buckets scores', () => {
    expect([500, 450, 449, 350, 349, 250, 249, 0].map(bucketFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it('counts plays, best, histogram and moves seen', () => {
    let st = recordSession(emptyStats(), mk('2026-12-07', 424, ['tritone-sub', 'dim-v7']));
    st = recordSession(st, mk('2026-12-08', 300, ['tritone-sub']));
    expect(st).toMatchObject({ played: 2, best: 424, histogram: [0, 1, 1, 0] });
    expect(movesProgress(st)).toBe('2/12');
  });
  it('builds a streak on consecutive days, resets on a gap, and keeps the max', () => {
    let st = emptyStats();
    for (const d of ['2026-12-07', '2026-12-08', '2026-12-09']) st = recordSession(st, mk(d, 100));
    expect(st).toMatchObject({ streak: 3, maxStreak: 3 });
    st = recordSession(st, mk('2026-12-12', 100));
    expect(st).toMatchObject({ streak: 1, maxStreak: 3 });
    st = recordSession(st, mk('2026-12-12', 100));
    expect(st.streak).toBe(1);
  });
  it('does not mutate its input', () => {
    const a = emptyStats();
    recordSession(a, mk('2026-12-07', 500));
    expect(a).toEqual(emptyStats());
  });
});

describe('persistence', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('round-trips theme, mute, locked rounds and stats', () => {
    const store = mem();
    const save = defaultSave();
    save.theme = 'club';
    save.muted = true;
    save.days['1'] = { locks: fullLocks(), completedAt: 5, counted: true };
    save.stats = recordSession(save.stats, buildSessionResult(PUZZLE, fullLocks(), 5));
    writeSave(save, store);
    const back = loadSave(store);
    expect(back).toEqual(save);
  });
  it('falls back to defaults on missing, corrupt or foreign data and never throws', () => {
    expect(loadSave(mem())).toEqual(defaultSave());
    const bad = mem();
    bad.setItem(STORAGE_KEY, '{nope');
    expect(loadSave(bad)).toEqual(defaultSave());
    bad.setItem(STORAGE_KEY, JSON.stringify({ v: 99 }));
    expect(loadSave(bad)).toEqual(defaultSave());
    expect(() => writeSave(defaultSave(), { setItem: () => { throw new Error('quota'); } })).not.toThrow();
    expect(loadSave(null)).toEqual(defaultSave());
  });
});
