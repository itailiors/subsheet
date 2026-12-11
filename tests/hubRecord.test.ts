import { describe, expect, it } from 'vitest';
import { scoreSubmission } from '../src/core/score';
import { HUB_KEY, buildHubRecord, shouldReplace, writeHubRecord } from '../src/ui/hubRecord';
import type { Locks } from '../src/ui/session';
import { emptyStats } from '../src/ui/stats';
import { PUZZLE, sampleRound, sub } from './helpers';

const answers = ['Bb7', 'Ebm7 | Ab7', 'Db7', 'Fm7', 'Emaj7 | G7'];
function locks(n: number): Locks {
  const out: Locks = {};
  answers.slice(0, n).forEach((text, i) => {
    const submission = sub(text);
    out[i + 1] = { submission, score: scoreSubmission(PUZZLE.chart, sampleRound((i + 1) as 1 | 2 | 3 | 4 | 5), submission) };
  });
  return out;
}

describe('hub record', () => {
  it('is new, in progress, then done', () => {
    expect(buildHubRecord(PUZZLE, locks(0), emptyStats()).status).toBe('new');
    const mid = buildHubRecord(PUZZLE, locks(2), emptyStats());
    expect(mid.status).toBe('in_progress');
    expect(mid.progressLabel).toBe('2/5 bars');
    const done = buildHubRecord(PUZZLE, locks(5), emptyStats());
    expect(done.status).toBe('done');
    expect(done.score).toBeGreaterThan(0);
    expect(done.gameId).toBe('subsheet');
  });

  it('never regresses a finished day', () => {
    const done = buildHubRecord(PUZZLE, locks(5), emptyStats());
    expect(shouldReplace(done, buildHubRecord(PUZZLE, locks(2), emptyStats()))).toBe(false);
    expect(shouldReplace(null, buildHubRecord(PUZZLE, locks(0), emptyStats()))).toBe(false);
  });

  it('writes through a storage and swallows failures', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    writeHubRecord(buildHubRecord(PUZZLE, locks(5), emptyStats()), storage);
    expect(JSON.parse(mem.get(HUB_KEY)!).status).toBe('done');
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(() => writeHubRecord(buildHubRecord(PUZZLE, locks(5), emptyStats()), broken)).not.toThrow();
  });
});
