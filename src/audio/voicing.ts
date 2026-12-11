/** Chord to MIDI notes for the Rhodes and bass. Pure: no Tone.js. */
import { analyzeChord, guideTonesOf } from '../core/chord';
import { mod12 } from '../core/pitch';
import type { Chord } from '../core/types';

export interface Voicing {
  /** Bass note (C2..B2). */
  bass: number;
  /** Upper-structure notes, ascending, all inside [LOW, LOW + 24). */
  upper: number[];
}

const LOW = 55; // G3
const MAX_UPPER = 5;

/** Place every chord tone just above G3; a long chord drops its plain 5th (and then root) before its guide tones. */
export function voiceChord(chord: Chord): Voicing {
  const info = analyzeChord(chord);
  const place = (pc: number) => LOW + mod12(pc - LOW);
  let pcs = [...info.pcs];
  const guides = new Set(guideTonesOf(info));
  const fifth = mod12(info.root + 7);
  const droppable = [fifth, info.root];
  for (const d of droppable) {
    if (pcs.length <= MAX_UPPER) break;
    if (pcs.includes(d) && !guides.has(d) && d !== info.bass) pcs = pcs.filter((p) => p !== d);
  }
  const upper = pcs.map(place).sort((a, b) => a - b);
  return { bass: 36 + info.bass, upper };
}
