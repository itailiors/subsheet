/**
 * The daily lead-sheet bank: "Porch Light" (docs/sample-puzzle-1.json) plus the 30 authored charts in
 * chartSpecs.ts, 31 in all. Chart ids are subsheet-0001 .. subsheet-0031; Reharm Lab bundles the same ids (Lab change L2).
 */
import sample from '../../docs/sample-puzzle-1.json';
import type { DailyPuzzle } from '../core/types';
import { type BankChart, compileChart } from './chartSource';
import { CHART_SPECS } from './chartSpecs';

/** Puzzle #1, with its hand-checked examples. */
export const PORCH_LIGHT = sample as unknown as DailyPuzzle;

export const CHART_BANK: readonly BankChart[] = [
  { chart: PORCH_LIGHT.chart, roundBars: [1, 3, 4, 6, 7], archetype: 'I-vi-ii-V' },
  ...CHART_SPECS.map((spec, i) => compileChart(i + 2, spec)),
];

export const bankChartById = (chartId: string): BankChart | undefined => CHART_BANK.find((b) => b.chart.chartId === chartId);
