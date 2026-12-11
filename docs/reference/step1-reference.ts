// SUB SHEET Step 1 reference implementation of docs/STEP1_SPEC.md on the sample puzzle.
// Run: node step1-reference.ts (Node 24). Step 3's engine must reproduce every printed number.
// Step 1 reference check: implements the spec rules on the sample puzzle and prints every number.
// Throwaway; the real engine is Step 3.
const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const mod12 = (n: number) => ((n % 12) + 12) % 12;
const LET: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (s: string) => {
  const m = /^([A-G])([b#]*)/.exec(s)!;
  let p = LET[m[1]];
  for (const a of m[2]) p += a === "#" ? 1 : -1;
  return mod12(p);
};
const midiOf = (s: string) => {
  const m = /^([A-G][b#]*)(-?\d)$/.exec(s)!;
  return (Number(m[2]) + 1) * 12 + pcOf(m[1]);
};

type Kind = "maj" | "min" | "dom" | "hd" | "dim";
interface Ch { sym: string; root: number; iv: number[]; kind: Kind; dominant: boolean }
const TYPES: Record<string, [number[], Kind]> = {
  maj7: [[0, 4, 7, 11], "maj"], m7: [[0, 3, 7, 10], "min"], "7": [[0, 4, 7, 10], "dom"],
  m7b5: [[0, 3, 6, 10], "hd"], dim7: [[0, 3, 6, 9], "dim"],
};
const ch = (sym: string): Ch => {
  const m = /^([A-G][b#]?)(.*)$/.exec(sym)!;
  const [iv, kind] = TYPES[m[2]];
  return { sym, root: pcOf(m[1]), iv, kind, dominant: kind === "dom" };
};
const pcs = (c: Ch) => new Set(c.iv.map((i) => mod12(c.root + i)));
const has = (c: Ch, s: number) => c.iv.includes(s);
const third = (c: Ch) => mod12(c.root + (c.kind === "maj" || c.kind === "dom" ? 4 : 3));
const seventh = (c: Ch) => mod12(c.root + (c.kind === "maj" ? 11 : c.kind === "dim" ? 9 : 10));

// ---- legality (REHARM clashFor, plus the b9-must-resolve guard) ----
const resolvesDown = (c: Ch, next: Ch) => mod12(c.root - next.root) === 7 || mod12(c.root - next.root) === 1;
function clashFor(c: Ch, m: number, next: Ch): string | null {
  const set = pcs(c);
  if (set.has(m)) return null;
  const rel = mod12(m - c.root);
  if (c.dominant && (rel === 1 || rel === 8 || rel === 3)) {
    if (rel === 1 && !resolvesDown(c, next)) return "unresolved-b9";
    return null;
  }
  if (rel === 3 && has(c, 4) && !c.dominant) return "cross-relation";
  if (rel === 10 && has(c, 11)) return "cross-relation";
  for (const t of set) if (mod12(m - t) === 1) return "minor-9th";
  return null;
}
function colorPoints(c: Ch, m: number): number {
  const rel = mod12(m - c.root), dom = c.dominant, body = (s: number) => c.iv.includes(s);
  switch (rel) {
    case 0: return 0;
    case 1: return dom ? 4 : 0;
    case 2: return body(2) ? 2.5 : 4;
    case 3: return body(3) ? 2 : dom ? 4 : 0;
    case 4: return 2;
    case 5: return body(5) ? 2 : 3.5;
    case 6: return body(6) ? 2 : 5;
    case 7: return 1;
    case 8: return body(8) ? 2.5 : dom ? 4 : 3;
    case 9: return body(9) ? 3 : 4;
    case 10: return 3;
    default: return 3;
  }
}

interface Note { id: string; beat: number; pitch: string; dur: number; weight: "strong" | "passing" }
interface Sub { mode: "single" | "split"; a: string; b?: string }

function validate(bar: Note[], sub: Sub, next: Ch) {
  const halves = sub.mode === "single" ? [ch(sub.a)] : [ch(sub.a), ch(sub.b!)];
  const checked: { note: Note; chord: Ch }[] = [];
  for (const n of bar) {
    const split = sub.mode === "split";
    const boundary = split && (n.beat === 1 || n.beat === 3);
    if (n.weight !== "strong" && !boundary) continue;
    const onset = split && n.beat >= 3 ? 1 : 0;
    checked.push({ note: n, chord: halves[onset] });
    if (split && onset === 0 && n.beat + n.dur > 3 + 1e-9) checked.push({ note: n, chord: halves[1] });
  }
  for (let i = 0; i < checked.length; i++) {
    const { note, chord } = checked[i];
    const isLast = chord === halves[halves.length - 1];
    const nxt = isLast ? next : halves[1] ?? next;
    const why = clashFor(chord, pcOf(note.pitch), nxt);
    if (why) return { legal: false as const, why, note: note.pitch, chord: chord.sym };
  }
  return { legal: true as const, checked };
}

// ---- classification ----
const T = 0; // C major
const scale = new Set([0, 2, 4, 5, 7, 9, 11]);
const diatonic = (c: Ch) => [...pcs(c)].every((p) => scale.has(p));
const isMinorish = (c: Ch) => c.kind === "min" || c.kind === "hd";
const BASE: Record<string, number> = {
  "relative-sub": 22, "dim-v7": 58, "modal-interchange": 48, "secondary-dominant": 32, "chromatic-mediant": 72,
  "tritone-sub": 68, "altered-color": 44, "ii-v-split": 30, "backdoor-dominant": 80, "dim-passing-split": 54,
  "tritone-ii-v": 88, "coltrane-pivot": 92,
};
const ORDER = ["coltrane-pivot", "tritone-ii-v", "backdoor-dominant", "dim-passing-split", "ii-v-split", "chromatic-mediant",
  "tritone-sub", "dim-v7", "secondary-dominant", "modal-interchange", "altered-color", "relative-sub"];

function matches(O: Ch, N: Ch, sub: Sub): string[] {
  const out: string[] = [];
  if (sub.mode === "split") {
    const F = ch(sub.a), S = ch(sub.b!);
    if (F.kind === "maj" && S.dominant && F.root === mod12(N.root + 4) && S.root === mod12(N.root + 7) && N.kind === "maj") out.push("coltrane-pivot");
    if (isMinorish(F) && S.dominant && F.root === mod12(S.root + 7) && N.root === mod12(S.root - 1)) out.push("tritone-ii-v");
    if (isMinorish(F) && S.dominant && F.root === mod12(S.root + 7) && S.root === mod12(T + 10) && N.root === T) out.push("backdoor-dominant");
    if (F.root === O.root && F.kind === O.kind && S.kind === "dim" && S.root === mod12(F.root + 1) && N.root === mod12(S.root + 1)) out.push("dim-passing-split");
    if (isMinorish(F) && S.dominant && F.root === mod12(S.root + 7) && N.root === mod12(S.root + 5) && diatonic(N)) out.push("ii-v-split");
  } else {
    const X = ch(sub.a);
    const rel = mod12(X.root - T);
    if (O.root === T && X.kind === "maj" && [3, 4, 8, 9].includes(mod12(X.root - O.root))) out.push("chromatic-mediant");
    if (X.dominant && X.root === mod12(N.root + 1) && diatonic(N)) out.push("tritone-sub");
    const V = mod12(N.root + 7);
    if (X.kind === "dim" && pcs(X).has(mod12(V + 4)) && pcs(X).has(mod12(V + 10))) out.push("dim-v7");
    if (X.dominant && N.root === mod12(X.root + 5) && diatonic(N) && !(N.root === T && rel === 7)) out.push("secondary-dominant");
    const borrowed =
      (rel === 5 && X.kind === "min") || (rel === 8 && X.kind === "maj") || (rel === 10 && (X.dominant || X.kind === "maj")) ||
      (rel === 3 && X.kind === "maj") || (rel === 2 && X.kind === "hd");
    if (!diatonic(X) && borrowed && (mod12(O.root - T) !== 0 || (rel === 10 && N.root === T))) out.push("modal-interchange");
    if (X.root === O.root && X.kind === O.kind && /(#11|b9|#9|b13|#5)/.test(X.sym)) out.push("altered-color");
    const shared = [...pcs(O)].filter((p) => pcs(X).has(p)).length;
    if (!O.dominant && !X.dominant && (O.kind === "maj" || isMinorish(O)) && (X.kind === "maj" || isMinorish(X)) && diatonic(X) && shared >= 3 &&
      ((O.kind === "maj" && [mod12(O.root - 3), mod12(O.root + 4)].includes(X.root)) || (isMinorish(O) && X.root === mod12(O.root + 3)))) out.push("relative-sub");
  }
  return ORDER.filter((m) => out.includes(m));
}

// ---- scoring ----
const STEP = [2.4, 6, 5.8, 4.4, 4, 4.6, 1];
const dist = (a: number, b: number) => { const d = mod12(a - b); return Math.min(d, 12 - d); };
function score(bar: Note[], sub: Sub, O: Ch, N: Ch) {
  const hit = matches(O, N, sub);
  const move = hit[0] ?? "none";
  const base = move === "none" ? 0 : BASE[move];
  const halves = sub.mode === "single" ? [ch(sub.a)] : [ch(sub.a), ch(sub.b!)];
  const v = validate(bar, sub, N);
  let color = 0, vl = 0, avg = 0;
  if (v.legal) {
    const pts = v.checked.filter((c, i, a) => a.findIndex((d) => d.note.id === c.note.id) === i)
      .map((c) => colorPoints(c.chord, pcOf(c.note.pitch)));
    avg = pts.reduce((s, x) => s + x, 0) / pts.length;
    color = Math.round(10 * Math.min(1, avg / 4.4));
    const seq = [...halves, N];
    const sm: number[] = [];
    for (let i = 0; i < seq.length - 1; i++) {
      const a = seq[i], b = seq[i + 1];
      const common = [...pcs(b)].filter((p) => pcs(a).has(p)).length / Math.min(pcs(a).size, pcs(b).size);
      sm.push(0.5 * (STEP[dist(a.root, b.root)] / 6) + 0.5 * common);
    }
    const mean = sm.reduce((s, x) => s + x, 0) / sm.length;
    vl = Math.round(5 * Math.max(0, Math.min(1, (mean - 0.35) / 0.45)));
  }
  const raw = base + color + vl;
  return { move, hit, legal: v.legal, why: v.legal ? "" : `${v.why} ${v.note} vs ${v.chord}`, base, color, vl, avg: +avg.toFixed(2), total: move === "none" || !v.legal ? 0 : Math.min(100, raw), clamped: raw > 100 };
}

// ---- the sample puzzle ----
const n = (id: string, beat: number, pitch: string, dur: number, weight: "strong" | "passing" = "strong"): Note => ({ id, beat, pitch, dur, weight });
const bars: Record<number, { chord: string; notes: Note[] }> = {
  1: { chord: "Cmaj7", notes: [n("b1n1", 1, "G5", 2), n("b1n2", 3, "E5", 1), n("b1n3", 4, "D5", 0.5, "passing"), n("b1n4", 4.5, "C5", 0.5, "passing")] },
  3: { chord: "Dm7", notes: [n("b3n1", 1, "F5", 1.5), n("b3n2", 2.5, "E5", 0.5, "passing"), n("b3n3", 3, "D5", 1), n("b3n4", 4, "C5", 1)] },
  4: { chord: "G7", notes: [n("b4n1", 1, "F5", 2), n("b4n2", 3, "D5", 1), n("b4n3", 4, "B4", 1)] },
  6: { chord: "Fmaj7", notes: [n("b6n1", 1, "C5", 2), n("b6n2", 3, "F5", 1), n("b6n3", 4, "D5", 1)] },
  7: { chord: "G7", notes: [n("b7n1", 1, "B4", 2), n("b7n2", 3, "D5", 1), n("b7n3", 4, "F5", 1)] },
};
const nextOf: Record<number, string> = { 1: "Am7", 3: "G7", 4: "Cmaj7", 6: "G7", 7: "Cmaj7" };
const rounds: [number, number, Sub[]][] = [
  [1, 1, [{ mode: "single", a: "Em7" }, { mode: "single", a: "Bb7" }, { mode: "split", a: "Fm7", b: "Bb7" }, { mode: "single", a: "E7" }, { mode: "single", a: "Cmaj7" }, { mode: "single", a: "Fm7" }, { mode: "single", a: "Dm7" }]],
  [2, 3, [{ mode: "single", a: "Fmaj7" }, { mode: "single", a: "Ab7" }, { mode: "split", a: "Ebm7", b: "Ab7" }, { mode: "single", a: "Fm7" }]],
  [3, 4, [{ mode: "split", a: "Dm7", b: "G7" }, { mode: "single", a: "Db7" }, { mode: "split", a: "Abm7", b: "Db7" }, { mode: "single", a: "Bdim7" }, { mode: "split", a: "Fm7", b: "Bb7" }]],
  [4, 6, [{ mode: "single", a: "Dm7" }, { mode: "single", a: "Fm7" }, { mode: "split", a: "Ebm7", b: "Ab7" }, { mode: "single", a: "Ab7" }, { mode: "single", a: "D7" }]],
  [5, 7, [{ mode: "split", a: "Dm7", b: "G7" }, { mode: "split", a: "Fm7", b: "Bb7" }, { mode: "split", a: "Emaj7", b: "G7" }, { mode: "split", a: "Abm7", b: "Db7" }]],
];
let sessionBest = 0;
for (const [r, bar, subs] of rounds) {
  const O = ch(bars[bar].chord), N = ch(nextOf[bar]);
  console.log(`\nR${r} bar ${bar} ${O.sym} -> next ${N.sym}`);
  for (const s of subs) {
    const o = score(bars[bar].notes, s, O, N);
    const label = s.mode === "single" ? s.a : `${s.a} | ${s.b}`;
    console.log(`  ${label.padEnd(14)} ${o.legal ? "legal " : "ILLEGAL"} ${o.move.padEnd(18)} base ${String(o.base).padStart(2)} color ${o.color} (avg ${o.avg}) vl ${o.vl} total ${o.total}${o.clamped ? " clamped" : ""} also=${o.hit.slice(1).join(",")} ${o.why}`);
  }
}
void sessionBest; void midiOf; void NAMES; void third; void seventh;
