/**
 * SUB SHEET audio engine: 100% client-side Tone.js, built on REHARM's Rhodes / bass / lead / brush-kit rig.
 *
 *  - Half-bar scheduling: one transport callback every 2 beats (beat 1 and beat 3) reads the LIVE chord plan,
 *    so Single <-> Split and Vanilla <-> Your Sub switch mid-loop, never restart the 8-bar loop, and never drift
 *    (the transport clock is the only clock).
 *  - Every chord onset crossfades between two keys buses in 15 ms, so a switch cannot click.
 *  - iOS silent-switch unlock on the first tap: navigator.audioSession = 'playback', a looping silent <audio>,
 *    Tone.start(); visibilitychange resumes the AudioContext.
 *  - Visual hooks (onBeat, onHalfBarChange, onTransportFrame) come from one requestAnimationFrame loop reading
 *    the transport position, or a performance.now() clock when the player stayed muted (no AudioContext needed).
 */
import {
  FMSynth, Filter, Gain, MembraneSynth, NoiseSynth, Part, PolySynth, Reverb, Synth, Tremolo, Volume,
  getContext, getDestination, getTransport, immediate, start as toneStart,
} from 'tone';
import type { LeadSheetChart } from '../core/types';
import {
  type ChartPlan, LOOP_BEATS, type MelodyEvent, activeNoteIds, barBeatAt, halfOfBeat, makeSilentWavDataUri,
  melodyEvents, secondsPerBeat, slotEvent,
} from './timeline';
import { voiceChord } from './voicing';

export interface AudioHooks {
  /** Every quarter note. bar 1..8, beat 1..4. Idempotent and allocation-free on the caller's side. */
  onBeat(bar: number, beat: 1 | 2 | 3 | 4): void;
  /** Crossing beat 1 or beat 3 of a bar. */
  onHalfBarChange(bar: number, half: 'first' | 'second'): void;
  /** Every animation frame while playing: loop position in beats and the melody notes sounding now. */
  onTransportFrame?(beatPos: number, activeNoteIds: string[]): void;
}

export type AudioStatus = 'locked' | 'ready';

const CROSSFADE = 0.015;
const WARM_VOICES = 7;
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const RHODES = {
  harmonicity: 3, modulationIndex: 2.2,
  oscillator: { type: 'sine' as const }, modulation: { type: 'sine' as const },
  envelope: { attack: 0.004, decay: 1.6, sustain: 0.32, release: 0.9 },
  modulationEnvelope: { attack: 0.002, decay: 0.35, sustain: 0.08, release: 0.5 },
};
const BELL = {
  harmonicity: 4, modulationIndex: 1.3,
  oscillator: { type: 'sine' as const }, modulation: { type: 'triangle' as const },
  envelope: { attack: 0.012, decay: 0.25, sustain: 0.62, release: 0.35 },
  modulationEnvelope: { attack: 0.004, decay: 0.18, sustain: 0.05, release: 0.25 },
};

interface Voices {
  rhodes: [PolySynth<FMSynth>, PolySynth<FMSynth>];
  buses: [Gain, Gain];
  lead: FMSynth;
  bass: Synth;
  kick: MembraneSynth;
  rim: NoiseSynth;
  hat: NoiseSynth;
  master: Volume;
}

export class SubSheetAudioEngine {
  private voices: Voices | null = null;
  private initPromise: Promise<void> | null = null;
  private silentEl: HTMLAudioElement | null = null;
  private chart: LeadSheetChart | null = null;
  private melody: MelodyEvent[] = [];
  private part: Part | null = null;
  /** The chord plan the scheduler reads at every half-bar slot. Swapped live. */
  private plan: ChartPlan = [];
  private activeBus = 0;
  /** Bar (0-based) whose single chord is currently ringing, to re-trigger it if the plan flips split -> single. */
  private ringingSingleBar = -1;
  private rafId = 0;
  private playing = false;
  private loop = true;
  private muted = false;
  private lastBeatKey = -1;
  private visualStart = 0;
  private lastLeadStart = 0;
  private stopListeners = new Set<() => void>();
  /** Counters for tests and the smoke check: how many chord onsets the scheduler fired. */
  chordOnsets = 0;

  constructor(private readonly hooks: AudioHooks) {
    if (typeof document !== 'undefined') {
      const el = document.createElement('audio');
      el.src = makeSilentWavDataUri();
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.setAttribute('aria-hidden', 'true');
      this.silentEl = el;
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  get status(): AudioStatus {
    return this.voices ? 'ready' : 'locked';
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  /**
   * MUST run synchronously inside a click or tap handler (iOS): audioSession 'playback', silent <audio> loop,
   * Tone.start(), then every audio node is allocated once.
   */
  unlock(): Promise<boolean> {
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch {
      /* older Safari */
    }
    try {
      void this.silentEl?.play().catch(() => undefined);
    } catch {
      /* autoplay blocked: Tone.start still unlocks Web Audio */
    }
    let started: Promise<void>;
    try {
      started = toneStart();
    } catch {
      return Promise.resolve(false);
    }
    return started.then(() => this.init()).then(() => true).catch(() => false);
  }

  private init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const master = new Volume(-4).toDestination();
      const lofi = new Filter({ frequency: 7800, type: 'lowpass', rolloff: -12 }).connect(master);
      const reverb = new Reverb({ decay: 2.4, wet: 0.2, preDelay: 0.01 }).connect(lofi);
      await reverb.ready;
      const tremolo = new Tremolo({ frequency: 3.6, depth: 0.22, spread: 60 }).connect(reverb).start();

      const mkRhodes = () => {
        const p = new PolySynth(FMSynth, RHODES);
        p.maxPolyphony = 24;
        p.volume.value = -7;
        return p;
      };
      const busA = new Gain(1).connect(tremolo);
      const busB = new Gain(0).connect(tremolo);
      const rhodesA = mkRhodes().connect(busA);
      const rhodesB = mkRhodes().connect(busB);

      const lead = new FMSynth(BELL).connect(reverb);
      lead.volume.value = -9;
      const bass = new Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.01, decay: 0.4, sustain: 0.55, release: 0.4 },
      }).connect(lofi);
      bass.volume.value = -13;
      const kick = new MembraneSynth({ pitchDecay: 0.03, octaves: 5, envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.1 } }).connect(lofi);
      kick.volume.value = -15;
      const rimFilter = new Filter({ frequency: 1900, type: 'bandpass', Q: 1.2 }).connect(reverb);
      const rim = new NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 } }).connect(rimFilter);
      rim.volume.value = -22;
      const hatFilter = new Filter({ frequency: 7000, type: 'highpass' }).connect(lofi);
      const hat = new NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.02 } }).connect(hatFilter);
      hat.volume.value = -34;

      // Warm a few voices per pool (near-zero release) so the first bars do not allocate.
      const t = immediate() + 0.05;
      for (const p of [rhodesA, rhodesB]) {
        p.set({ envelope: { release: 0.01 }, modulationEnvelope: { release: 0.01 } });
        p.triggerAttackRelease(Array.from({ length: WARM_VOICES }, (_, i) => midiHz(40 + i * 3)), 0.01, t, 0);
        p.set(RHODES);
      }

      this.voices = { rhodes: [rhodesA, rhodesB], buses: [busA, busB], lead, bass, kick, rim, hat, master };
      master.mute = this.muted;
      this.installTransport();
      if (this.chart) this.load(this.chart);
    })();
    return this.initPromise;
  }

  private installTransport(): void {
    const tr = getTransport();
    tr.cancel(0);
    tr.loop = this.loop;
    tr.setLoopPoints(0, '8m');
    const ppq = tr.PPQ;

    // Half-bar slots: beat 1 and beat 3 of every bar read the live plan.
    tr.scheduleRepeat((time) => {
      const v = this.voices;
      if (!v) return;
      const slotIdx = Math.round(tr.getTicksAtTime(time) / (ppq * 2)) % (LOOP_BEATS / 2);
      const bar0 = slotIdx >> 1;
      const slot = (slotIdx & 1) as 0 | 1;
      let ev = slotEvent(this.plan, bar0, slot);
      if (ev === null && slot === 1 && this.ringingSingleBar !== bar0) {
        // Plan flipped split -> single after beat 1 already played a 2-beat half chord: carry the bar through.
        const whole = slotEvent(this.plan, bar0, 0);
        if (whole) ev = { chord: whole.chord, beats: 2 };
      }
      if (slot === 0) this.ringingSingleBar = ev && ev.beats === 4 ? bar0 : -1;
      if (!ev) return;
      this.chordOnsets++;
      const spb = secondsPerBeat(tr.bpm.value);
      const next = 1 - this.activeBus;
      const [inBus, outBus] = [v.buses[next]!, v.buses[this.activeBus]!];
      outBus.gain.cancelScheduledValues(time);
      outBus.gain.setValueAtTime(outBus.gain.getValueAtTime(time), time);
      outBus.gain.linearRampToValueAtTime(0, time + CROSSFADE);
      v.rhodes[this.activeBus]!.releaseAll(time + CROSSFADE + 0.005);
      inBus.gain.cancelScheduledValues(time);
      inBus.gain.setValueAtTime(0, time);
      inBus.gain.linearRampToValueAtTime(1, time + CROSSFADE);
      this.activeBus = next;
      const voicing = voiceChord(ev.chord);
      const dur = ev.beats * spb * 0.97;
      v.rhodes[next]!.triggerAttackRelease(voicing.upper.map(midiHz), dur, time, 0.62);
      v.bass.triggerAttackRelease(midiHz(voicing.bass), dur * 0.88, time, 0.8);
    }, '2n', 0);

    // Brush kit: kick on 1 and 3, rim on 2 and 4, swung hat on the eighths.
    tr.scheduleRepeat((time) => {
      const v = this.voices;
      if (!v) return;
      const beat = Math.round(tr.getTicksAtTime(time) / ppq) % 4;
      if (beat === 0 || beat === 2) v.kick.triggerAttackRelease('C1', '8n', time, beat === 0 ? 0.9 : 0.6);
      else v.rim.triggerAttackRelease('16n', time, 0.5);
    }, '4n', 0);
    tr.scheduleRepeat((time) => {
      const eighth = Math.round(tr.getTicksAtTime(time) / (ppq / 2)) % 2;
      this.voices?.hat.triggerAttackRelease('32n', time, eighth ? 0.35 : 0.7);
    }, '8n', 0);

    // One-shot mode: stop at the end of bar 8.
    tr.schedule((time) => {
      if (!this.loop) {
        const delayMs = Math.max(0, (time - getContext().currentTime) * 1000);
        window.setTimeout(() => this.stop(), delayMs);
      }
    }, '8m');
  }

  /** Load a chart's melody and tempo. Allocates the Part here, never mid-loop. */
  load(chart: LeadSheetChart): void {
    this.chart = chart;
    this.melody = melodyEvents(chart);
    if (!this.voices) return;
    const tr = getTransport();
    tr.bpm.value = chart.tempo;
    this.part?.dispose();
    const spb = secondsPerBeat(chart.tempo);
    const events = this.melody.map((n) => ({
      time: `${Math.round(n.beatPos * tr.PPQ)}i`,
      midi: n.midi,
      dur: n.durationBeats * spb * 0.94,
      vel: n.accent ? 0.85 : 0.65,
    }));
    this.part = new Part((time, ev: (typeof events)[number]) => {
      const v = this.voices;
      if (!v) return;
      // The mono FM lead throws if a start is not strictly after the previous one: nudge it.
      const t = Math.max(time, this.lastLeadStart + 0.002);
      this.lastLeadStart = t;
      v.lead.triggerAttackRelease(midiHz(ev.midi), ev.dur, t, ev.vel);
    }, events).start(0);
  }

  /** Swap the chord plan. Takes effect at the next half-bar slot; the loop never restarts. */
  setPlan(plan: ChartPlan): void {
    this.plan = plan;
  }

  get currentPlan(): ChartPlan {
    return this.plan;
  }

  play(): void {
    if (this.playing) return;
    this.playing = true;
    this.lastBeatKey = -1;
    this.ringingSingleBar = -1;
    if (this.voices) {
      const tr = getTransport();
      tr.loop = this.loop;
      tr.position = 0;
      tr.start('+0.12');
    } else {
      this.visualStart = performance.now();
    }
    this.startFrames();
  }

  stop(): void {
    if (!this.playing) return;
    this.playing = false;
    if (this.voices) {
      getTransport().stop();
      this.voices.rhodes.forEach((r) => r.releaseAll());
      this.voices.lead.triggerRelease();
      this.voices.bass.triggerRelease();
    }
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.stopListeners.forEach((fn) => fn());
  }

  onStop(fn: () => void): () => void {
    this.stopListeners.add(fn);
    return () => this.stopListeners.delete(fn);
  }

  toggle(): boolean {
    if (this.playing) this.stop();
    else this.play();
    return this.playing;
  }

  setLoop(on: boolean): void {
    this.loop = on;
    if (this.voices) getTransport().loop = on;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.voices) this.voices.master.mute = m;
    try {
      getDestination().mute = m;
    } catch {
      /* context not created yet */
    }
  }

  // ---------------------------------------------------------------------------
  // One requestAnimationFrame loop: transport position -> hooks
  // ---------------------------------------------------------------------------

  private startFrames(): void {
    cancelAnimationFrame(this.rafId);
    const frame = () => {
      if (!this.playing) return;
      const beatPos = this.currentBeatPos();
      if (beatPos >= 0) {
        this.hooks.onTransportFrame?.(beatPos, activeNoteIds(this.melody, beatPos));
        this.emitBeats(beatPos);
      }
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private currentBeatPos(): number {
    if (this.voices) {
      const tr = getTransport();
      if (tr.state !== 'started') return -1;
      const ticks = tr.getTicksAtTime(immediate());
      return ((ticks / tr.PPQ) % LOOP_BEATS + LOOP_BEATS) % LOOP_BEATS;
    }
    const bpm = this.chart?.tempo ?? 96;
    const beats = (performance.now() - this.visualStart) / 1000 / secondsPerBeat(bpm);
    if (!this.loop && beats >= LOOP_BEATS) {
      queueMicrotask(() => this.stop());
      return -1;
    }
    return beats % LOOP_BEATS;
  }

  private emitBeats(beatPos: number): void {
    const key = Math.floor(beatPos);
    if (key === this.lastBeatKey) return;
    this.lastBeatKey = key;
    const { bar, beat } = barBeatAt(beatPos);
    if (beat === 1 || beat === 3) this.hooks.onHalfBarChange(bar, halfOfBeat(beat));
    this.hooks.onBeat(bar, beat);
  }

  private onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      return;
    }
    if (this.voices) {
      const ctx = getContext();
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    }
    if (this.playing) this.startFrames();
  };
}
