/**
 * Reharm Lab bridge (docs/STEP1_SPEC.md §3 and §5): `toLabTune` exports a chart as a Lab `Tune` (Lab change L2:
 * Lab bundles each chart under its `chartId`), `buildReharmLabUrl` writes the deep link exactly as Lab's
 * `writeDeepLink` does (query string; `#` escaped; `@ . : ,` left readable).
 */
import { analyzeChord } from './chord';
import { MOVE_BY_ID } from './moves';
import { mod12, parsePitchClass } from './pitch';
import type { Chord, LabBridgeSlug, LeadSheetChart, MoveId, PendingLabSlug, ReharmLabDeepLinkPayload } from './types';

// ---------------------------------------------------------------------------
// Lab's Tune shape (packages/theory-core/src/types.ts), copied structurally: SUB SHEET does not import Lab.
// ---------------------------------------------------------------------------

export type LabHarmonicFunction = 'T' | 'PD' | 'D' | 'passing' | 'chromatic' | 'modal';

export interface LabChordEvent {
  id: string;
  at: { bar: number; beat: number };
  beats: number;
  root: string;
  quality: Chord['quality'];
  extensions: string[];
  alterations: string[];
  bass?: string;
  analysis?: { roman: string; func: LabHarmonicFunction };
}

export interface LabNoteEvent {
  at: { bar: number; beat: number };
  beats: number;
  pitch: string;
}

export interface LabTune {
  id: string;
  title: string;
  composer?: string;
  key: { tonic: string; mode: 'major' | 'minor' };
  meter: [number, number];
  feel: 'swing' | 'waltz' | 'bossa' | 'ballad' | 'straight8';
  tempo: number;
  sections: { id: string; label: string; startBar: number; bars: number }[];
  formOrder: string[];
  harmony: LabChordEvent[];
  melody: LabNoteEvent[];
  melodyCoverage: 'full' | 'anchors' | 'none';
  source: { kind: 'ireal' | 'musicxml' | 'manual'; personalUseOnly: true };
  rights?: { kind: 'original'; holder: string; year: number };
}

const ROMAN = ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'];
const MAJOR_DEGREES = new Set([0, 2, 4, 5, 7, 9, 11]);

/** "ii7", "V7", "bVII7", "viiø7": Roman numeral of a chord in a major key (display, not used by the engine). */
export function romanOf(tonic: string, chord: Chord): string {
  const info = analyzeChord(chord);
  const T = parsePitchClass(tonic) ?? 0;
  const deg = mod12(info.root - T);
  const lower = info.family === 'min' || info.family === 'hd' || info.family === 'dim';
  const base = lower ? ROMAN[deg]!.toLowerCase() : ROMAN[deg]!;
  const suffix: Record<string, string> = { maj7: 'maj7', '7': '7', m7: '7', m7b5: 'ø7', dim7: '°7', '6': '6', m6: '6', '7sus4': '7sus4', mMaj7: 'mMaj7', aug: '+', 'maj7#5': 'maj7#5' };
  return `${base}${suffix[chord.quality] ?? ''}`;
}

function functionOf(tonic: string, chord: Chord): LabHarmonicFunction {
  const info = analyzeChord(chord);
  const T = parsePitchClass(tonic) ?? 0;
  const deg = mod12(info.root - T);
  if (info.family === 'dim') return 'passing';
  if (!MAJOR_DEGREES.has(deg)) return info.dominant ? 'chromatic' : 'modal';
  if (info.dominant && deg !== 7) return 'D';
  if (deg === 0 || deg === 9 || deg === 4) return 'T';
  if (deg === 2 || deg === 5) return 'PD';
  return 'D';
}

/** Export a chart as a Reharm Lab tune. The tune id is the chart id (the deep link's `tune`). */
export function toLabTune(chart: LeadSheetChart): LabTune {
  return {
    id: chart.chartId,
    title: chart.title,
    composer: chart.rights.holder,
    key: { tonic: chart.key.tonic, mode: chart.key.mode },
    meter: [chart.meter[0], chart.meter[1]],
    feel: 'swing',
    tempo: chart.tempo,
    sections: [{ id: 'A', label: 'Lead sheet', startBar: 1, bars: chart.bars.length }],
    formOrder: ['A'],
    harmony: chart.bars.map((b) => {
      const ev: LabChordEvent = {
        id: `c${b.bar}`,
        at: { bar: b.bar, beat: 1 },
        beats: chart.meter[0],
        root: b.chord.root,
        quality: b.chord.quality,
        extensions: [...b.chord.extensions],
        alterations: [...b.chord.alterations],
        analysis: { roman: romanOf(chart.key.tonic, b.chord), func: functionOf(chart.key.tonic, b.chord) },
      };
      if (b.chord.bass !== undefined) ev.bass = b.chord.bass;
      return ev;
    }),
    melody: chart.melody.map((n) => ({ at: { bar: n.bar, beat: n.beat }, beats: n.durationBeats, pitch: n.pitch })),
    melodyCoverage: 'full',
    source: { kind: 'manual', personalUseOnly: true },
    rights: { ...chart.rights },
  };
}

// ---------------------------------------------------------------------------
// Deep links
// ---------------------------------------------------------------------------

export const LAB_BASE_URL = 'https://itailiors.github.io/reharm-lab/';

/** Slugs Lab's BRIDGE_MOVES knows today (pending ones need Lab change L3). */
export const LAB_LIVE_SLUGS: readonly LabBridgeSlug[] = [
  'tritone-sub', 'backdoor-dominant', 'modal-interchange', 'chromatic-mediant',
  'secondary-ii-v', 'upper-structure', 'diminished-pivot', 'lydian-sharp4',
];

/** Lab encodes ids with `@ , :` readable; `#` (F#) is escaped, or the browser would take it for the fragment. */
const enc = (v: string): string => encodeURIComponent(v).replace(/%40/g, '@').replace(/%2C/g, ',').replace(/%3A/g, ':');

/**
 * The link Lab opens: `?tune=subsheet-0001&key=C&level=3&move=tritone-sub&tempo=96&play=1&from=subsheet`.
 * Needs Lab changes L1 (`from=subsheet`) and L2 (the chart bundled as a tune). Absent fields are left out.
 */
export function buildReharmLabUrl(payload: ReharmLabDeepLinkPayload, base: string = LAB_BASE_URL): string {
  const parts: string[] = [];
  const put = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== '') parts.push(`${k}=${enc(String(v))}`);
  };
  put('tune', payload.tune);
  put('key', payload.key);
  put('level', payload.level);
  put('move', payload.move);
  put('tempo', payload.tempo);
  if (payload.play) parts.push('play=1');
  parts.push(`from=${payload.from}`);
  return `${base}?${parts.join('&')}`;
}

/** Lab's bridge slug for a move, or undefined when it has no Lab page (or the slug is still pending, unless allowed). */
export function labSlugForMove(moveId: MoveId, opts: { allowPending?: boolean } = {}): LabBridgeSlug | PendingLabSlug | undefined {
  const slug = MOVE_BY_ID[moveId].labSlug;
  if (slug === null) return undefined;
  if (!opts.allowPending && !(LAB_LIVE_SLUGS as readonly string[]).includes(slug)) return undefined;
  return slug;
}

/**
 * The degraded link for while Lab has not shipped L1/L2: `?move=<slug>&from=subsheet`. Lab ignores an unknown
 * `from` and still opens the Coach on a known `move`; with no usable slug it is just the Lab's home.
 */
export function buildReharmLabFallbackUrl(
  slug: LabBridgeSlug | PendingLabSlug | undefined, base: string = LAB_BASE_URL, from: 'subsheet' | 'reharm' = 'subsheet',
): string {
  const usable = slug !== undefined && (LAB_LIVE_SLUGS as readonly string[]).includes(slug) ? slug : undefined;
  return usable ? `${base}?move=${usable}&from=${from}` : `${base}?from=${from}`;
}

/** The payload for "Open today's chart in Reharm Lab": this chart, its key and tempo, optionally one landed move. */
export function labPayloadFor(chart: LeadSheetChart, moveId?: MoveId, level: ReharmLabDeepLinkPayload['level'] = 3): ReharmLabDeepLinkPayload {
  const payload: ReharmLabDeepLinkPayload = {
    tune: chart.chartId, key: chart.key.tonic, level, tempo: chart.tempo, play: true, from: 'subsheet',
  };
  const slug = moveId ? labSlugForMove(moveId, { allowPending: true }) : undefined;
  if (slug) payload.move = slug;
  return payload;
}
