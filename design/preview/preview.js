/* ==========================================================================
   SUB SHEET — Design-Only Visual Showcase State Machine
   Strictly mocked data from docs/sample-puzzle-1.json & docs/STEP1_SPEC.md.
   NO real chord parsing, validation, scoring math, or Web Audio synthesis.
   ========================================================================== */

(() => {
  'use strict';

  const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const QUALITIES = ['maj7', 'm7', '7', 'dim7', 'm7b5', '7sus4', '6', 'm6'];
  const ALTERATIONS = ['9', '13', 'b9', '#9', '#11', 'b13'];
  const SLASH_BASS = ['', 'C', 'D', 'E', 'F', 'G', 'A', 'Bb'];

  const TIER_EMOJI = { common: '🟩', smooth: '🟦', spicy: '🟧', master: '🟪', none: '⬜' };

  /** Exact chart & 5 rounds from docs/sample-puzzle-1.json ("Porch Light") */
  const MOCK_PUZZLE = {
    puzzleNumber: 1,
    chartId: 'subsheet-0001',
    title: 'Porch Light',
    key: { tonic: 'C', mode: 'major' },
    tempo: 96,
    bars: [
      { bar: 1, symbol: 'Cmaj7' },
      { bar: 2, symbol: 'Am7' },
      { bar: 3, symbol: 'Dm7' },
      { bar: 4, symbol: 'G7' },
      { bar: 5, symbol: 'Cmaj7' },
      { bar: 6, symbol: 'Fmaj7' },
      { bar: 7, symbol: 'G7' },
      { bar: 8, symbol: 'Cmaj7' },
    ],
    melodyByBar: {
      1: [
        { id: 'b1n1', beat: 1, pitch: 'G5', durationBeats: 2, weight: 'strong' },
        { id: 'b1n2', beat: 3, pitch: 'E5', durationBeats: 1, weight: 'strong' },
        { id: 'b1n3', beat: 4, pitch: 'D5', durationBeats: 0.5, weight: 'passing' },
        { id: 'b1n4', beat: 4.5, pitch: 'C5', durationBeats: 0.5, weight: 'passing' },
      ],
      3: [
        { id: 'b3n1', beat: 1, pitch: 'F5', durationBeats: 1.5, weight: 'strong' },
        { id: 'b3n2', beat: 2.5, pitch: 'E5', durationBeats: 0.5, weight: 'passing' },
        { id: 'b3n3', beat: 3, pitch: 'D5', durationBeats: 1, weight: 'strong' },
        { id: 'b3n4', beat: 4, pitch: 'C5', durationBeats: 1, weight: 'strong' },
      ],
      4: [
        { id: 'b4n1', beat: 1, pitch: 'F5', durationBeats: 2, weight: 'strong' },
        { id: 'b4n2', beat: 3, pitch: 'D5', durationBeats: 1, weight: 'strong' },
        { id: 'b4n3', beat: 4, pitch: 'B4', durationBeats: 1, weight: 'strong' },
      ],
      6: [
        { id: 'b6n1', beat: 1, pitch: 'C5', durationBeats: 2, weight: 'strong' },
        { id: 'b6n2', beat: 3, pitch: 'F5', durationBeats: 1, weight: 'strong' },
        { id: 'b6n3', beat: 4, pitch: 'D5', durationBeats: 1, weight: 'strong' },
      ],
      7: [
        { id: 'b7n1', beat: 1, pitch: 'B4', durationBeats: 2, weight: 'strong' },
        { id: 'b7n2', beat: 3, pitch: 'D5', durationBeats: 1, weight: 'strong' },
        { id: 'b7n3', beat: 4, pitch: 'F5', durationBeats: 1, weight: 'strong' },
      ],
    },
    rounds: [
      { index: 1, slot: 'tonic', label: 'R1 Tonic Sub', targetBar: 1, allowedModes: ['single', 'split'], originalSymbol: 'Cmaj7', nextSymbol: 'Am7', featuredMoves: ['relative-sub', 'chromatic-mediant'] },
      { index: 2, slot: 'predominant', label: 'R2 Pre-Dominant', targetBar: 3, allowedModes: ['single', 'split'], originalSymbol: 'Dm7', nextSymbol: 'G7', featuredMoves: ['relative-sub', 'ii-v-split'] },
      { index: 3, slot: 'dominant', label: 'R3 Dominant Sub', targetBar: 4, allowedModes: ['single', 'split'], originalSymbol: 'G7', nextSymbol: 'Cmaj7', featuredMoves: ['tritone-sub', 'dim-v7'] },
      { index: 4, slot: 'modal', label: 'R4 Modal/Deceptive', targetBar: 6, allowedModes: ['single', 'split'], originalSymbol: 'Fmaj7', nextSymbol: 'G7', featuredMoves: ['modal-interchange', 'secondary-dominant'] },
      { index: 5, slot: 'boss', label: 'R5 Boss Turnaround', targetBar: 7, allowedModes: ['split'], originalSymbol: 'G7', nextSymbol: 'Cmaj7', featuredMoves: ['ii-v-split', 'backdoor-dominant', 'coltrane-pivot'] },
    ],
  };

  /** All 12 Canonical Moves from STEP1_SPEC.md §1.2–1.3 */
  const CANONICAL_MOVES = [
    { moveId: 'relative-sub', label: 'Relative / Diatonic Sub', mode: 'single', tier: 'common', base: 22, labSlug: null, explanation: 'Same job, different chord: a relative minor or major shares three of the four notes and keeps the function.', example: 'Cmaj7 -> Em7 / Am7' },
    { moveId: 'secondary-dominant', label: 'Secondary Dominant', mode: 'single', tier: 'common', base: 32, labSlug: 'secondary-dominant', explanation: 'A dominant a fifth above the next chord, so the bar leans into it as if it were home.', example: 'Fmaj7 -> D7 into G7' },
    { moveId: 'ii-v-split', label: 'ii–V Split', mode: 'split', tier: 'common', base: 30, labSlug: 'secondary-ii-v', explanation: 'Insert the ii that sets up your V: two chords in one bar, landing a fifth below.', example: 'G7 -> Dm7 | G7' },
    { moveId: 'altered-color', label: 'Altered / Upper-Structure Color', mode: 'single', tier: 'smooth', base: 44, labSlug: 'upper-structure', explanation: 'Same chord, same job, with an altered or upper-structure tension that colours the melody.', example: 'G7 -> G7#11 / G7b9' },
    { moveId: 'modal-interchange', label: 'Modal Interchange', mode: 'single', tier: 'smooth', base: 48, labSlug: 'modal-interchange', explanation: 'A chord borrowed from the parallel minor (iv, bVI, bVII, bIII, iiø) darkens the bar without changing where it goes.', example: 'Fmaj7 -> Fm7' },
    { moveId: 'dim-passing-split', label: 'Diminished Passing Split', mode: 'split', tier: 'smooth', base: 54, labSlug: 'diminished-pivot', explanation: 'Keep the chord, then step up a half step through a diminished seventh into the next chord.', example: 'Cmaj7 -> Cmaj7 | C#dim7' },
    { moveId: 'dim-v7', label: 'Rootless / Diminished V7', mode: 'single', tier: 'smooth', base: 58, labSlug: 'diminished-pivot', explanation: "A diminished seventh is a rootless dominant b9: it holds the V's 3rd and 7th and pulls to the next chord.", example: 'G7 -> Bdim7 into Cmaj7' },
    { moveId: 'tritone-sub', label: 'Tritone Sub', mode: 'single', tier: 'spicy', base: 68, labSlug: 'tritone-sub', explanation: 'The dominant a tritone away shares the same 3rd and 7th (swapped) and slides down a half step instead of down a fifth.', example: 'G7 -> Db7 into Cmaj7' },
    { moveId: 'chromatic-mediant', label: 'Chromatic Mediant', mode: 'single', tier: 'spicy', base: 72, labSlug: 'chromatic-mediant', explanation: 'Move the tonic a third to a major chord that shares only one note: a cinematic colour shift.', example: 'Cmaj7 -> Abmaj7 / Ebmaj7' },
    { moveId: 'backdoor-dominant', label: 'Backdoor Cadence', mode: 'split', tier: 'spicy', base: 80, labSlug: 'backdoor-dominant', explanation: 'The backdoor ii–V: iv7 then bVII7 approaches home from a whole step above.', example: 'G7 -> Fm7 | Bb7 into Cmaj7' },
    { moveId: 'tritone-ii-v', label: 'Tritone ii–V Interpolation', mode: 'split', tier: 'master', base: 88, labSlug: 'tritone-sub', explanation: 'Replace the V with a ii–V a tritone away; the new dominant slides down a half step.', example: 'G7 -> Abm7 | Db7 into Cmaj7' },
    { moveId: 'coltrane-pivot', label: 'Coltrane Major-3rds Pivot', mode: 'split', tier: 'master', base: 92, labSlug: 'coltrane-changes', explanation: "Drop in a tonic a major third above your target, then its dominant: one stop on Coltrane's major-thirds cycle.", example: 'G7 -> Emaj7 | G7 into Cmaj7' },
  ];

  const MOVE_MAP = Object.fromEntries(CANONICAL_MOVES.map((m) => [m.moveId, m]));

  /** Exact mocked feedback presets per round from sample-puzzle-1.json & STEP1_SPEC.md §4 */
  const MOCK_PRESETS = {
    1: [
      { id: 'r1-clash', kind: 'clash', label: 'Clash: Fm7', mode: 'single', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, offendingNoteId: 'b1n2', reason: 'minor-9th', message: 'Minor-9th clash on Beat 3 — E5 rubs a half step against Eb in Fm7.' },
      { id: 'r1-none', kind: 'none', label: '0-pt: Dm7', mode: 'single', first: { root: 'D', quality: 'm7', alts: [], bass: '' }, message: 'Sounds legal against the melody, but no named move over Cmaj7 into Am7 (0 pts) — try Relative Sub or Tritone Sub!' },
      { id: 'r1-common', kind: 'move', label: 'Common: Em7', mode: 'single', first: { root: 'E', quality: 'm7', alts: [], bass: '' }, moveId: 'relative-sub', tier: 'common', base: 22, color: 2, voice: 3, total: 27, guideTones: ['E', 'B'], highlights: 'G5 (3rd) · E5 (root)', bassPath: 'E -> A' },
      { id: 'r1-spicy', kind: 'move', label: 'Spicy: Bb7', mode: 'single', first: { root: 'Bb', quality: '7', alts: [], bass: '' }, moveId: 'tritone-sub', tier: 'spicy', base: 68, color: 10, voice: 2, total: 80, guideTones: ['D', 'Ab'], highlights: 'G5 (13th) · E5 (#11)', bassPath: 'Bb -> A' },
      { id: 'r1-master', kind: 'move', label: 'Master: Fm7|Bb7', mode: 'split', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, second: { root: 'Bb', quality: '7', alts: [], bass: '' }, moveId: 'tritone-ii-v', tier: 'master', base: 88, color: 10, voice: 2, total: 100, guideTones: ['D', 'Ab'], highlights: 'G5 (9th) · E5 (#11)', bassPath: 'F -> Bb -> A' },
    ],
    2: [
      { id: 'r2-none', kind: 'none', label: '0-pt: Em7', mode: 'single', first: { root: 'E', quality: 'm7', alts: [], bass: '' }, message: 'Sounds legal, but no named move over Dm7 into G7 (0 pts) — try Fmaj7 or Ebm7 | Ab7!' },
      { id: 'r2-common', kind: 'move', label: 'Common: Fmaj7', mode: 'single', first: { root: 'F', quality: 'maj7', alts: [], bass: '' }, moveId: 'relative-sub', tier: 'common', base: 22, color: 4, voice: 3, total: 29, guideTones: ['F', 'C'], highlights: 'F5 (root) · D5 (6th)', bassPath: 'F -> G' },
      { id: 'r2-spicy', kind: 'move', label: 'Spicy: Ab7', mode: 'single', first: { root: 'Ab', quality: '7', alts: [], bass: '' }, moveId: 'tritone-sub', tier: 'spicy', base: 68, color: 8, voice: 2, total: 78, guideTones: ['C', 'Gb'], highlights: 'F5 (13th) · D5 (#11)', bassPath: 'Ab -> G' },
      { id: 'r2-master', kind: 'move', label: 'Master: Ebm7|Ab7', mode: 'split', first: { root: 'Eb', quality: 'm7', alts: [], bass: '' }, second: { root: 'Ab', quality: '7', alts: [], bass: '' }, moveId: 'tritone-ii-v', tier: 'master', base: 88, color: 8, voice: 2, total: 98, guideTones: ['C', 'Gb'], highlights: 'F5 (9th) · D5 (#11)', bassPath: 'Eb -> Ab -> G' },
    ],
    3: [
      { id: 'r3-clash', kind: 'clash', label: 'Clash: Fm7|Bb7', mode: 'split', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, second: { root: 'Bb', quality: '7', alts: [], bass: '' }, offendingNoteId: 'b4n3', reason: 'unresolved-b9', message: 'Unresolved dominant b9 — B4 over Bb7 needs resolution down a 5th or half step.' },
      { id: 'r3-common', kind: 'move', label: 'Common: Dm7|G7', mode: 'split', first: { root: 'D', quality: 'm7', alts: [], bass: '' }, second: { root: 'G', quality: '7', alts: [], bass: '' }, moveId: 'ii-v-split', tier: 'common', base: 30, color: 4, voice: 3, total: 37, guideTones: ['B', 'F'], highlights: 'F5 (3rd) · B4 (3rd)', bassPath: 'D -> G -> C' },
      { id: 'r3-spicy', kind: 'move', label: 'Spicy: Db7', mode: 'single', first: { root: 'Db', quality: '7', alts: [], bass: '' }, moveId: 'tritone-sub', tier: 'spicy', base: 68, color: 7, voice: 3, total: 78, guideTones: ['F', 'B'], highlights: 'F5 (3rd) · B4 (7th)', bassPath: 'Db -> C' },
      { id: 'r3-master', kind: 'move', label: 'Master: Abm7|Db7', mode: 'split', first: { root: 'Ab', quality: 'm7', alts: [], bass: '' }, second: { root: 'Db', quality: '7', alts: [], bass: '' }, moveId: 'tritone-ii-v', tier: 'master', base: 88, color: 8, voice: 3, total: 99, guideTones: ['F', 'B'], highlights: 'F5 (6th) · B4 (7th)', bassPath: 'Ab -> Db -> C' },
    ],
    4: [
      { id: 'r4-common', kind: 'move', label: 'Common: Dm7', mode: 'single', first: { root: 'D', quality: 'm7', alts: [], bass: '' }, moveId: 'relative-sub', tier: 'common', base: 22, color: 4, voice: 3, total: 29, guideTones: ['F', 'C'], highlights: 'C5 (7th) · F5 (3rd)', bassPath: 'D -> G' },
      { id: 'r4-smooth', kind: 'move', label: 'Smooth: Fm7', mode: 'single', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, moveId: 'modal-interchange', tier: 'smooth', base: 48, color: 4, voice: 3, total: 55, guideTones: ['C', 'F'], highlights: 'F5 (root) · D5 (6th)', bassPath: 'F -> G' },
      { id: 'r4-master', kind: 'move', label: 'Master: Ebm7|Ab7', mode: 'split', first: { root: 'Eb', quality: 'm7', alts: [], bass: '' }, second: { root: 'Ab', quality: '7', alts: [], bass: '' }, moveId: 'tritone-ii-v', tier: 'master', base: 88, color: 10, voice: 2, total: 100, guideTones: ['C', 'Gb'], highlights: 'C5 (6th) · D5 (#11)', bassPath: 'Eb -> Ab -> G' },
    ],
    5: [
      { id: 'r5-common', kind: 'move', label: 'Common: Dm7|G7', mode: 'split', first: { root: 'D', quality: 'm7', alts: [], bass: '' }, second: { root: 'G', quality: '7', alts: [], bass: '' }, moveId: 'ii-v-split', tier: 'common', base: 30, color: 6, voice: 3, total: 39, guideTones: ['B', 'F'], highlights: 'B4 (6th) · F5 (7th)', bassPath: 'D -> G -> C' },
      { id: 'r5-spicy', kind: 'move', label: 'Spicy: Fm7|Bb7', mode: 'split', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, second: { root: 'Bb', quality: '7', alts: [], bass: '' }, moveId: 'backdoor-dominant', tier: 'spicy', base: 80, color: 6, voice: 2, total: 88, guideTones: ['Bb', 'F'], highlights: 'D5 (3rd) · F5 (5th)', bassPath: 'F -> Bb -> C' },
      { id: 'r5-master', kind: 'move', label: 'Master: Emaj7|G7', mode: 'split', first: { root: 'E', quality: 'maj7', alts: [], bass: '' }, second: { root: 'G', quality: '7', alts: [], bass: '' }, moveId: 'coltrane-pivot', tier: 'master', base: 92, color: 4, voice: 2, total: 98, guideTones: ['B', 'F'], highlights: 'B4 (5th) · F5 (7th)', bassPath: 'E -> G -> C' },
    ],
  };

  /** Showcase State */
  const state = {
    theme: 'paper',
    muted: false,
    activeRound: 1,
    abMode: 'sub', // 'vanilla' | 'sub'
    finaleAbMode: 'reharmed', // 'vanilla' | 'reharmed'
    activeHalf: 'first', // 'first' | 'second'
    tensionsOpen: false,
    otherMovesOpen: false,
    moveFilter: 'all',
    playing: false,
    playTimer: null,
    playBar: 0,
    playBeat: 0,
    drafts: {
      1: { mode: 'single', first: { root: 'Bb', quality: '7', alts: [], bass: '' }, second: { root: 'Bb', quality: '7', alts: [], bass: '' } },
      2: { mode: 'split', first: { root: 'Eb', quality: 'm7', alts: [], bass: '' }, second: { root: 'Ab', quality: '7', alts: [], bass: '' } },
      3: { mode: 'split', first: { root: 'Ab', quality: 'm7', alts: [], bass: '' }, second: { root: 'Db', quality: '7', alts: [], bass: '' } },
      4: { mode: 'single', first: { root: 'F', quality: 'm7', alts: [], bass: '' }, second: { root: 'Ab', quality: '7', alts: [], bass: '' } },
      5: { mode: 'split', first: { root: 'E', quality: 'maj7', alts: [], bass: '' }, second: { root: 'G', quality: '7', alts: [], bass: '' } },
    },
    /** Pre-seed idle/locked feedback per round; starts with R1 ready to lock or test presets */
    feedbackByRound: {
      1: null,
      2: null,
      3: null,
      4: null,
      5: null,
    },
  };

  const $ = (id) => document.getElementById(id);

  function chordToSymbol(c) {
    const ext = c.alts && c.alts.length ? c.alts.join('') : '';
    const slash = c.bass ? `/${c.bass}` : '';
    return `${c.root}${c.quality}${ext}${slash}`;
  }

  function formatChordHtml(symbol) {
    const m = /^([A-G][b#]?)(maj7|mMaj7|m7b5|7sus4|dim7|m7|m6|maj|aug|7|6|m)(.*)$/.exec(symbol);
    if (!m) return symbol;
    return `${m[1]}<sup>${m[2]}${m[3]}</sup>`;
  }

  function getRound(idx) {
    return MOCK_PUZZLE.rounds.find((r) => r.index === idx);
  }

  function getRoundPresetMatch(roundIdx, draft) {
    const presets = MOCK_PRESETS[roundIdx] || [];
    const fSym = chordToSymbol(draft.first);
    const sSym = chordToSymbol(draft.second);
    return presets.find((p) => {
      if (p.mode !== draft.mode) return false;
      if (p.mode === 'single') return chordToSymbol(p.first) === fSym;
      return chordToSymbol(p.first) === fSym && chordToSymbol(p.second) === sSym;
    });
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    $('icon-theme-paper').classList.toggle('is-hidden', theme === 'club');
    $('icon-theme-club').classList.toggle('is-hidden', theme === 'paper');
    $('btn-set-paper').classList.toggle('is-active', theme === 'paper');
    $('btn-set-club').classList.toggle('is-active', theme === 'club');
  }

  function computeSessionSummary() {
    let total = 0;
    const rows = MOCK_PUZZLE.rounds.map((r) => {
      const fb = state.feedbackByRound[r.index];
      if (fb && fb.kind === 'move') {
        total += fb.total;
        return { round: r, fb, displayTotal: fb.total, tier: fb.tier, moveId: fb.moveId };
      }
      if (fb && fb.kind === 'none') {
        return { round: r, fb, displayTotal: 0, tier: 'none', moveId: null };
      }
      // If unplayed in preview, fall back to best sample example for Finale inspection
      const best = (MOCK_PRESETS[r.index] || []).slice(-1)[0];
      return { round: r, fb: best, displayTotal: best.total, tier: best.tier, moveId: best.moveId, isSampleFallback: true };
    });
    const sampleTotal = rows.reduce((acc, x) => acc + x.displayTotal, 0);
    return { liveTotal: total, finaleTotal: sampleTotal, rows };
  }

  function renderHeaderAndPips() {
    const liveTotal = Object.values(state.feedbackByRound).reduce((sum, fb) => sum + (fb && fb.kind === 'move' ? fb.total : 0), 0);
    $('header-score').textContent = String(liveTotal);

    const pipsEl = $('round-pips');
    pipsEl.innerHTML = '';
    MOCK_PUZZLE.rounds.forEach((r) => {
      const fb = state.feedbackByRound[r.index];
      const tierClass = fb && fb.kind === 'move' ? `tier-${fb.tier}` : fb && fb.kind === 'none' ? 'tier-none' : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `round-pip ${state.activeRound === r.index ? 'is-active' : ''}`;
      btn.innerHTML = `<span>R${r.index}</span><i class="pip-tier-dot ${tierClass}"></i>`;
      btn.addEventListener('click', () => selectRound(r.index));
      pipsEl.appendChild(btn);
    });
  }

  function renderSpotlightAndMelody() {
    const r = getRound(state.activeRound);
    const fb = state.feedbackByRound[r.index];
    $('spotlight-round-badge').textContent = `R${r.index} · BAR 0${r.targetBar}`;
    $('spotlight-orig-chord').textContent = r.originalSymbol;
    $('spotlight-next-chord').textContent = r.nextSymbol;

    const abChip = $('ab-status-chip');
    abChip.textContent = state.abMode === 'vanilla' ? 'VANILLA ORIG' : 'YOUR SUB';
    abChip.classList.toggle('is-vanilla', state.abMode === 'vanilla');

    const pillsWrap = $('melody-pills');
    pillsWrap.innerHTML = '';
    const notes = MOCK_PUZZLE.melodyByBar[r.targetBar] || [];
    notes.forEach((n) => {
      const span = document.createElement('span');
      const isPlayingNote = state.playing && state.playBar === r.targetBar && Math.floor(n.beat) === state.playBeat;
      const isClashing = fb && fb.kind === 'clash' && fb.offendingNoteId === n.id;
      span.className = `melody-pill ${n.weight === 'passing' ? 'is-passing' : ''} ${isPlayingNote ? 'is-playing' : ''} ${isClashing ? 'is-clashing' : ''}`;
      span.innerHTML = `${n.pitch}<span class="pill-beat">b${n.beat}</span>`;
      pillsWrap.appendChild(span);
    });
  }

  function renderLeadSheet() {
    const r = getRound(state.activeRound);
    const renderBarsInto = (el, bars) => {
      el.innerHTML = '';
      bars.forEach((b) => {
        const roundForBar = MOCK_PUZZLE.rounds.find((rd) => rd.targetBar === b.bar);
        const isTarget = roundForBar && roundForBar.index === state.activeRound;
        const isPlayhead = state.playing && state.playBar === b.bar;

        const cell = document.createElement('div');
        cell.className = [
          'bar-cell',
          b.bar === 8 ? 'is-final-bar' : '',
          roundForBar ? 'is-playable' : '',
          isTarget ? 'is-target' : '',
          isPlayhead ? 'is-playhead' : '',
        ].filter(Boolean).join(' ');

        if (roundForBar) {
          cell.setAttribute('role', 'button');
          cell.setAttribute('tabindex', '0');
          cell.addEventListener('click', () => selectRound(roundForBar.index));
        }

        const fb = roundForBar ? state.feedbackByRound[roundForBar.index] : null;
        const roundBadge = roundForBar
          ? `<span class="bar-round-tag ${fb && fb.kind === 'move' ? 'tier-' + fb.tier : fb && fb.kind === 'none' ? 'tier-none' : ''}">R${roundForBar.index}</span>`
          : '';

        let chordHtml = `<span class="chord-single">${formatChordHtml(b.symbol)}</span>`;
        if (roundForBar && state.abMode === 'sub') {
          const draft = state.drafts[roundForBar.index];
          if (draft.mode === 'split') {
            const firstHalfActive = (isTarget && state.activeHalf === 'first') || (isPlayhead && state.playBeat <= 2);
            const secondHalfActive = (isTarget && state.activeHalf === 'second') || (isPlayhead && state.playBeat >= 3);
            chordHtml = `
              <div class="chord-split">
                <span class="chord-half ${firstHalfActive ? 'is-active-half' : ''}">${formatChordHtml(chordToSymbol(draft.first))}</span>
                <span class="chord-half ${secondHalfActive ? 'is-active-half' : ''}">${formatChordHtml(chordToSymbol(draft.second))}</span>
              </div>
            `;
          } else {
            chordHtml = `<span class="chord-single">${formatChordHtml(chordToSymbol(draft.first))}</span>`;
          }
        }

        const beatRail = [1, 2, 3, 4]
          .map((bt) => `<i class="beat-pip ${isPlayhead && state.playBeat === bt ? 'is-beat-active' : ''}"></i>`)
          .join('');

        cell.innerHTML = `
          <div class="bar-top-row"><span class="bar-num">0${b.bar}</span>${roundBadge}</div>
          <div class="bar-chord-wrap">${chordHtml}</div>
          <div class="beat-rail">${beatRail}</div>
          ${isTarget ? '<span class="bar-res-arrow" aria-hidden="true">→</span>' : ''}
        `;
        el.appendChild(cell);
      });
    };

    renderBarsInto($('system-a'), MOCK_PUZZLE.bars.slice(0, 4));
    renderBarsInto($('system-b'), MOCK_PUZZLE.bars.slice(4, 8));

    // Single vs Split mode toggle state (R5 locked to split)
    const draft = state.drafts[r.index];
    const singleLocked = !r.allowedModes.includes('single');
    $('btn-mode-single').disabled = singleLocked;
    $('btn-mode-single').classList.toggle('is-active', draft.mode === 'single');
    $('btn-mode-split').classList.toggle('is-active', draft.mode === 'split');
    $('mode-lock-note').classList.toggle('is-hidden', !singleLocked);
  }

  function renderDock() {
    const r = getRound(state.activeRound);
    const draft = state.drafts[r.index];
    const isSplit = draft.mode === 'split';
    const activeChord = isSplit ? draft[state.activeHalf] : draft.first;

    $('half-selector-row').classList.toggle('is-hidden', !isSplit);
    $('btn-half-first').classList.toggle('is-selected', state.activeHalf === 'first');
    $('btn-half-second').classList.toggle('is-selected', state.activeHalf === 'second');
    $('half-first-chord').textContent = chordToSymbol(draft.first);
    $('half-second-chord').textContent = chordToSymbol(draft.second);

    const targetLabel = isSplit ? (state.activeHalf === 'first' ? 'Beats 1–2' : 'Beats 3–4') : 'Whole Bar';
    $('draft-target-readout').innerHTML = `Editing ${targetLabel}: <strong>${chordToSymbol(activeChord)}</strong>`;

    // Roots
    const rootGrid = $('root-grid');
    rootGrid.innerHTML = '';
    ROOTS.forEach((rt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `key-btn ${activeChord.root === rt ? 'is-selected' : ''}`;
      btn.textContent = rt;
      btn.addEventListener('click', () => {
        activeChord.root = rt;
        clearFeedbackIfDraftChanged();
        renderAll();
      });
      rootGrid.appendChild(btn);
    });

    // Qualities
    const qualRow = $('quality-row');
    qualRow.innerHTML = '';
    QUALITIES.forEach((q) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `key-btn ${activeChord.quality === q ? 'is-selected' : ''}`;
      btn.textContent = q;
      btn.addEventListener('click', () => {
        activeChord.quality = q;
        clearFeedbackIfDraftChanged();
        renderAll();
      });
      qualRow.appendChild(btn);
    });

    // Alterations & Slash
    const altWrap = $('alteration-chips');
    altWrap.innerHTML = '';
    ALTERATIONS.forEach((alt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const has = activeChord.alts.includes(alt);
      btn.className = `chip-btn ${has ? 'is-selected' : ''}`;
      btn.textContent = alt;
      btn.addEventListener('click', () => {
        activeChord.alts = has ? activeChord.alts.filter((a) => a !== alt) : [...activeChord.alts, alt];
        clearFeedbackIfDraftChanged();
        renderAll();
      });
      altWrap.appendChild(btn);
    });

    const slashWrap = $('slash-chips');
    slashWrap.innerHTML = '';
    SLASH_BASS.forEach((sb) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn ${activeChord.bass === sb ? 'is-selected' : ''}`;
      btn.textContent = sb ? `/${sb}` : 'Root';
      btn.addEventListener('click', () => {
        activeChord.bass = sb;
        clearFeedbackIfDraftChanged();
        renderAll();
      });
      slashWrap.appendChild(btn);
    });

    // A/B & Play Button
    $('btn-ab-vanilla').classList.toggle('is-active', state.abMode === 'vanilla');
    $('btn-ab-sub').classList.toggle('is-active', state.abMode === 'sub');
    $('btn-play-chart').classList.toggle('is-playing', state.playing);
    $('play-btn-label').textContent = state.playing ? 'Stop' : 'Play';

    // Presets
    $('preset-round-num').textContent = String(r.index);
    const presetWrap = $('preset-pills');
    presetWrap.innerHTML = '';
    (MOCK_PRESETS[r.index] || []).forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const tierCls = p.kind === 'clash' ? 'is-clash' : p.kind === 'none' ? 'is-none' : `is-${p.tier}`;
      btn.className = `preset-pill ${tierCls}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => applyPreset(r.index, p));
      presetWrap.appendChild(btn);
    });
  }

  function renderFeedback() {
    const r = getRound(state.activeRound);
    const fb = state.feedbackByRound[r.index];
    const card = $('feedback-card');

    if (!fb) {
      const hints = r.featuredMoves.map((m) => `<span class="hint-chip">${MOVE_MAP[m]?.label || m}</span>`).join('');
      card.innerHTML = `
        <div class="feedback-idle">
          <span>Tap <strong>LOCK SUB</strong> or try a preset below for <strong>${r.label}</strong>.</span>
          <div class="hint-chips-row">${hints}</div>
        </div>
      `;
      return;
    }

    if (fb.kind === 'clash') {
      card.innerHTML = `
        <div class="feedback-clash">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 3 21 19 3 19"/><line x1="12" y1="9.5" x2="12" y2="13.5"/><circle cx="12" cy="16.5" r="0.75" fill="currentColor"/></svg>
          <div>
            <h3>Melody Clash · ${fb.reason}</h3>
            <p>${fb.message}</p>
          </div>
        </div>
      `;
      return;
    }

    if (fb.kind === 'none') {
      const hints = r.featuredMoves.map((m) => `<span class="hint-chip">${MOVE_MAP[m]?.label || m}</span>`).join('');
      card.innerHTML = `
        <div class="feedback-none">
          <div class="coach-bulb-wrap">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3Z"/></svg>
          </div>
          <div>
            <h3>Legal Chord · No Named Move (0 pts)</h3>
            <p>${fb.message}</p>
            <div class="hint-chips-row">${hints}</div>
          </div>
        </div>
      `;
      return;
    }

    const move = MOVE_MAP[fb.moveId];
    const otherExamples = (MOCK_PRESETS[r.index] || []).filter((p) => p.kind === 'move' && p.moveId !== fb.moveId);
    const otherRowsHtml = otherExamples.map((ex) => `
      <div class="other-move-row">
        <div>
          <span class="tier-pill tier-${ex.tier}">${ex.tier}</span>
          <strong>${MOVE_MAP[ex.moveId].label}</strong>
          <span class="mono-tag">(${ex.total} pts)</span>
        </div>
        <button type="button" class="other-move-btn" data-preset-id="${ex.id}">Preview</button>
      </div>
    `).join('');

    card.innerHTML = `
      <div class="feedback-stamp">
        <div class="stamp-header-row">
          <div class="stamp-medallion">
            <img src="../../assets/badges/${move.moveId}.png" alt="${move.label} stamp">
          </div>
          <div class="stamp-title-col">
            <span class="tier-pill tier-${fb.tier}">${fb.tier}</span>
            <h3 class="stamp-move-title">${move.label}</h3>
          </div>
          <div class="stamp-total-score">${fb.total}<small>/100</small></div>
        </div>

        <p class="stamp-explanation">${move.explanation}</p>

        <div class="breakdown-bars">
          <div class="bd-item">
            <div class="bd-label-row"><span>RARITY</span><span>${fb.base}</span></div>
            <div class="bd-track"><div class="bd-fill tier-${fb.tier}" style="width:${Math.min(100, (fb.base / 92) * 100)}%"></div></div>
          </div>
          <div class="bd-item">
            <div class="bd-label-row"><span>COLOR</span><span>${fb.color}/10</span></div>
            <div class="bd-track"><div class="bd-fill tier-${fb.tier}" style="width:${(fb.color / 10) * 100}%"></div></div>
          </div>
          <div class="bd-item">
            <div class="bd-label-row"><span>VOICE</span><span>${fb.voice}/5</span></div>
            <div class="bd-track"><div class="bd-fill tier-${fb.tier}" style="width:${(fb.voice / 5) * 100}%"></div></div>
          </div>
        </div>

        <div class="stamp-meta-strip">
          <span class="stamp-meta-chip">Guide tones: ${fb.guideTones.join(' · ')}</span>
          <span class="stamp-meta-chip">Bass: ${fb.bassPath}</span>
          <span class="stamp-meta-chip">${fb.highlights}</span>
        </div>

        <button id="btn-toggle-other-moves" type="button" class="other-moves-toggle">
          <span>See Other Moves for Bar 0${r.targetBar}</span>
          <span>${state.otherMovesOpen ? '▴' : '▾'}</span>
        </button>
        <div class="other-moves-list ${state.otherMovesOpen ? '' : 'is-hidden'}">
          ${otherRowsHtml}
        </div>
      </div>
    `;

    $('btn-toggle-other-moves')?.addEventListener('click', () => {
      state.otherMovesOpen = !state.otherMovesOpen;
      renderFeedback();
    });

    card.querySelectorAll('[data-preset-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = (MOCK_PRESETS[r.index] || []).find((p) => p.id === btn.dataset.presetId);
        if (preset) applyPreset(r.index, preset);
      });
    });
  }

  function applyPreset(roundIdx, preset) {
    state.activeRound = roundIdx;
    state.abMode = 'sub';
    state.drafts[roundIdx] = {
      mode: preset.mode,
      first: { ...preset.first, alts: [...(preset.first.alts || [])] },
      second: preset.second ? { ...preset.second, alts: [...(preset.second.alts || [])] } : { ...preset.first, alts: [] },
    };
    state.activeHalf = 'first';
    state.feedbackByRound[roundIdx] = preset;
    renderAll();
  }

  function clearFeedbackIfDraftChanged() {
    state.feedbackByRound[state.activeRound] = null;
  }

  function selectRound(idx) {
    state.activeRound = idx;
    state.activeHalf = 'first';
    state.otherMovesOpen = false;
    renderAll();
  }

  function lockCurrentDraft() {
    const r = getRound(state.activeRound);
    const draft = state.drafts[r.index];
    const matched = getRoundPresetMatch(r.index, draft);
    if (matched) {
      state.feedbackByRound[r.index] = matched;
    } else {
      // Visual showcase fallback for arbitrary custom chord edits
      state.feedbackByRound[r.index] = {
        kind: 'none',
        label: 'Custom Draft',
        mode: draft.mode,
        first: draft.first,
        second: draft.second,
        message: 'Design-preview note: live theory validation runs in Step 3. Pick any scored preset pill below to inspect Clash, 0-pt Coach, or Stamp Reveals!',
      };
    }
    renderAll();
  }

  function togglePlayback() {
    if (state.playing) {
      clearInterval(state.playTimer);
      state.playTimer = null;
      state.playing = false;
      state.playBar = 0;
      state.playBeat = 0;
      renderAll();
      return;
    }
    state.playing = true;
    state.playBar = 1;
    state.playBeat = 1;
    renderAll();
    state.playTimer = setInterval(() => {
      state.playBeat += 1;
      if (state.playBeat > 4) {
        state.playBeat = 1;
        state.playBar += 1;
        if (state.playBar > 8) state.playBar = 1;
      }
      renderSpotlightAndMelody();
      renderLeadSheet();
    }, 310);
  }

  function renderMoveEncyclopedia() {
    const filters = ['all', 'common', 'smooth', 'spicy', 'master'];
    const filterBar = $('moves-filter-bar');
    filterBar.innerHTML = '';
    filters.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-pill ${state.moveFilter === f ? 'is-' + f : ''}`;
      btn.textContent = f.toUpperCase();
      btn.addEventListener('click', () => {
        state.moveFilter = f;
        renderMoveEncyclopedia();
      });
      filterBar.appendChild(btn);
    });

    const grid = $('moves-grid');
    grid.innerHTML = '';
    CANONICAL_MOVES
      .filter((m) => state.moveFilter === 'all' || m.tier === state.moveFilter)
      .forEach((m) => {
        const card = document.createElement('article');
        card.className = 'move-card';
        card.innerHTML = `
          <img class="move-card-img" src="../../assets/badges/${m.moveId}.png" alt="${m.label} stamp">
          <div class="move-card-body">
            <div class="move-card-top">
              <h3 class="move-card-title">${m.label}</h3>
              <span class="tier-pill tier-${m.tier}">${m.tier} · ${m.base}</span>
            </div>
            <p class="move-card-desc">${m.explanation}</p>
            <span class="move-card-ex">${m.mode.toUpperCase()} · ${m.example}</span>
          </div>
        `;
        grid.appendChild(card);
      });
  }

  function renderFinaleModal() {
    const summary = computeSessionSummary();
    $('finale-total').textContent = String(summary.finaleTotal);
    $('finale-emoji-strip').textContent = summary.rows.map((x) => TIER_EMOJI[x.tier]).join(' ');

    $('btn-finale-vanilla').classList.toggle('is-active', state.finaleAbMode === 'vanilla');
    $('btn-finale-reharmed').classList.toggle('is-active', state.finaleAbMode === 'reharmed');

    const listEl = $('finale-rounds-list');
    listEl.innerHTML = '';
    const earnedMoveIds = [];

    summary.rows.forEach(({ round, fb, displayTotal, tier, moveId }) => {
      if (moveId && !earnedMoveIds.includes(moveId)) earnedMoveIds.push(moveId);
      const subText = state.finaleAbMode === 'vanilla'
        ? round.originalSymbol
        : fb.mode === 'split'
          ? `${chordToSymbol(fb.first)} | ${chordToSymbol(fb.second)}`
          : chordToSymbol(fb.first);
      const row = document.createElement('div');
      row.className = 'finale-round-row';
      row.innerHTML = `
        <div>
          <strong>R${round.index} · Bar 0${round.targetBar}</strong>
          <span class="mono-tag">${round.originalSymbol} → ${subText}</span>
        </div>
        <div>
          <span class="tier-pill tier-${tier}">${moveId ? MOVE_MAP[moveId].label : 'No Move'}</span>
          <strong>${displayTotal}</strong>
        </div>
      `;
      listEl.appendChild(row);
    });

    const stampsRow = $('finale-stamps-row');
    stampsRow.innerHTML = '';
    earnedMoveIds.forEach((id) => {
      const m = MOVE_MAP[id];
      const chip = document.createElement('div');
      chip.className = 'finale-stamp-chip';
      chip.innerHTML = `<img src="../../assets/badges/${id}.png" alt=""><span>${m.label}</span>`;
      stampsRow.appendChild(chip);
    });

    const lastMoveSlug = MOVE_MAP[earnedMoveIds[earnedMoveIds.length - 1] || 'coltrane-pivot']?.labSlug || 'tritone-sub';
    const bridgeUrl = `https://itailiors.github.io/reharm-lab/?tune=subsheet-0001&key=C&level=3&move=${lastMoveSlug}&tempo=96&play=1&from=subsheet`;
    $('bridge-url-preview').textContent = `Deep link contract: ${bridgeUrl}`;

    // Populate share scorecard text
    const cells = summary.rows.map((x) => `R${x.round.index} ${TIER_EMOJI[x.tier]}${x.fb.mode === 'split' ? '½' : ''}`).join(' · ');
    const moveNames = earnedMoveIds.slice(0, 3).map((id) => MOVE_MAP[id].label).join(' · ');
    $('share-card-text').textContent = `🎷 SUB SHEET #1 · "Porch Light" — ${summary.finaleTotal}/500\n${cells}\nMoves: ${moveNames}`;
  }

  function openModal(id) {
    if (id === 'drawer-moves') renderMoveEncyclopedia();
    if (id === 'modal-finale') renderFinaleModal();
    if (id === 'modal-share') renderFinaleModal();
    $(id).classList.remove('is-hidden');
  }

  function closeModal(id) {
    $(id).classList.add('is-hidden');
  }

  function renderAll() {
    renderHeaderAndPips();
    renderSpotlightAndMelody();
    renderLeadSheet();
    renderDock();
    renderFeedback();
  }

  function bindEvents() {
    const enterApp = (muted) => {
      state.muted = muted;
      $('icon-sound-on').classList.toggle('is-hidden', muted);
      $('icon-sound-muted').classList.toggle('is-hidden', !muted);
      $('cover-gate').classList.add('is-hidden');
      if (!muted && !state.playing) togglePlayback();
    };

    $('btn-unlock-audio').addEventListener('click', () => enterApp(false));
    $('btn-cover-muted').addEventListener('click', () => enterApp(true));
    $('btn-cover-howto').addEventListener('click', () => openModal('modal-howto'));
    $('btn-cover-theme').addEventListener('click', () => applyTheme(state.theme === 'paper' ? 'club' : 'paper'));
    $('btn-open-cover').addEventListener('click', () => $('cover-gate').classList.remove('is-hidden'));

    $('btn-theme-toggle').addEventListener('click', () => applyTheme(state.theme === 'paper' ? 'club' : 'paper'));
    $('btn-set-paper').addEventListener('click', () => applyTheme('paper'));
    $('btn-set-club').addEventListener('click', () => applyTheme('club'));

    $('btn-audio-toggle').addEventListener('click', () => {
      state.muted = !state.muted;
      $('icon-sound-on').classList.toggle('is-hidden', state.muted);
      $('icon-sound-muted').classList.toggle('is-hidden', !state.muted);
    });

    $('btn-mode-single').addEventListener('click', () => {
      const r = getRound(state.activeRound);
      if (!r.allowedModes.includes('single')) return;
      state.drafts[r.index].mode = 'single';
      state.activeHalf = 'first';
      clearFeedbackIfDraftChanged();
      renderAll();
    });

    $('btn-mode-split').addEventListener('click', () => {
      const r = getRound(state.activeRound);
      state.drafts[r.index].mode = 'split';
      clearFeedbackIfDraftChanged();
      renderAll();
    });

    $('btn-half-first').addEventListener('click', () => {
      state.activeHalf = 'first';
      renderAll();
    });
    $('btn-half-second').addEventListener('click', () => {
      state.activeHalf = 'second';
      renderAll();
    });

    $('btn-toggle-tensions').addEventListener('click', () => {
      state.tensionsOpen = !state.tensionsOpen;
      $('tension-drawer').classList.toggle('is-hidden', !state.tensionsOpen);
    });

    $('btn-ab-vanilla').addEventListener('click', () => {
      state.abMode = 'vanilla';
      renderAll();
    });
    $('btn-ab-sub').addEventListener('click', () => {
      state.abMode = 'sub';
      renderAll();
    });

    $('btn-play-chart').addEventListener('click', togglePlayback);
    $('btn-lock-sub').addEventListener('click', lockCurrentDraft);

    $('btn-open-moves').addEventListener('click', () => openModal('drawer-moves'));
    $('btn-open-stats').addEventListener('click', () => openModal('modal-stats'));
    $('btn-open-howto').addEventListener('click', () => openModal('modal-howto'));
    $('btn-open-finale').addEventListener('click', () => openModal('modal-finale'));
    $('btn-open-share').addEventListener('click', () => openModal('modal-share'));

    $('btn-finale-vanilla').addEventListener('click', () => {
      state.finaleAbMode = 'vanilla';
      renderFinaleModal();
    });
    $('btn-finale-reharmed').addEventListener('click', () => {
      state.finaleAbMode = 'reharmed';
      renderFinaleModal();
    });

    $('btn-copy-share').addEventListener('click', () => {
      const text = $('share-card-text').textContent;
      navigator.clipboard?.writeText(text).catch(() => {});
      $('btn-copy-share').textContent = '✓ Copied to Clipboard';
      setTimeout(() => { $('btn-copy-share').textContent = 'Copy Scorecard'; }, 1800);
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });
  }

  bindEvents();
  renderAll();
})();
