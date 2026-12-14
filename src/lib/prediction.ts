import {
  addDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
} from 'date-fns';

export interface PeriodRecord {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}

export type PredictionConfidence = 'High' | 'Medium' | 'Low';

export interface CyclePrediction {
  averageCycleLength: number;
  averagePeriodLength: number;
  standardDeviation: number;
  windowHalfWidth: number;
  expectedStartDate: string | null; // YYYY-MM-DD
  windowStartDate: string | null; // YYYY-MM-DD
  windowEndDate: string | null; // YYYY-MM-DD
  confidence: PredictionConfidence;
  completedCyclesCount: number;
  cycleLengths: number[];
  isIrregular: boolean;
  irregularityReason: string | null;
  lastVariationDays: number | null;
  hasSkippedPeriodGap: boolean;
}

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;
const MIN_PLAUSIBLE_CYCLE = 15;
const MAX_TRACKED_CYCLE = 90;

/**
 * Parses a YYYY-MM-DD string safely into a local Date at midday to avoid DST shifts.
 */
export function parseCalendarDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const parsed = parseISO(`${dateStr}T12:00:00`);
  return isValid(parsed) ? parsed : null;
}

export function formatCalendarDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayCalendarDate(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

export function sortPeriodsAscending(periods: PeriodRecord[]): PeriodRecord[] {
  return [...periods]
    .filter((p) => parseCalendarDate(p.startDate) !== null)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/**
 * Computes completed cycle lengths (in days) from consecutive period start dates.
 * Gaps longer than 90 days are flagged as skipped/unlogged periods rather than
 * distorting the cycle average.
 */
export function extractCycleIntervals(sortedPeriods: PeriodRecord[]): {
  cycleLengths: number[];
  hasSkippedPeriodGap: boolean;
} {
  const cycleLengths: number[] = [];
  let hasSkippedPeriodGap = false;

  for (let i = 1; i < sortedPeriods.length; i++) {
    const prev = parseCalendarDate(sortedPeriods[i - 1].startDate);
    const curr = parseCalendarDate(sortedPeriods[i].startDate);
    if (!prev || !curr) continue;

    const diff = differenceInCalendarDays(curr, prev);
    if (diff < MIN_PLAUSIBLE_CYCLE) {
      continue;
    }
    if (diff > MAX_TRACKED_CYCLE) {
      hasSkippedPeriodGap = true;
      continue;
    }
    cycleLengths.push(diff);
  }

  return { cycleLengths, hasSkippedPeriodGap };
}

/**
 * Computes the average period duration across recorded periods with an endDate,
 * falling back to `fallbackPeriodLength`.
 */
export function computeAveragePeriodLength(
  periods: PeriodRecord[],
  fallbackPeriodLength: number = DEFAULT_PERIOD_LENGTH
): number {
  const durations: number[] = [];
  for (const period of periods) {
    if (!period.endDate) continue;
    const start = parseCalendarDate(period.startDate);
    const end = parseCalendarDate(period.endDate);
    if (!start || !end) continue;
    const length = differenceInCalendarDays(end, start) + 1;
    if (length >= 1 && length <= 14) {
      durations.push(length);
    }
  }

  if (durations.length === 0) {
    return Math.min(10, Math.max(2, Math.round(fallbackPeriodLength)));
  }

  const recent = durations.slice(-6);
  const sum = recent.reduce((acc, v) => acc + v, 0);
  return Math.min(10, Math.max(2, Math.round(sum / recent.length)));
}

/**
 * Predicts the next period window using a recency-weighted average of the last
 * 3-6 completed cycles and +/- 1 standard deviation uncertainty window.
 */
export function predictNextCycle(
  periods: PeriodRecord[],
  fallbackCycleLength: number = DEFAULT_CYCLE_LENGTH,
  fallbackPeriodLength: number = DEFAULT_PERIOD_LENGTH
): CyclePrediction {
  const safeFallbackCycle = Math.min(
    60,
    Math.max(20, Math.round(fallbackCycleLength || DEFAULT_CYCLE_LENGTH))
  );
  const sorted = sortPeriodsAscending(periods);
  const avgPeriodLength = computeAveragePeriodLength(sorted, fallbackPeriodLength);

  if (sorted.length === 0) {
    return {
      averageCycleLength: safeFallbackCycle,
      averagePeriodLength: avgPeriodLength,
      standardDeviation: 0,
      windowHalfWidth: 3,
      expectedStartDate: null,
      windowStartDate: null,
      windowEndDate: null,
      confidence: 'Low',
      completedCyclesCount: 0,
      cycleLengths: [],
      isIrregular: false,
      irregularityReason: null,
      lastVariationDays: null,
      hasSkippedPeriodGap: false,
    };
  }

  const { cycleLengths, hasSkippedPeriodGap } = extractCycleIntervals(sorted);
  const recentCycles = cycleLengths.slice(-6);
  const lastPeriod = sorted[sorted.length - 1];
  const lastStart = parseCalendarDate(lastPeriod.startDate)!;

  if (recentCycles.length === 0) {
    const expected = addDays(lastStart, safeFallbackCycle);
    const windowHalfWidth = 3;
    return {
      averageCycleLength: safeFallbackCycle,
      averagePeriodLength: avgPeriodLength,
      standardDeviation: 0,
      windowHalfWidth,
      expectedStartDate: formatCalendarDate(expected),
      windowStartDate: formatCalendarDate(addDays(expected, -windowHalfWidth)),
      windowEndDate: formatCalendarDate(addDays(expected, windowHalfWidth)),
      confidence: 'Low',
      completedCyclesCount: 0,
      cycleLengths: [],
      isIrregular: hasSkippedPeriodGap,
      irregularityReason: hasSkippedPeriodGap
        ? 'A long gap between logged periods was detected. Keep logging or consider consulting a doctor if periods are frequently skipped.'
        : null,
      lastVariationDays: null,
      hasSkippedPeriodGap,
    };
  }

  // Recency-weighted mean: weights [1, 2, ..., n] so newer cycles weigh more
  let weightedSum = 0;
  let totalWeight = 0;
  recentCycles.forEach((len, idx) => {
    const weight = idx + 1;
    weightedSum += len * weight;
    totalWeight += weight;
  });
  const weightedMean = weightedSum / totalWeight;
  const averageCycleLength = Math.round(weightedMean);

  // Standard deviation across the recent completed cycles
  const unweightedMean =
    recentCycles.reduce((acc, v) => acc + v, 0) / recentCycles.length;
  const variance =
    recentCycles.reduce((acc, v) => acc + Math.pow(v - unweightedMean, 2), 0) /
    recentCycles.length;
  const standardDeviation = Number(Math.sqrt(variance).toFixed(2));

  const windowHalfWidth =
    recentCycles.length === 1 ? 3 : Math.max(1, Math.round(standardDeviation));

  let confidence: PredictionConfidence = 'Low';
  if (recentCycles.length >= 3 && standardDeviation <= 2) {
    confidence = 'High';
  } else if (recentCycles.length >= 2 && standardDeviation <= 4) {
    confidence = 'Medium';
  }

  const outOfRange = recentCycles.some((len) => len < 21 || len > 35);
  const highVariability = recentCycles.length >= 2 && standardDeviation > 4;
  const isIrregular = highVariability || outOfRange || hasSkippedPeriodGap;

  let irregularityReason: string | null = null;
  if (outOfRange) {
    irregularityReason =
      'One or more recent cycles fell outside the typical 21–35 day range. If this happens often, consider consulting a doctor.';
  } else if (highVariability) {
    irregularityReason =
      'Your cycle lengths varied by more than 4 days recently. If irregularity persists, consider consulting a doctor.';
  } else if (hasSkippedPeriodGap) {
    irregularityReason =
      'A skipped or unlogged period gap was noticed. If you frequently miss periods, consider consulting a doctor.';
  }

  const lastVariationDays =
    recentCycles.length >= 2
      ? Math.abs(
          recentCycles[recentCycles.length - 1] -
            recentCycles[recentCycles.length - 2]
        )
      : null;

  const expected = addDays(lastStart, averageCycleLength);

  return {
    averageCycleLength,
    averagePeriodLength: avgPeriodLength,
    standardDeviation,
    windowHalfWidth,
    expectedStartDate: formatCalendarDate(expected),
    windowStartDate: formatCalendarDate(addDays(expected, -windowHalfWidth)),
    windowEndDate: formatCalendarDate(addDays(expected, windowHalfWidth)),
    confidence,
    completedCyclesCount: recentCycles.length,
    cycleLengths: recentCycles,
    isIrregular,
    irregularityReason,
    lastVariationDays,
    hasSkippedPeriodGap,
  };
}
