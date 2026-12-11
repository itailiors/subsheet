import { describe, expect, it } from 'vitest';
import {
  LAB_BASE_URL, buildReharmLabFallbackUrl, buildReharmLabUrl, labPayloadFor, labSlugForMove, romanOf, toLabTune,
} from '../src/core/lab';
import { PUZZLE, ch } from './helpers';

describe('toLabTune', () => {
  const tune = toLabTune(PUZZLE.chart);
  it('maps the chart onto the Lab Tune shape', () => {
    expect(tune.id).toBe('subsheet-0001');
    expect(tune.title).toBe(PUZZLE.chart.title);
    expect(tune.key).toEqual({ tonic: 'C', mode: 'major' });
    expect(tune.meter).toEqual([4, 4]);
    expect(tune.tempo).toBe(PUZZLE.chart.tempo);
    expect(tune.sections).toEqual([{ id: 'A', label: 'Lead sheet', startBar: 1, bars: PUZZLE.chart.bars.length }]);
    expect(tune.formOrder).toEqual(['A']);
    expect(tune.melodyCoverage).toBe('full');
    expect(tune.source).toEqual({ kind: 'manual', personalUseOnly: true });
    expect(tune.rights).toEqual(PUZZLE.chart.rights);
  });
  it('writes one whole-bar chord event per bar and every melody note', () => {
    expect(tune.harmony).toHaveLength(PUZZLE.chart.bars.length);
    PUZZLE.chart.bars.forEach((b, i) => {
      expect(tune.harmony[i]).toMatchObject({ id: `c${b.bar}`, at: { bar: b.bar, beat: 1 }, beats: 4, root: b.chord.root, quality: b.chord.quality });
    });
    expect(tune.melody).toHaveLength(PUZZLE.chart.melody.length);
    const n0 = PUZZLE.chart.melody[0]!;
    expect(tune.melody[0]).toEqual({ at: { bar: n0.bar, beat: n0.beat }, beats: n0.durationBeats, pitch: n0.pitch });
  });
  it('adds Roman-numeral analysis', () => {
    expect(romanOf('C', ch('Dm7'))).toBe('ii7');
    expect(romanOf('C', ch('G7'))).toBe('V7');
    expect(romanOf('C', ch('Cmaj7'))).toBe('Imaj7');
    expect(romanOf('C', ch('Bb7'))).toBe('bVII7');
    expect(tune.harmony[0]!.analysis).toEqual({ roman: 'Imaj7', func: 'T' });
  });
  it('does not mutate the chart', () => {
    const before = JSON.stringify(PUZZLE.chart);
    toLabTune(PUZZLE.chart);
    expect(JSON.stringify(PUZZLE.chart)).toBe(before);
  });
});

describe('buildReharmLabUrl', () => {
  it('writes the full link in the Lab parameter order', () => {
    expect(buildReharmLabUrl({ tune: 'subsheet-0001', key: 'C', level: 3, move: 'tritone-sub', tempo: 96, play: true, from: 'subsheet' }))
      .toBe(`${LAB_BASE_URL}?tune=subsheet-0001&key=C&level=3&move=tritone-sub&tempo=96&play=1&from=subsheet`);
  });
  it('leaves absent fields out and escapes # but not @ , :', () => {
    expect(buildReharmLabUrl({ tune: 'subsheet-0002', key: 'F#', from: 'subsheet' })).toBe(`${LAB_BASE_URL}?tune=subsheet-0002&key=F%23&from=subsheet`);
    expect(buildReharmLabUrl({ tune: 'a@b,c:d', from: 'subsheet' })).toBe(`${LAB_BASE_URL}?tune=a@b,c:d&from=subsheet`);
    expect(buildReharmLabUrl({ tune: 'subsheet-0003', from: 'subsheet', play: false })).toBe(`${LAB_BASE_URL}?tune=subsheet-0003&from=subsheet`);
  });
  it('accepts another base URL', () => {
    expect(buildReharmLabUrl({ tune: 'x', from: 'subsheet' }, 'http://localhost:5173/')).toBe('http://localhost:5173/?tune=x&from=subsheet');
  });
});

describe('Lab slugs and fallback', () => {
  it('maps live moves to Lab slugs and hides pending ones unless allowed', () => {
    expect(labSlugForMove('tritone-sub')).toBe('tritone-sub');
    expect(labSlugForMove('backdoor-dominant')).toBe('backdoor-dominant');
    expect(labSlugForMove('relative-sub')).toBeUndefined();
    expect(labSlugForMove('coltrane-pivot')).toBeUndefined();
    expect(labSlugForMove('coltrane-pivot', { allowPending: true })).toBe('coltrane-changes');
  });
  it('builds the degraded ?move= link only for a live slug', () => {
    expect(buildReharmLabFallbackUrl('tritone-sub')).toBe(`${LAB_BASE_URL}?move=tritone-sub&from=subsheet`);
    expect(buildReharmLabFallbackUrl('coltrane-changes')).toBe(`${LAB_BASE_URL}?from=subsheet`);
    expect(buildReharmLabFallbackUrl(undefined)).toBe(`${LAB_BASE_URL}?from=subsheet`);
  });
  it('labPayloadFor carries tune, key, level, tempo and an optional move', () => {
    expect(labPayloadFor(PUZZLE.chart)).toEqual({ tune: 'subsheet-0001', key: 'C', level: 3, tempo: PUZZLE.chart.tempo, play: true, from: 'subsheet' });
    expect(labPayloadFor(PUZZLE.chart, 'tritone-sub', 4)).toMatchObject({ move: 'tritone-sub', level: 4 });
    expect(labPayloadFor(PUZZLE.chart, 'relative-sub').move).toBeUndefined();
  });
});
