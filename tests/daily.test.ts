import { describe, expect, it } from 'vitest';
import { auditChart, auditProblems } from '../src/core/audit';
import { chartAuthoringProblems } from '../src/core/legality';
import { DAILY_KEYS, transposeChart } from '../src/core/transpose';
import { CHART_BANK, PORCH_LIGHT } from '../src/data/charts';
import {
  bankIndexFor, dateKeyForPuzzle, getDailyPuzzle, getPuzzleByNumber, keyIndexFor, puzzleNumberForDate,
} from '../src/data/daily';

describe('puzzle numbering (UTC)', () => {
  it('2026-12-07 is puzzle #1 and each UTC day adds one', () => {
    expect(puzzleNumberForDate(new Date('2026-12-07T00:00:00Z'))).toBe(1);
    expect(puzzleNumberForDate(new Date('2026-12-07T23:59:59Z'))).toBe(1);
    expect(puzzleNumberForDate(new Date('2026-12-08T00:00:00Z'))).toBe(2);
    expect(puzzleNumberForDate(new Date('2027-01-06T12:00:00Z'))).toBe(31);
  });
  it('clamps earlier dates to #1 and round-trips the date key', () => {
    expect(puzzleNumberForDate(new Date('2020-01-01T00:00:00Z'))).toBe(1);
    expect(dateKeyForPuzzle(1)).toBe('2026-12-07');
    expect(dateKeyForPuzzle(31)).toBe('2027-01-06');
  });
});

describe('daily selection', () => {
  it('#1 is Porch Light in C with the 15 examples', () => {
    const p = getDailyPuzzle(new Date('2026-12-07T10:00:00Z'));
    expect(p.puzzleNumber).toBe(1);
    expect(p.dateKey).toBe('2026-12-07');
    expect(p.chart).toBe(PORCH_LIGHT.chart);
    expect(p.chart.key.tonic).toBe('C');
    expect(p.examples).toBeDefined();
  });
  it('is deterministic: same date, same puzzle', () => {
    const a = getPuzzleByNumber(57);
    expect(getPuzzleByNumber(57)).toBe(a);
    for (let n = 1; n <= 60; n++) {
      expect(getPuzzleByNumber(n).chart.chartId).toBe(CHART_BANK[bankIndexFor(n)]!.chart.chartId);
    }
  });
  it('plays every chart once in the first 31 days, then never the same chart two days running', () => {
    expect(new Set(Array.from({ length: 31 }, (_, i) => bankIndexFor(i + 1))).size).toBe(31);
    for (let n = 1; n < 1500; n++) expect(bankIndexFor(n + 1)).not.toBe(bankIndexFor(n));
    for (let c = 0; c < 10; c++) {
      const cycle = Array.from({ length: 31 }, (_, i) => bankIndexFor(32 + c * 31 + i));
      expect(new Set(cycle).size).toBe(31);
    }
  });
  it('rotates through all 11 keys in the first 11 days and never repeats a key back to back', () => {
    expect(new Set(Array.from({ length: 11 }, (_, i) => keyIndexFor(i + 1))).size).toBe(11);
    expect(keyIndexFor(1)).toBe(0);
    for (let n = 1; n < 1500; n++) expect(keyIndexFor(n + 1)).not.toBe(keyIndexFor(n));
  });
  it('a transposed daily puzzle keeps its rounds on the same bars and takes the new key', () => {
    for (let n = 2; n <= 40; n++) {
      const p = getPuzzleByNumber(n);
      const src = CHART_BANK[bankIndexFor(n)]!;
      expect(p.chart.key.tonic).toBe(DAILY_KEYS[keyIndexFor(n)]!.tonic);
      expect(p.rounds.map((r) => r.targetBar)).toEqual(src.roundBars);
    }
  });
});

describe('transposition', () => {
  it('does not mutate the source and is the identity at twelve semitones', () => {
    const before = JSON.stringify(PORCH_LIGHT.chart);
    transposeChart(PORCH_LIGHT.chart, 3, false);
    expect(JSON.stringify(PORCH_LIGHT.chart)).toBe(before);
    const full = transposeChart(PORCH_LIGHT.chart, 12, false);
    expect(full.bars.map((b) => b.chord.symbol)).toEqual(PORCH_LIGHT.chart.bars.map((b) => b.chord.symbol));
    expect(full.melody.map((n) => n.pitch)).toEqual(PORCH_LIGHT.chart.melody.map((n) => n.pitch));
  });
  it('lands each daily key on its tonic', () => {
    for (const k of DAILY_KEYS) {
      const t = transposeChart(PORCH_LIGHT.chart, k.semis, k.sharps);
      expect(t.key.tonic).toBe(k.tonic);
      expect(t.melody).toHaveLength(PORCH_LIGHT.chart.melody.length);
    }
  });
});

describe('every chart in every daily key is playable', () => {
  it('passes authoring checks (31 charts x 11 keys)', () => {
    const bad: string[] = [];
    for (const bank of CHART_BANK) {
      for (const k of DAILY_KEYS) {
        const chart = k.semis === 0 ? bank.chart : transposeChart(bank.chart, k.semis, k.sharps);
        const probs = chartAuthoringProblems(chart);
        if (probs.length) bad.push(`${chart.chartId} ${k.tonic}: ${probs.join('; ')}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('keeps at least 5 legal moves in every round for every key', () => {
    const bad: string[] = [];
    for (const bank of CHART_BANK) {
      for (const k of DAILY_KEYS) {
        const chart = k.semis === 0 ? bank.chart : transposeChart(bank.chart, k.semis, k.sharps);
        bad.push(...auditProblems(auditChart(chart, bank.roundBars)));
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);
});
