import { describe, expect, it } from 'vitest';
import {
  BARS, LOOP_BEATS, activeNoteIds, barBeatAt, chordAt, halfOfBeat, makeSilentWavDataUri, melodyEvents, reharmedPlan,
  slotEvent, vanillaPlan,
} from '../src/audio/timeline';
import { voiceChord } from '../src/audio/voicing';
import { analyzeChord } from '../src/core/chord';
import { mod12 } from '../src/core/pitch';
import { PUZZLE, ch, sub } from './helpers';

const chart = PUZZLE.chart;

describe('chord plans', () => {
  it('vanilla is the chart, one chord per bar', () => {
    const plan = vanillaPlan(chart);
    expect(plan).toHaveLength(BARS);
    expect(plan.every((b) => b.mode === 'single')).toBe(true);
    expect(chordAt(plan, 4, 1).symbol).toBe('G7');
  });
  it('reharmed swaps only the chosen bars and keeps single and split modes', () => {
    const plan = reharmedPlan(chart, { 1: sub('Bb7'), 4: sub('Abm7 | Db7') });
    expect(chordAt(plan, 1, 3).symbol).toBe('Bb7');
    expect(plan[3]).toMatchObject({ mode: 'split' });
    expect(chordAt(plan, 4, 1).symbol).toBe('Abm7');
    expect(chordAt(plan, 4, 2.5).symbol).toBe('Abm7');
    expect(chordAt(plan, 4, 3).symbol).toBe('Db7');
    expect(chordAt(plan, 2, 1).symbol).toBe('Am7'); // untouched
  });
});

describe('half-bar slots (beat 1 and beat 3)', () => {
  const plan = reharmedPlan(chart, { 4: sub('Abm7 | Db7') });
  it('a single bar starts one 4-beat chord on beat 1 and nothing on beat 3', () => {
    expect(slotEvent(plan, 0, 0)).toMatchObject({ beats: 4, chord: { symbol: 'Cmaj7' } });
    expect(slotEvent(plan, 0, 1)).toBeNull();
  });
  it('a split bar starts a 2-beat chord on beat 1 and another on beat 3', () => {
    expect(slotEvent(plan, 3, 0)).toMatchObject({ beats: 2, chord: { symbol: 'Abm7' } });
    expect(slotEvent(plan, 3, 1)).toMatchObject({ beats: 2, chord: { symbol: 'Db7' } });
  });
  it('wraps the 8-bar loop and is read live, so swapping the plan changes the very next slot', () => {
    expect(slotEvent(plan, 8, 0)?.chord.symbol).toBe('Cmaj7');
    const flipped = vanillaPlan(chart);
    expect(slotEvent(flipped, 3, 1)).toBeNull();
    expect(slotEvent(flipped, 3, 0)?.chord.symbol).toBe('G7');
  });
});

describe('loop position', () => {
  it('maps beats to bar and beat, wrapping at 32', () => {
    expect(LOOP_BEATS).toBe(32);
    expect(barBeatAt(0)).toEqual({ bar: 1, beat: 1 });
    expect(barBeatAt(5.9)).toEqual({ bar: 2, beat: 2 });
    expect(barBeatAt(31.99)).toEqual({ bar: 8, beat: 4 });
    expect(barBeatAt(32)).toEqual({ bar: 1, beat: 1 });
    expect(halfOfBeat(2)).toBe('first');
    expect(halfOfBeat(3)).toBe('second');
  });
  it('lists the melody notes sounding at a position', () => {
    const events = melodyEvents(chart);
    expect(events).toHaveLength(chart.melody.length);
    expect(events[0]).toMatchObject({ id: 'b1n1', beatPos: 0, midi: 79, accent: true }); // G5
    expect(activeNoteIds(events, 0.5)).toEqual(['b1n1']);
    expect(activeNoteIds(events, 2)).toEqual(['b1n2']);
    expect(activeNoteIds(events, 3.25)).toEqual(['b1n3']);
    expect(activeNoteIds(events, 3.75)).toEqual(['b1n4']);
  });
});

describe('voicing', () => {
  it('places every chord tone inside one window above G3 with the bass in the C2 octave', () => {
    for (const sym of ['Cmaj7', 'G7', 'Db7#11', 'Bb7', 'Abm7', 'Fm7', 'Emaj7', 'C#dim7', 'G7b9', 'Cmaj7/E']) {
      const chord = ch(sym);
      const v = voiceChord(chord);
      const info = analyzeChord(chord);
      expect(v.upper.length).toBeGreaterThanOrEqual(3);
      expect(v.upper.length).toBeLessThanOrEqual(5);
      for (const n of v.upper) {
        expect(n).toBeGreaterThanOrEqual(55);
        expect(n).toBeLessThan(79);
        expect(info.pcs.has(mod12(n))).toBe(true);
      }
      expect(v.upper).toEqual([...v.upper].sort((a, b) => a - b));
      expect(v.bass).toBeGreaterThanOrEqual(36);
      expect(v.bass).toBeLessThan(48);
      expect(mod12(v.bass)).toBe(info.bass);
    }
  });
  it('keeps the 3rd and 7th of a long dominant', () => {
    const v = voiceChord(ch('G7b9'));
    const pcs = new Set(v.upper.map(mod12));
    expect(pcs.has(11)).toBe(true); // B
    expect(pcs.has(5)).toBe(true); // F
  });
});

describe('iOS silent loop', () => {
  it('is a valid WAV data URI', () => {
    const uri = makeSilentWavDataUri();
    expect(uri.startsWith('data:audio/wav;base64,')).toBe(true);
    const bin = atob(uri.split(',')[1]!);
    expect(bin.slice(0, 4)).toBe('RIFF');
    expect(bin.slice(8, 12)).toBe('WAVE');
  });
});
