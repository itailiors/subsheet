import { describe, expect, it } from 'vitest';
import { MIN_LEGAL_MOVES, REQUIRED_TIERS, auditChart, auditProblems } from '../src/core/audit';
import { buildRounds } from '../src/core/rounds';
import { CHART_BANK, PORCH_LIGHT, bankChartById } from '../src/data/charts';
import { PUZZLE } from './helpers';

describe('chart bank', () => {
  it('has Porch Light plus 30 original 8-bar charts with unique ids and titles', () => {
    expect(CHART_BANK).toHaveLength(31);
    expect(CHART_BANK.map((b) => b.chart.chartId)).toEqual(Array.from({ length: 31 }, (_, i) => `subsheet-${String(i + 1).padStart(4, '0')}`));
    expect(new Set(CHART_BANK.map((b) => b.chart.title)).size).toBe(31);
    for (const b of CHART_BANK) {
      expect(b.chart.bars).toHaveLength(8);
      expect(b.chart.rights.kind).toBe('original');
      expect(b.chart.key.mode).toBe('major');
      expect(b.chart.meter).toEqual([4, 4]);
      expect(b.roundBars).toHaveLength(5);
    }
  });
  it('#1 is the Step 1 sample puzzle, unchanged', () => {
    expect(CHART_BANK[0]!.chart).toBe(PORCH_LIGHT.chart);
    expect(PORCH_LIGHT.chart).toEqual(PUZZLE.chart);
    expect(buildRounds(CHART_BANK[0]!.chart, CHART_BANK[0]!.roundBars)).toEqual(PUZZLE.rounds);
    expect(bankChartById('subsheet-0001')).toBe(CHART_BANK[0]);
    expect(bankChartById('nope')).toBeUndefined();
  });
  it(`every round of every chart has >= ${MIN_LEGAL_MOVES} distinct legal moves incl. ${REQUIRED_TIERS.join(', ')}`, () => {
    const problems = CHART_BANK.flatMap((b) => auditProblems(auditChart(b.chart, b.roundBars)));
    expect(problems).toEqual([]);
  });
});
