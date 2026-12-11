/**
 * Build-time chart audit: the checks every shipped chart must pass (tests/bank.test.ts runs it over the bank).
 *  1. authoring: parseable pitches, weights follow the rule, the original chart is legal under its own melody;
 *  2. slot structure: R1 tonic, R2 ii/IV into V, R3 and R5 V7 into I, R4 diatonic, five distinct bars;
 *  3. no dead-end rounds: every round has at least MIN_LEGAL_MOVES distinct legal named substitutions,
 *     including at least one Common, one Spicy and one Master.
 */
import { enumerateLegalMoves } from './examples';
import { chartAuthoringProblems } from './legality';
import { type RoundBars, buildRounds, roundSlotProblems } from './rounds';
import type { LeadSheetChart, MoveId, MoveTier } from './types';

export const MIN_LEGAL_MOVES = 5;
/** Tiers a round must offer (smooth is welcome but not guaranteed: the boss turnaround has no smooth move). */
export const REQUIRED_TIERS: readonly MoveTier[] = ['common', 'spicy', 'master'];

export interface RoundAudit {
  round: number;
  targetBar: number;
  /** Distinct legal submissions that play a named move. */
  legalCount: number;
  moveIds: MoveId[];
  tiers: MoveTier[];
  problems: string[];
}

export interface ChartAudit {
  chartId: string;
  title: string;
  problems: string[];
  rounds: RoundAudit[];
}

export function auditChart(chart: LeadSheetChart, roundBars: RoundBars): ChartAudit {
  const problems = chartAuthoringProblems(chart);
  const rounds = buildRounds(chart, roundBars);
  problems.push(...roundSlotProblems(chart, rounds));
  const audits = rounds.map((round): RoundAudit => {
    const legal = enumerateLegalMoves(chart, round);
    const tiers = [...new Set(legal.map((m) => m.tier))];
    const roundProblems: string[] = [];
    if (legal.length < MIN_LEGAL_MOVES) roundProblems.push(`only ${legal.length} legal named moves (need ${MIN_LEGAL_MOVES})`);
    for (const t of REQUIRED_TIERS) if (!tiers.includes(t)) roundProblems.push(`no legal ${t} move`);
    return {
      round: round.index,
      targetBar: round.targetBar,
      legalCount: legal.length,
      moveIds: [...new Set(legal.map((m) => m.moveId))],
      tiers,
      problems: roundProblems,
    };
  });
  return { chartId: chart.chartId, title: chart.title, problems, rounds: audits };
}

export const auditProblems = (a: ChartAudit): string[] => [
  ...a.problems.map((p) => `${a.chartId} ${a.title}: ${p}`),
  ...a.rounds.flatMap((r) => r.problems.map((p) => `${a.chartId} ${a.title} R${r.round} (bar ${r.targetBar}): ${p}`)),
];
