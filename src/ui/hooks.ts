/**
 * AGY's framework-agnostic visual trigger hooks (design/motion-spec.md §3) implemented on the DOM.
 * The audio engine drives onBeat / onHalfBarChange from Tone.Transport; the app drives the rest.
 * Beat and half-bar hooks only toggle classes on existing elements (no innerHTML, no layout), so a Transport
 * callback never drops a frame. `restore()` re-applies the last playhead after the lead sheet is re-rendered.
 */
import type {
  BarHalf, BarSubmission, DailySessionResult, MoveClassification, RoundScoreBreakdown, SubmissionMode, ValidationResult,
} from '../core/types';

export interface SubSheetVisualHooks {
  /** Every quarter-note tick during playback. barIdx 1..8, beatIdx 1..4. */
  onBeat(barIdx: number, beatIdx: 1 | 2 | 3 | 4): void;
  /** Crossing beat 1 or beat 3 inside a bar. */
  onHalfBarChange(barIdx: number, half: BarHalf): void;
  /** Single vs Split (½ + ½) toggled on the active target bar. */
  onToggleSplit(mode: SubmissionMode): void;
  /** Original harmony vs the player's substitution. */
  onAbSwitch(mode: 'vanilla' | 'sub'): void;
  /** The validator evaluated the current draft. */
  onValidate(result: ValidationResult, submission: BarSubmission): void;
  /** LOCK SUB classified and scored a legal submission. */
  onMoveStamp(classification: MoveClassification, breakdown: RoundScoreBreakdown): void;
  /** Round 5 locked: the session summary opens. */
  onSessionComplete(result: DailySessionResult): void;
}

export interface DomVisualHooks extends SubSheetVisualHooks {
  /** Sync the sounding melody pills (diffed, so an unchanged set touches nothing). */
  onNotes(ids: readonly string[]): void;
  /** Clear the playhead (playback stopped). */
  clearPlayhead(): void;
  /** Re-apply the last playhead after the bars were re-rendered. */
  restore(): void;
}

export function createVisualHooks(doc: Document): DomVisualHooks {
  let last: { bar: number; beat: number } | null = null;
  let lastHalf: { bar: number; half: BarHalf } | null = null;
  let notesKey = '';

  const clearPlayheadEls = () => {
    doc.querySelectorAll('.bar-cell.is-playhead').forEach((el) => el.classList.remove('is-playhead'));
    doc.querySelectorAll('.beat-pip.is-beat-active').forEach((el) => el.classList.remove('is-beat-active'));
    // The half being edited (data-edit="1") keeps its highlight; every other half loses the playing highlight.
    doc.querySelectorAll<HTMLElement>('.chord-half').forEach((el) => el.classList.toggle('is-active-half', el.dataset.edit === '1'));
  };

  const paintBeat = (bar: number, beat: number) => {
    clearPlayheadEls();
    const cell = doc.querySelector(`[data-bar="${bar}"]`);
    if (!cell) return;
    cell.classList.add('is-playhead');
    cell.querySelectorAll('.beat-pip')[beat - 1]?.classList.add('is-beat-active');
  };

  const paintHalf = (bar: number, half: BarHalf) => {
    const cell = doc.querySelector(`[data-bar="${bar}"]`);
    cell?.querySelectorAll<HTMLElement>('.chord-half').forEach((el) => {
      el.classList.toggle('is-active-half', el.dataset.edit === '1' || el.dataset.half === half);
    });
  };

  return {
    onBeat(bar, beat) {
      last = { bar, beat };
      paintBeat(bar, beat);
    },
    onHalfBarChange(bar, half) {
      lastHalf = { bar, half };
      paintHalf(bar, half);
    },
    onToggleSplit(mode) {
      doc.body.dataset.barMode = mode;
    },
    onAbSwitch(mode) {
      doc.body.dataset.ab = mode;
      doc.getElementById('ab-status-chip')?.classList.toggle('is-vanilla', mode === 'vanilla');
    },
    onValidate(result) {
      doc.querySelectorAll('.melody-pill.is-clashing').forEach((el) => el.classList.remove('is-clashing'));
      doc.body.dataset.valid = result.legal ? 'true' : result.reason;
      if (!result.legal && result.offending) {
        doc.querySelector(`.melody-pill[data-note="${result.offending.noteId}"]`)?.classList.add('is-clashing');
      }
    },
    onMoveStamp(classification) {
      doc.body.dataset.lastMove = classification.moveId;
      doc.dispatchEvent(new CustomEvent('subsheet:stamp', { detail: classification.moveId }));
    },
    onSessionComplete(result) {
      doc.dispatchEvent(new CustomEvent('subsheet:complete', { detail: result.total }));
    },
    onNotes(ids) {
      const key = ids.join(',');
      if (key === notesKey) return;
      notesKey = key;
      doc.querySelectorAll<HTMLElement>('.melody-pill').forEach((el) => {
        el.classList.toggle('is-playing', ids.includes(el.dataset.note ?? ''));
      });
    },
    clearPlayhead() {
      last = null;
      lastHalf = null;
      notesKey = '';
      clearPlayheadEls();
      doc.querySelectorAll('.melody-pill.is-playing').forEach((el) => el.classList.remove('is-playing'));
    },
    restore() {
      if (last) paintBeat(last.bar, last.beat);
      if (lastHalf) paintHalf(lastHalf.bar, lastHalf.half);
      notesKey = '';
    },
  };
}
