/**
 * SUB SHEET app shell: wires AGY's design (design/preview markup + CSS, unchanged) to the verified engine.
 * One module-level state object, one render pass per interaction, and targeted class toggles for the
 * audio-clocked hooks (see hooks.ts) so playback never re-renders the lead sheet.
 */
import { SubSheetAudioEngine } from '../audio/engine';
import { type ChartPlan, chordAt, reharmedPlan, vanillaPlan } from '../audio/timeline';
import { type ExampleMove, findExampleMoves } from '../core/examples';
import { buildReharmLabFallbackUrl, labSlugForMove } from '../core/lab';
import { validateSubmission } from '../core/legality';
import { MOVES, MOVE_BY_ID } from '../core/moves';
import { scoreSubmission } from '../core/score';
import type {
  BarSubmission, DailyPuzzle, DailySessionResult, MoveClassification, MoveId, MoveTier, SubSheetRound, ValidationResult,
} from '../core/types';
import { MAX_SESSION_POINTS } from '../core/types';
import { getDailyPuzzle, getPuzzleByNumber } from '../data/daily';
import {
  type ChordDraft, QUALITIES_MAIN, QUALITIES_MORE, type RoundDraft, TENSION_TOKENS, chordFromDraft, cloneDraft,
  draftFromChord, hasTension, initialRoundDraft, rootNamesForKey, submissionFromDraft, submissionLabel, toggleTension,
} from './builder';
import { createVisualHooks } from './hooks';
import { MOVE_EXAMPLES } from './moveExamples';
import {
  type Locks, TIER_EMOJI, buildSessionResult, buildSharePayload, isComplete, labBridgeUrl, liveTotal, shareUrlFor,
} from './session';
import { HISTOGRAM_LABELS, movesProgress, recordSession } from './stats';
import { type ThemeName, type DaySave, loadSave, writeSave } from './store';
import { buildHubRecord, writeHubRecord } from './hubRecord';

/** Flip to false (VITE_LAB_BRIDGE=fallback) to ship the degraded `?move=<slug>&from=reharm` link before Lab deploys L1-L3. */
const LAB_BRIDGE_LIVE = import.meta.env.VITE_LAB_BRIDGE !== 'fallback';

const BADGES = import.meta.glob('../../assets/badges/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const badgeUrl = (id: string): string => BADGES[`../../assets/badges/${id}.png`] ?? '';
const MAX_BASE = Math.max(...MOVES.map((m) => m.basePoints));
const TIER_RANK: Record<MoveTier, number> = { common: 0, smooth: 1, spicy: 2, master: 3 };

const ICON_CLASH = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 21 19 3 19"/><line x1="12" y1="9.5" x2="12" y2="13.5"/><circle cx="12" cy="16.5" r="0.75" fill="currentColor"/></svg>';
const ICON_BULB = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3Z"/></svg>';

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const pad2 = (n: number): string => String(n).padStart(2, '0');

function chordHtml(symbol: string): string {
  const m = /^([A-G][b#]?)(maj7#5|maj7|mMaj7|m7b5|7sus4|dim7|m7|m6|maj|aug|7|6|m)(.*)$/.exec(symbol);
  if (!m) return esc(symbol);
  return `${m[1]}<sup>${esc(m[2]! + m[3]!)}</sup>`;
}

type Ab = 'vanilla' | 'sub';
type PlanOverride = 'finale-vanilla' | 'finale-reharmed' | null;

interface State {
  puzzle: DailyPuzzle;
  isDaily: boolean;
  day: DaySave;
  theme: ThemeName;
  muted: boolean;
  active: 1 | 2 | 3 | 4 | 5;
  half: 'first' | 'second';
  ab: Ab;
  finaleAb: 'vanilla' | 'reharmed';
  override: PlanOverride;
  drafts: Partial<Record<number, RoundDraft>>;
  /** Rounds whose current legal draft plays no named move (shown as the neutral coach tip). */
  zeroPt: Partial<Record<number, boolean>>;
  tensionsOpen: boolean;
  otherMovesOpen: boolean;
  moveFilter: 'all' | MoveTier;
  audition: { round: number; submission: BarSubmission; index: number } | null;
  examples: Partial<Record<number, ExampleMove[]>>;
}

export function startApp(): void {
  const save = loadSave();
  const params = new URLSearchParams(location.search);
  const today = getDailyPuzzle();
  const asked = Number(params.get('puzzle'));
  const puzzle = Number.isInteger(asked) && asked >= 1 && asked <= today.puzzleNumber ? getPuzzleByNumber(asked) : today;
  const dayKey = String(puzzle.puzzleNumber);
  const day: DaySave = save.days[dayKey] ?? (save.days[dayKey] = { locks: {} });
  const chart = puzzle.chart;
  const rounds = puzzle.rounds;
  const locks: Locks = day.locks;
  const roundOf = (i: number): SubSheetRound => rounds[i - 1]!;

  const s: State = {
    puzzle, isDaily: puzzle.puzzleNumber === today.puzzleNumber, day,
    theme: save.theme, muted: save.muted,
    active: (rounds.find((r) => !locks[r.index])?.index ?? 1) as State['active'],
    half: 'first', ab: 'sub', finaleAb: 'reharmed', override: null,
    drafts: {}, zeroPt: {}, tensionsOpen: false, otherMovesOpen: false, moveFilter: 'all', audition: null, examples: {},
  };
  const persist = () => {
    writeSave(save);
    if (s.isDaily) writeHubRecord(buildHubRecord(puzzle, locks, save.stats));
  };

  // ------------------------------------------------------------------
  // Drafts and plans
  // ------------------------------------------------------------------
  const getDraft = (r: SubSheetRound): RoundDraft => {
    let d = s.drafts[r.index];
    if (!d) {
      const lock = locks[r.index];
      if (lock) {
        d = lock.submission.mode === 'single'
          ? { mode: 'single', first: draftFromChord(lock.submission.chord), second: draftFromChord(lock.submission.chord) }
          : { mode: 'split', first: draftFromChord(lock.submission.firstHalf), second: draftFromChord(lock.submission.secondHalf) };
      } else {
        d = initialRoundDraft(r.originalChord);
        if (!r.allowedModes.includes('single')) d.mode = 'split';
      }
      s.drafts[r.index] = d;
    }
    return d;
  };
  const isLocked = (r: SubSheetRound): boolean => Boolean(locks[r.index]);

  /** Submission per 1-based bar for whatever is currently shown and heard. */
  function composeSubs(): Record<number, BarSubmission | undefined> {
    const subs: Record<number, BarSubmission | undefined> = {};
    for (const r of rounds) {
      const lock = locks[r.index];
      if (s.audition && s.audition.round === r.index) subs[r.targetBar] = s.audition.submission;
      else if (lock) subs[r.targetBar] = lock.submission;
      else if (r.index === s.active) {
        const built = submissionFromDraft(getDraft(r));
        const ev = built.problem ? null : validateSubmission(chart, r, built.submission);
        // Hear any readable draft except the untouched original (that would just be the vanilla bar again).
        if (!built.problem && !(ev && !ev.legal && (ev.reason === 'unchanged' || ev.reason === 'identical-halves'))) subs[r.targetBar] = built.submission;
      }
    }
    return subs;
  }
  function currentPlan(): ChartPlan {
    if (s.override === 'finale-vanilla') return vanillaPlan(chart);
    if (s.override === 'finale-reharmed') return reharmedPlan(chart, Object.fromEntries(rounds.map((r) => [r.targetBar, locks[r.index]?.submission])));
    return s.ab === 'vanilla' ? vanillaPlan(chart) : reharmedPlan(chart, composeSubs());
  }

  // ------------------------------------------------------------------
  // Audio
  // ------------------------------------------------------------------
  const visual = createVisualHooks(document);
  const engine = new SubSheetAudioEngine({
    onBeat: (bar, beat) => visual.onBeat(bar, beat),
    onHalfBarChange: (bar, half) => visual.onHalfBarChange(bar, half),
    onTransportFrame: (_pos, ids) => visual.onNotes(ids),
  });
  engine.load(chart);
  engine.setPlan(currentPlan());
  engine.onStop(() => {
    visual.clearPlayhead();
    renderTransport();
  });
  const syncAudio = () => engine.setPlan(currentPlan());

  /** Call synchronously inside a click handler: the first call unlocks iOS audio. */
  function startPlayback(): void {
    engine.load(chart);
    engine.setPlan(currentPlan());
    engine.setMuted(s.muted);
    if (engine.status === 'locked' && !s.muted) {
      void engine.unlock().then(() => {
        engine.load(chart);
        engine.setMuted(s.muted);
        engine.setPlan(currentPlan());
        engine.play();
        renderTransport();
      });
      return;
    }
    engine.play();
    renderTransport();
  }
  function togglePlay(): void {
    if (engine.isPlaying) engine.stop();
    else startPlayback();
    renderTransport();
  }
  function setMuted(m: boolean): void {
    s.muted = m;
    save.muted = m;
    persist();
    engine.setMuted(m);
    if (!m && engine.status === 'locked') {
      void engine.unlock().then(() => {
        engine.setMuted(false);
        if (engine.isPlaying) {
          engine.stop();
          startPlayback();
        }
      });
    }
    renderSoundIcons();
  }

  // ------------------------------------------------------------------
  // Feedback model
  // ------------------------------------------------------------------
  type Live =
    | { kind: 'idle'; message: string }
    | { kind: 'clash'; validation: Extract<ValidationResult, { legal: false }> }
    | { kind: 'legal' };

  function liveEvaluation(r: SubSheetRound): Live {
    const built = submissionFromDraft(getDraft(r));
    if (built.problem) return { kind: 'idle', message: built.problem };
    const v = validateSubmission(chart, r, built.submission);
    if (v.legal) return { kind: 'legal' };
    if (v.reason === 'unchanged' || v.reason === 'identical-halves' || v.reason === 'mode-not-allowed' || v.reason === 'unparseable-chord') {
      return { kind: 'idle', message: v.message };
    }
    return { kind: 'clash', validation: v };
  }

  function validationFor(r: SubSheetRound): { result: ValidationResult; submission: BarSubmission } {
    const built = submissionFromDraft(getDraft(r));
    if (built.problem) {
      return { result: { legal: false, reason: 'unparseable-chord', half: 'whole', message: built.problem }, submission: built.submission };
    }
    return { result: validateSubmission(chart, r, built.submission), submission: built.submission };
  }
  const announceValidation = (r: SubSheetRound) => {
    const { result, submission } = validationFor(r);
    visual.onValidate(result, submission);
  };

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------
  const activeRound = (): SubSheetRound => roundOf(s.active);

  function renderHeaderAndPips(): void {
    $('header-score').textContent = String(liveTotal(locks));
    const el = $('round-pips');
    el.innerHTML = '';
    for (const r of rounds) {
      const lock = locks[r.index];
      const tier = lock ? `tier-${lock.score.classification.tier}` : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `round-pip ${s.active === r.index ? 'is-active' : ''}`;
      btn.setAttribute('aria-label', `Round ${r.index}${lock ? `, ${lock.score.classification.tier}` : ''}`);
      btn.innerHTML = `<span>R${r.index}</span><i class="pip-tier-dot ${tier}"></i>`;
      btn.addEventListener('click', () => selectRound(r.index));
      el.appendChild(btn);
    }
    $('btn-open-finale').classList.toggle('is-hidden', !isComplete(locks));
  }

  function renderSpotlightAndMelody(): void {
    const r = activeRound();
    $('spotlight-round-badge').textContent = `R${r.index} · BAR ${pad2(r.targetBar)}`;
    $('spotlight-orig-chord').textContent = r.originalChord.symbol;
    $('spotlight-next-chord').textContent = r.nextChord.symbol;
    const chip = $('ab-status-chip');
    chip.textContent = s.ab === 'vanilla' ? 'VANILLA ORIG' : 'YOUR SUB';
    chip.classList.toggle('is-vanilla', s.ab === 'vanilla');

    const wrap = $('melody-pills');
    wrap.innerHTML = '';
    const clashId = (() => {
      if (isLocked(r)) return null;
      const live = liveEvaluation(r);
      return live.kind === 'clash' ? live.validation.offending?.noteId ?? null : null;
    })();
    for (const n of chart.melody.filter((m) => m.bar === r.targetBar)) {
      const pill = document.createElement('span');
      pill.dataset.note = n.id;
      pill.className = `melody-pill ${n.weight === 'passing' ? 'is-passing' : ''} ${clashId === n.id ? 'is-clashing' : ''}`;
      pill.title = `Beat ${n.beat} · ${n.weight === 'strong' ? 'Strong' : 'Passing'}`;
      pill.innerHTML = `${esc(n.pitch)}<span class="pill-beat">b${n.beat}</span>`;
      wrap.appendChild(pill);
    }
  }

  function renderLeadSheet(): void {
    const plan = currentPlan();
    const r = activeRound();
    const draft = getDraft(r);
    const renderBars = (host: HTMLElement, from: number, to: number) => {
      host.innerHTML = '';
      for (let bar = from; bar <= to; bar++) {
        const rd = rounds.find((x) => x.targetBar === bar);
        const isTarget = rd?.index === s.active;
        const lock = rd ? locks[rd.index] : undefined;
        const cell = document.createElement('div');
        cell.dataset.bar = String(bar);
        cell.className = ['bar-cell', bar === 8 ? 'is-final-bar' : '', rd ? 'is-playable' : '', isTarget ? 'is-target' : ''].filter(Boolean).join(' ');
        if (rd) {
          cell.setAttribute('role', 'button');
          cell.tabIndex = 0;
          cell.setAttribute('aria-label', `Bar ${bar}, round ${rd.index}`);
          cell.addEventListener('click', () => selectRound(rd.index));
          cell.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectRound(rd.index);
            }
          });
        }
        const tag = rd ? `<span class="bar-round-tag ${lock ? `tier-${lock.score.classification.tier}` : ''}">R${rd.index}</span>` : '';
        const bp = plan[bar - 1]!;
        const editing = (half: 'first' | 'second') => isTarget && !isLocked(r) && s.ab === 'sub' && draft.mode === 'split' && s.half === half;
        const body = bp.mode === 'split'
          ? `<div class="chord-split">
               <span class="chord-half ${editing('first') ? 'is-active-half' : ''}" data-half="first" ${editing('first') ? 'data-edit="1"' : ''}>${chordHtml(bp.first.symbol)}</span>
               <span class="chord-half ${editing('second') ? 'is-active-half' : ''}" data-half="second" ${editing('second') ? 'data-edit="1"' : ''}>${chordHtml(bp.second.symbol)}</span>
             </div>`
          : `<span class="chord-single">${chordHtml(bp.chord.symbol)}</span>`;
        cell.innerHTML = `
          <div class="bar-top-row"><span class="bar-num">${pad2(bar)}</span>${tag}</div>
          <div class="bar-chord-wrap">${body}</div>
          <div class="beat-rail"><i class="beat-pip"></i><i class="beat-pip"></i><i class="beat-pip"></i><i class="beat-pip"></i></div>
          ${isTarget ? '<span class="bar-res-arrow" aria-hidden="true">→</span>' : ''}`;
        host.appendChild(cell);
      }
    };
    renderBars($('system-a'), 1, 4);
    renderBars($('system-b'), 5, 8);

    const singleLocked = !r.allowedModes.includes('single');
    const locked = isLocked(r);
    const single = $<HTMLButtonElement>('btn-mode-single');
    single.disabled = singleLocked || locked;
    single.classList.toggle('is-active', draft.mode === 'single');
    $<HTMLButtonElement>('btn-mode-split').disabled = locked;
    $('btn-mode-split').classList.toggle('is-active', draft.mode === 'split');
    $('mode-lock-note').classList.toggle('is-hidden', !singleLocked);
    visual.restore();
  }

  function renderDock(): void {
    const r = activeRound();
    const draft = getDraft(r);
    const locked = isLocked(r);
    const split = draft.mode === 'split';
    const target: ChordDraft = split ? draft[s.half] : draft.first;

    $('half-selector-row').classList.toggle('is-hidden', !split);
    $('btn-half-first').classList.toggle('is-selected', s.half === 'first');
    $('btn-half-second').classList.toggle('is-selected', s.half === 'second');
    $('half-first-chord').textContent = chordFromDraft(draft.first).symbol;
    $('half-second-chord').textContent = chordFromDraft(draft.second).symbol;
    const where = split ? (s.half === 'first' ? 'Beats 1–2' : 'Beats 3–4') : 'Whole Bar';
    $('draft-target-readout').innerHTML = `${locked ? 'Locked' : 'Editing'} ${where}: <strong>${esc(chordFromDraft(target).symbol)}</strong>`;

    const edit = (fn: (d: ChordDraft) => ChordDraft) => () => {
      if (isLocked(r)) return;
      const cur = split ? draft[s.half] : draft.first;
      const next = fn(cur);
      if (split) draft[s.half] = next;
      else draft.first = next;
      onDraftChanged();
    };
    const fill = (hostId: string, items: readonly string[], selected: (v: string) => boolean, label: (v: string) => string, apply: (v: string) => (d: ChordDraft) => ChordDraft, cls: string) => {
      const host = $(hostId);
      host.innerHTML = '';
      for (const it of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `${cls} ${selected(it) ? 'is-selected' : ''}`;
        b.textContent = label(it);
        b.disabled = locked;
        b.addEventListener('click', edit(apply(it)));
        host.appendChild(b);
      }
    };
    fill('root-grid', rootNamesForKey(chart.key.tonic), (v) => target.root === v, (v) => v, (v) => (d) => ({ ...cloneDraft(d), root: v }), 'key-btn');
    fill('quality-row', QUALITIES_MAIN, (v) => target.quality === v, (v) => v, (v) => (d) => ({ ...cloneDraft(d), quality: v as ChordDraft['quality'] }), 'key-btn');
    fill('more-quality-chips', QUALITIES_MORE, (v) => target.quality === v, (v) => v, (v) => (d) => ({ ...cloneDraft(d), quality: v as ChordDraft['quality'] }), 'chip-btn');
    fill('alteration-chips', TENSION_TOKENS, (v) => hasTension(target, v), (v) => v, (v) => (d) => toggleTension(d, v), 'chip-btn');
    const bassOptions = ['', ...rootNamesForKey(chart.key.tonic)];
    fill('slash-chips', bassOptions, (v) => target.bass === v, (v) => (v ? `/${v}` : 'Root'), (v) => (d) => ({ ...cloneDraft(d), bass: v }), 'chip-btn');
    $('tension-drawer').classList.toggle('is-hidden', !s.tensionsOpen);

    $('btn-ab-vanilla').classList.toggle('is-active', s.ab === 'vanilla');
    $('btn-ab-sub').classList.toggle('is-active', s.ab === 'sub');
    renderTransport();
    renderLockButton();
  }

  function renderTransport(): void {
    const playing = engine.isPlaying;
    $('btn-play-chart').classList.toggle('is-playing', playing);
    $('play-btn-label').textContent = playing ? 'Stop' : 'Play';
    $('btn-play-chart').setAttribute('aria-label', playing ? 'Stop playback' : 'Play 8-bar chart');
  }

  function renderLockButton(): void {
    const r = activeRound();
    const btn = $<HTMLButtonElement>('btn-lock-sub');
    if (isLocked(r)) {
      btn.disabled = false;
      btn.textContent = isComplete(locks) && rounds.every((x) => isLocked(x)) && s.active === 5 ? 'FINALE →' : 'NEXT ROUND →';
      return;
    }
    const live = liveEvaluation(r);
    btn.disabled = live.kind !== 'legal';
    btn.textContent = live.kind === 'legal' ? 'LOCK SUB' : live.kind === 'clash' ? 'FIX CLASH' : 'CHANGE CHORD';
  }

  function hintChips(r: SubSheetRound): string {
    return r.featuredMoves.map((m) => `<span class="hint-chip">${esc(MOVE_BY_ID[m].label)}</span>`).join('');
  }

  function renderFeedback(): void {
    const r = activeRound();
    const card = $('feedback-card');
    const lock = locks[r.index];

    if (lock) {
      const cls = lock.score.classification;
      if (cls.moveId === 'none') {
        card.innerHTML = `
          <div class="feedback-none">
            <div class="coach-bulb-wrap">${ICON_BULB}</div>
            <div>
              <h3>Kept at 0 pts</h3>
              <p>No named move over ${esc(r.originalChord.symbol)} into ${esc(r.nextChord.symbol)}. Every round can still teach you one: open the move archive.</p>
              <div class="hint-chips-row">${hintChips(r)}</div>
            </div>
          </div>`;
        return;
      }
      renderStamp(card, r, lock.score);
      return;
    }

    if (s.zeroPt[r.index]) {
      card.innerHTML = `
        <div class="feedback-none">
          <div class="coach-bulb-wrap">${ICON_BULB}</div>
          <div>
            <h3>Legal Chord · No Named Move (0 pts)</h3>
            <p>Sounds legal against the melody, but it plays no named move over ${esc(r.originalChord.symbol)} into ${esc(r.nextChord.symbol)}. Try one of these ideas, or keep it at 0.</p>
            <div class="hint-chips-row">${hintChips(r)}</div>
            <div class="hint-chips-row"><button type="button" class="chip-btn" data-action="keep-zero">Keep 0 pts &amp; continue</button></div>
          </div>
        </div>`;
      card.querySelector('[data-action="keep-zero"]')?.addEventListener('click', () => {
        const built = submissionFromDraft(getDraft(r));
        commitLock(r, built.submission, scoreSubmission(chart, r, built.submission));
      });
      return;
    }

    const live = liveEvaluation(r);
    if (live.kind === 'clash') {
      const v = live.validation;
      card.innerHTML = `
        <div class="feedback-clash">
          ${ICON_CLASH}
          <div>
            <h3>Melody Clash · ${esc(v.reason)}</h3>
            <p>${esc(v.message)}</p>
          </div>
        </div>`;
      return;
    }
    const msg = live.kind === 'idle' ? live.message : 'Legal against the melody. Tap <strong>LOCK SUB</strong> to score it.';
    card.innerHTML = `
      <div class="feedback-idle">
        <span>${live.kind === 'idle' ? esc(msg) : msg} <strong>${esc(r.label)}</strong></span>
        <div class="hint-chips-row">${hintChips(r)}</div>
      </div>`;
  }

  function renderStamp(card: HTMLElement, r: SubSheetRound, score: NonNullable<Locks[number]>['score']): void {
    const cls = score.classification;
    const move = MOVE_BY_ID[cls.moveId as MoveId];
    const examples = s.otherMovesOpen ? examplesFor(r) : [];
    const rows = examples.map((ex, i) => `
      <div class="other-move-row">
        <div>
          <span class="tier-pill tier-${ex.tier}">${ex.tier}</span>
          <strong>${esc(ex.label)}</strong>
          <span class="mono-tag">(${ex.total} pts · ${esc(submissionLabel(ex.submission))})</span>
        </div>
        <button type="button" class="other-move-btn" data-audition="${i}">${s.audition?.round === r.index && s.audition.index === i ? 'Stop' : 'Audition'}</button>
      </div>`).join('');
    card.innerHTML = `
      <div class="feedback-stamp">
        <div class="stamp-header-row">
          <div class="stamp-medallion"><img src="${badgeUrl(move.moveId)}" alt="${esc(move.label)} stamp"></div>
          <div class="stamp-title-col">
            <span class="tier-pill tier-${cls.tier}">${cls.tier}</span>
            <h3 class="stamp-move-title">${esc(move.label)}</h3>
          </div>
          <div class="stamp-total-score">${score.total}<small>/100</small></div>
        </div>
        <p class="stamp-explanation">${esc(cls.explanation)}</p>
        <div class="breakdown-bars">
          <div class="bd-item"><div class="bd-label-row"><span>RARITY</span><span>${score.rarityBase}</span></div>
            <div class="bd-track"><div class="bd-fill tier-${cls.tier}" style="width:${Math.min(100, (score.rarityBase / MAX_BASE) * 100)}%"></div></div></div>
          <div class="bd-item"><div class="bd-label-row"><span>COLOR</span><span>${score.melodyColorBonus}/10</span></div>
            <div class="bd-track"><div class="bd-fill tier-${cls.tier}" style="width:${score.melodyColorBonus * 10}%"></div></div></div>
          <div class="bd-item"><div class="bd-label-row"><span>VOICE</span><span>${score.voiceLeadingBonus}/10</span></div>
            <div class="bd-track"><div class="bd-fill tier-${cls.tier}" style="width:${score.voiceLeadingBonus * 10}%"></div></div></div>
        </div>
        <div class="stamp-meta-strip">
          ${cls.guideTonesShared.length ? `<span class="stamp-meta-chip">Guide tones: ${cls.guideTonesShared.map(esc).join(' · ')}</span>` : ''}
          <span class="stamp-meta-chip">Bass: ${score.bassPath.map(esc).join(' → ')}</span>
          ${score.highlights.length ? `<span class="stamp-meta-chip">${score.highlights.slice(0, 3).map((h) => `${esc(h.pitch)} (${esc(h.role)})`).join(' · ')}</span>` : ''}
          ${score.clamped ? '<span class="stamp-meta-chip">Capped at 100</span>' : ''}
        </div>
        <button id="btn-toggle-other-moves" type="button" class="other-moves-toggle">
          <span>See Other Moves for Bar ${pad2(r.targetBar)}</span><span>${s.otherMovesOpen ? '▴' : '▾'}</span>
        </button>
        <div class="other-moves-list ${s.otherMovesOpen ? '' : 'is-hidden'}">${rows}</div>
      </div>`;
    $('btn-toggle-other-moves').addEventListener('click', () => {
      s.otherMovesOpen = !s.otherMovesOpen;
      renderFeedback();
    });
    card.querySelectorAll<HTMLElement>('[data-audition]').forEach((b) => {
      b.addEventListener('click', () => toggleAudition(r, examples[Number(b.dataset.audition)]!, Number(b.dataset.audition)));
    });
  }

  function examplesFor(r: SubSheetRound): ExampleMove[] {
    let list = s.examples[r.index];
    if (!list) {
      const landed = locks[r.index]?.score.classification.moveId;
      const all = findExampleMoves(chart, r, { limit: 12, exclude: landed && landed !== 'none' ? [landed] : [] });
      // A short, contrasting peek: the best of each tier first (smooth, spicy, master), then fill to four.
      const picked: ExampleMove[] = [];
      for (const tier of ['smooth', 'spicy', 'master'] as const) {
        const best = all.filter((e) => e.tier === tier).sort((a, b) => b.total - a.total)[0];
        if (best) picked.push(best);
      }
      for (const e of all) if (picked.length < 4 && !picked.includes(e)) picked.push(e);
      list = picked.sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || a.total - b.total);
      s.examples[r.index] = list;
    }
    return list;
  }

  function toggleAudition(r: SubSheetRound, ex: ExampleMove, index: number): void {
    if (s.audition?.round === r.index && s.audition.index === index) s.audition = null;
    else s.audition = { round: r.index, submission: ex.submission, index };
    s.ab = 'sub';
    renderAll();
    syncAudio();
    if (s.audition && !engine.isPlaying) startPlayback();
  }

  function renderSoundIcons(): void {
    $('icon-sound-on').classList.toggle('is-hidden', s.muted);
    $('icon-sound-muted').classList.toggle('is-hidden', !s.muted);
    $('btn-set-sound-on').classList.toggle('is-active', !s.muted);
    $('btn-set-sound-off').classList.toggle('is-active', s.muted);
  }

  function applyTheme(theme: ThemeName): void {
    s.theme = theme;
    save.theme = theme;
    persist();
    document.documentElement.setAttribute('data-theme', theme);
    $('icon-theme-paper').classList.toggle('is-hidden', theme === 'club');
    $('icon-theme-club').classList.toggle('is-hidden', theme === 'paper');
    $('btn-set-paper').classList.toggle('is-active', theme === 'paper');
    $('btn-set-club').classList.toggle('is-active', theme === 'club');
  }

  function renderAll(): void {
    renderHeaderAndPips();
    renderSpotlightAndMelody();
    renderLeadSheet();
    renderDock();
    renderFeedback();
  }

  // ------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------
  function selectRound(i: number): void {
    s.active = i as State['active'];
    s.half = 'first';
    s.otherMovesOpen = false;
    s.audition = null;
    s.override = null;
    renderAll();
    syncAudio();
    const r = activeRound();
    if (!isLocked(r)) announceValidation(r);
  }

  function onDraftChanged(): void {
    const r = activeRound();
    s.zeroPt[r.index] = false;
    s.audition = null;
    renderAll();
    syncAudio();
    announceValidation(r);
  }

  function setMode(mode: 'single' | 'split'): void {
    const r = activeRound();
    if (isLocked(r) || !r.allowedModes.includes(mode)) return;
    const d = getDraft(r);
    if (d.mode === mode) return;
    if (mode === 'split') {
      d.second = cloneDraft(d.first);
      d.first = draftFromChord(r.originalChord);
      s.half = 'second';
    } else {
      s.half = 'first';
    }
    d.mode = mode;
    visual.onToggleSplit(mode);
    onDraftChanged();
  }

  function lockCurrent(): void {
    const r = activeRound();
    if (isLocked(r)) {
      advance();
      return;
    }
    const built = submissionFromDraft(getDraft(r));
    if (built.problem) return;
    const v = validateSubmission(chart, r, built.submission);
    if (!v.legal) {
      renderAll();
      announceValidation(r);
      return;
    }
    const score = scoreSubmission(chart, r, built.submission);
    if (score.classification.moveId === 'none') {
      s.zeroPt[r.index] = true;
      renderAll();
      return;
    }
    commitLock(r, built.submission, score);
  }

  function commitLock(r: SubSheetRound, submission: BarSubmission, score: ReturnType<typeof scoreSubmission>): void {
    locks[r.index] = { submission, score };
    s.zeroPt[r.index] = false;
    s.audition = null;
    s.otherMovesOpen = false;
    visual.onMoveStamp(score.classification as MoveClassification, score);
    let result: DailySessionResult | null = null;
    if (isComplete(locks)) {
      result = buildSessionResult(puzzle, locks, Date.now());
      day.completedAt = result.completedAt;
      if (s.isDaily && !day.counted) {
        save.stats = recordSession(save.stats, result);
        day.counted = true;
      }
    }
    persist();
    renderAll();
    syncAudio();
    if (result) {
      visual.onSessionComplete(result);
      window.setTimeout(() => {
        if (document.querySelector('.modal-overlay:not(.is-hidden)') === null) openModal('modal-finale');
      }, 1500);
    }
  }

  function advance(): void {
    const next = rounds.find((r) => r.index > s.active && !isLocked(r)) ?? rounds.find((r) => !isLocked(r));
    if (next) selectRound(next.index);
    else openModal('modal-finale');
  }

  // ------------------------------------------------------------------
  // Modals
  // ------------------------------------------------------------------
  function sessionResult(): DailySessionResult | null {
    return isComplete(locks) ? buildSessionResult(puzzle, locks, day.completedAt ?? Date.now()) : null;
  }

  function renderFinale(): void {
    const result = sessionResult();
    if (!result) return;
    $('finale-kicker').textContent = `SESSION COMPLETE · SUB SHEET #${puzzle.puzzleNumber}`;
    $('finale-title').textContent = `"${chart.title}" Finale`;
    $('finale-total').textContent = String(result.total);
    $('finale-emoji-strip').textContent = result.rounds.map((r) => TIER_EMOJI[r.score.classification.tier]).join(' ');
    $('btn-finale-vanilla').classList.toggle('is-active', s.finaleAb === 'vanilla');
    $('btn-finale-reharmed').classList.toggle('is-active', s.finaleAb === 'reharmed');
    const list = $('finale-rounds-list');
    list.innerHTML = '';
    for (const rr of result.rounds) {
      const rd = roundOf(rr.round);
      const move = rr.score.classification.moveId;
      const row = document.createElement('div');
      row.className = 'finale-round-row';
      row.innerHTML = `
        <div><strong>R${rr.round} · Bar ${pad2(rd.targetBar)}</strong>
          <span class="mono-tag">${esc(rd.originalChord.symbol)} → ${esc(s.finaleAb === 'vanilla' ? rd.originalChord.symbol : submissionLabel(rr.submission))}</span></div>
        <div><span class="tier-pill tier-${rr.score.classification.tier}">${move === 'none' ? 'No Move' : esc(MOVE_BY_ID[move].label)}</span>
          <strong>${rr.score.total}</strong></div>`;
      list.appendChild(row);
    }
    const stamps = $('finale-stamps-row');
    stamps.innerHTML = '';
    for (const id of result.moveIds) {
      const chip = document.createElement('div');
      chip.className = 'finale-stamp-chip';
      chip.innerHTML = `<img src="${badgeUrl(id)}" alt=""><span>${esc(MOVE_BY_ID[id].label)}</span>`;
      stamps.appendChild(chip);
    }
    const url = labBridgeUrl(puzzle, result, LAB_BRIDGE_LIVE);
    $<HTMLAnchorElement>('btn-reharm-lab-bridge').href = url;
    $('bridge-url-preview').textContent = `${LAB_BRIDGE_LIVE ? 'Deep link' : 'Fallback link'}: ${url}`;
  }

  function renderShare(): void {
    const result = sessionResult();
    if (!result) return;
    const url = shareUrlFor(location.origin, location.pathname, puzzle.puzzleNumber);
    const payload = buildSharePayload(puzzle, result, url);
    $('share-card-text').textContent = payload.emojiCardText;
    $('share-url-line').textContent = payload.url;
  }

  function renderMoves(): void {
    const filters: ('all' | MoveTier)[] = ['all', 'common', 'smooth', 'spicy', 'master'];
    const bar = $('moves-filter-bar');
    bar.innerHTML = '';
    for (const f of filters) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `preset-pill ${s.moveFilter === f ? `is-${f}` : ''}`;
      b.textContent = f.toUpperCase();
      b.addEventListener('click', () => {
        s.moveFilter = f;
        renderMoves();
      });
      bar.appendChild(b);
    }
    const grid = $('moves-grid');
    grid.innerHTML = '';
    for (const m of MOVES.filter((x) => s.moveFilter === 'all' || x.tier === s.moveFilter)) {
      const slug = labSlugForMove(m.moveId, { allowPending: LAB_BRIDGE_LIVE });
      const lab = slug ? buildReharmLabFallbackUrl(slug, undefined, LAB_BRIDGE_LIVE ? 'subsheet' : 'reharm') : '';
      const card = document.createElement('article');
      card.className = 'move-card';
      card.innerHTML = `
        <img class="move-card-img" src="${badgeUrl(m.moveId)}" alt="${esc(m.label)} stamp">
        <div class="move-card-body">
          <div class="move-card-top"><h3 class="move-card-title">${esc(m.label)}</h3>
            <span class="tier-pill tier-${m.tier}">${m.tier} · ${m.basePoints}</span></div>
          <p class="move-card-desc">${esc(m.explanation)}</p>
          <span class="move-card-ex">${m.mode.toUpperCase()} · ${esc(MOVE_EXAMPLES[m.moveId])}</span>
          ${lab ? `<a class="chip-btn" href="${esc(lab)}" target="_blank" rel="noopener">Learn in Reharm Lab ↗</a>` : ''}
        </div>`;
      grid.appendChild(card);
    }
  }

  function renderStats(): void {
    const st = save.stats;
    $('stats-kpis').innerHTML = `
      <div class="kpi-box"><strong>${st.played}</strong><span>Played</span></div>
      <div class="kpi-box"><strong>${st.streak}</strong><span>Streak</span></div>
      <div class="kpi-box"><strong>${st.best}</strong><span>Best /${MAX_SESSION_POINTS}</span></div>
      <div class="kpi-box"><strong>${movesProgress(st)}</strong><span>Moves</span></div>`;
    const max = Math.max(1, ...st.histogram);
    $('stats-histogram').innerHTML = `<span class="selector-label">SESSION SCORE DISTRIBUTION</span>${HISTOGRAM_LABELS.map((label, i) => `
      <div class="histo-row"><span>${label}</span><div class="histo-bar"><i style="width:${(st.histogram[i]! / max) * 100}%"></i></div><strong>${st.histogram[i]}</strong></div>`).join('')}`;
  }

  function openModal(id: string): void {
    if (id === 'drawer-moves') renderMoves();
    if (id === 'modal-finale') {
      if (!sessionResult()) return;
      renderFinale();
    }
    if (id === 'modal-share') renderShare();
    if (id === 'modal-stats') renderStats();
    $(id).classList.remove('is-hidden');
    $(id).querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
  }
  function closeModal(id: string): void {
    $(id).classList.add('is-hidden');
    if (id === 'modal-finale') {
      s.override = null;
      syncAudio();
    }
  }

  function renderCover(): void {
    const n = puzzle.puzzleNumber;
    $('cover-issue').textContent = `ISSUE NO. ${String(n).padStart(3, '0')}`;
    $('cover-date').textContent = puzzle.dateKey;
    $('cover-title').textContent = `"${chart.title}"`;
    const key = `${chart.key.tonic} ${chart.key.mode === 'major' ? 'MAJOR' : 'MINOR'}`;
    $('cover-specs').innerHTML = [key, '4/4', `${chart.tempo} BPM`, `${chart.bars.length} BARS · 5 SUBS`]
      .map((t) => `<span>${esc(t)}</span>`).join('<span aria-hidden="true">·</span>');
    const taped = new Set(rounds.map((r) => r.targetBar));
    $('cover-excerpt').innerHTML = chart.bars.slice(0, 4)
      .map((b) => `<div class="excerpt-bar ${taped.has(b.bar) ? 'is-taped' : ''}"><span>${pad2(b.bar)}</span><strong>${chordHtml(b.chord.symbol)}</strong></div>`).join('');
    $('hdr-issue').textContent = `SUB SHEET #${n}`;
    $('hdr-title').textContent = `"${chart.title}"`;
    $('hdr-key').textContent = `${chart.key.tonic} ${chart.key.mode === 'major' ? 'Maj' : 'Min'} · ${chart.tempo}`;
    $('sheet-tune-head').textContent = chart.title;
    $('sheet-tempo-note').textContent = `♩= ${chart.tempo}`;
    document.title = `SUB SHEET #${n} · "${chart.title}"`;
    if (isComplete(locks)) $('cover-play-label').textContent = 'Play Chart';
  }

  // ------------------------------------------------------------------
  // Events
  // ------------------------------------------------------------------
  function enterApp(): void {
    save.seenCover = true;
    persist();
    $('cover-gate').classList.add('is-hidden');
  }

  $('btn-unlock-audio').addEventListener('click', () => {
    s.muted = false;
    save.muted = false;
    renderSoundIcons();
    startPlayback(); // synchronous: unlocks iOS audio inside this tap
    enterApp();
  });
  $('btn-cover-muted').addEventListener('click', () => {
    setMuted(true);
    enterApp();
  });
  $('btn-cover-howto').addEventListener('click', () => openModal('modal-howto'));
  $('btn-cover-theme').addEventListener('click', () => applyTheme(s.theme === 'paper' ? 'club' : 'paper'));
  $('btn-open-cover').addEventListener('click', () => $('cover-gate').classList.remove('is-hidden'));
  $('btn-theme-toggle').addEventListener('click', () => applyTheme(s.theme === 'paper' ? 'club' : 'paper'));
  $('btn-set-paper').addEventListener('click', () => applyTheme('paper'));
  $('btn-set-club').addEventListener('click', () => applyTheme('club'));
  $('btn-audio-toggle').addEventListener('click', () => setMuted(!s.muted));
  $('btn-set-sound-on').addEventListener('click', () => setMuted(false));
  $('btn-set-sound-off').addEventListener('click', () => setMuted(true));

  $('btn-mode-single').addEventListener('click', () => setMode('single'));
  $('btn-mode-split').addEventListener('click', () => setMode('split'));
  $('btn-half-first').addEventListener('click', () => {
    s.half = 'first';
    renderAll();
  });
  $('btn-half-second').addEventListener('click', () => {
    s.half = 'second';
    renderAll();
  });
  $('btn-toggle-tensions').addEventListener('click', () => {
    s.tensionsOpen = !s.tensionsOpen;
    $('tension-drawer').classList.toggle('is-hidden', !s.tensionsOpen);
  });

  const setAb = (mode: Ab) => {
    if (s.ab === mode) return;
    s.ab = mode;
    s.audition = null;
    visual.onAbSwitch(mode);
    renderAll();
    syncAudio();
  };
  $('btn-ab-vanilla').addEventListener('click', () => setAb('vanilla'));
  $('btn-ab-sub').addEventListener('click', () => setAb('sub'));
  $('btn-play-chart').addEventListener('click', togglePlay);
  $('btn-lock-sub').addEventListener('click', lockCurrent);

  $('btn-open-moves').addEventListener('click', () => openModal('drawer-moves'));
  $('btn-open-stats').addEventListener('click', () => openModal('modal-stats'));
  $('btn-open-howto').addEventListener('click', () => openModal('modal-howto'));
  $('btn-open-finale').addEventListener('click', () => openModal('modal-finale'));
  $('btn-open-share').addEventListener('click', () => openModal('modal-share'));

  const setFinaleAb = (mode: 'vanilla' | 'reharmed') => {
    s.finaleAb = mode;
    s.override = mode === 'vanilla' ? 'finale-vanilla' : 'finale-reharmed';
    renderFinale();
    syncAudio();
    if (!engine.isPlaying) startPlayback();
  };
  $('btn-finale-vanilla').addEventListener('click', () => setFinaleAb('vanilla'));
  $('btn-finale-reharmed').addEventListener('click', () => setFinaleAb('reharmed'));

  $('btn-copy-share').addEventListener('click', async () => {
    const text = `${$('share-card-text').textContent}\n${$('share-url-line').textContent}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* nothing more to try */
      }
      ta.remove();
    }
    const b = $('btn-copy-share');
    b.textContent = '✓ Copied to Clipboard';
    window.setTimeout(() => (b.textContent = 'Copy Scorecard'), 2000);
  });

  document.querySelectorAll<HTMLElement>('[data-close-modal]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.closeModal!)));
  document.querySelectorAll<HTMLElement>('.modal-overlay').forEach((o) => o.addEventListener('click', (e) => {
    if (e.target === o) closeModal(o.id);
  }));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll<HTMLElement>('.modal-overlay:not(.is-hidden)').forEach((o) => closeModal(o.id));
  });

  // ------------------------------------------------------------------
  // Boot
  // ------------------------------------------------------------------
  applyTheme(s.theme);
  renderSoundIcons();
  renderCover();
  if (save.seenCover) $('cover-gate').classList.add('is-hidden');
  renderAll();
  if (!isLocked(activeRound())) announceValidation(activeRound());
  syncAudio();

  (window as unknown as { __subsheet: unknown }).__subsheet = {
    puzzle, engine, state: s, locks,
    chordAt: (bar: number, beat: number) => chordAt(currentPlan(), bar, beat).symbol,
    plan: () => currentPlan(),
  };
}
