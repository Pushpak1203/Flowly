import { differenceInCalendarDays } from 'date-fns';
import {
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  PeriodRecord,
  parseCalendarDate,
  sortPeriodsAscending,
} from './prediction';
import { CyclePhase } from '../theme/tokens';

export interface PhaseInfo {
  phase: CyclePhase;
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  isPeriodDay: boolean;
  isFertileDay: boolean;
  isOvulationDay: boolean;
  ovulationDay: number;
  fertileStartDay: number;
  fertileEndDay: number;
}

/**
 * Derives the cycle phase, cycle day, period status, and fertile window for any date.
 */
export function getPhaseForDate(
  targetDateStr: string,
  periods: PeriodRecord[],
  averageCycleLength: number = DEFAULT_CYCLE_LENGTH,
  averagePeriodLength: number = DEFAULT_PERIOD_LENGTH
): PhaseInfo {
  const safeCycleLength = Math.max(
    15,
    Math.round(averageCycleLength || DEFAULT_CYCLE_LENGTH)
  );
  const safePeriodLength = Math.min(
    10,
    Math.max(2, Math.round(averagePeriodLength || DEFAULT_PERIOD_LENGTH))
  );

  // Ovulation typically occurs ~14 days before the end of the cycle
  const ovulationDay = Math.max(
    safePeriodLength + 2,
    Math.min(safeCycleLength - 5, safeCycleLength - 14)
  );
  const fertileStartDay = Math.max(safePeriodLength + 1, ovulationDay - 4);
  const fertileEndDay = Math.min(safeCycleLength - 1, ovulationDay + 1);

  const targetDate = parseCalendarDate(targetDateStr);
  const sorted = sortPeriodsAscending(periods);

  if (!targetDate || sorted.length === 0) {
    return {
      phase: 'follicular',
      cycleDay: 1,
      cycleLength: safeCycleLength,
      periodLength: safePeriodLength,
      isPeriodDay: false,
      isFertileDay: false,
      isOvulationDay: false,
      ovulationDay,
      fertileStartDay,
      fertileEndDay,
    };
  }

  // Find the most recent period starting on or before targetDate
  let anchorPeriod: PeriodRecord | null = null;
  let nextPeriod: PeriodRecord | null = null;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].startDate <= targetDateStr) {
      anchorPeriod = sorted[i];
      nextPeriod = sorted[i + 1] ?? null;
    } else {
      break;
    }
  }

  // Target date is before the earliest logged period: project backward cleanly
  if (!anchorPeriod) {
    const firstStart = parseCalendarDate(sorted[0].startDate)!;
    const diffBack = differenceInCalendarDays(targetDate, firstStart); // negative
    const modDay =
      (((diffBack % safeCycleLength) + safeCycleLength) % safeCycleLength) + 1;
    return buildPhaseInfoFromDay(
      modDay,
      safeCycleLength,
      safePeriodLength,
      ovulationDay,
      fertileStartDay,
      fertileEndDay,
      false
    );
  }

  const anchorStart = parseCalendarDate(anchorPeriod.startDate)!;
  const daysSinceStart = differenceInCalendarDays(targetDate, anchorStart);
  const rawCycleDay = daysSinceStart + 1;

  // Determine actual historical cycle length if bounded by a next period
  let effectiveCycleLength = safeCycleLength;
  if (nextPeriod) {
    const nextStart = parseCalendarDate(nextPeriod.startDate)!;
    const actualSpan = differenceInCalendarDays(nextStart, anchorStart);
    if (actualSpan >= 15 && actualSpan <= 90) {
      effectiveCycleLength = actualSpan;
    }
  }

  // Explicit end date overrides default period length for logged historical periods
  let explicitPeriodLength = safePeriodLength;
  let loggedPeriodDay = false;
  if (anchorPeriod.endDate) {
    const anchorEnd = parseCalendarDate(anchorPeriod.endDate);
    if (anchorEnd) {
      const span = differenceInCalendarDays(anchorEnd, anchorStart) + 1;
      if (span >= 1 && span <= 14) {
        explicitPeriodLength = span;
      }
    }
  }

  // For future dates beyond the current cycle, wrap modulo effectiveCycleLength
  const effectiveDay =
    rawCycleDay > effectiveCycleLength && !nextPeriod
      ? ((rawCycleDay - 1) % effectiveCycleLength) + 1
      : rawCycleDay;

  if (rawCycleDay >= 1 && rawCycleDay <= explicitPeriodLength) {
    loggedPeriodDay = true;
  }

  const adjOvulationDay = Math.max(
    explicitPeriodLength + 2,
    Math.min(effectiveCycleLength - 5, effectiveCycleLength - 14)
  );
  const adjFertileStart = Math.max(
    explicitPeriodLength + 1,
    adjOvulationDay - 4
  );
  const adjFertileEnd = Math.min(
    effectiveCycleLength - 1,
    adjOvulationDay + 1
  );

  return buildPhaseInfoFromDay(
    effectiveDay,
    effectiveCycleLength,
    explicitPeriodLength,
    adjOvulationDay,
    adjFertileStart,
    adjFertileEnd,
    loggedPeriodDay
  );
}

function buildPhaseInfoFromDay(
  cycleDay: number,
  cycleLength: number,
  periodLength: number,
  ovulationDay: number,
  fertileStartDay: number,
  fertileEndDay: number,
  loggedPeriodDay: boolean
): PhaseInfo {
  const isPeriodDay = loggedPeriodDay || cycleDay <= periodLength;
  const isOvulationDay =
    cycleDay >= ovulationDay - 1 && cycleDay <= ovulationDay + 1;
  const isFertileDay =
    !isPeriodDay && cycleDay >= fertileStartDay && cycleDay <= fertileEndDay;

  let phase: CyclePhase;
  if (isPeriodDay) {
    phase = 'menstrual';
  } else if (cycleDay < ovulationDay - 1) {
    phase = 'follicular';
  } else if (cycleDay <= ovulationDay + 1) {
    phase = 'ovulation';
  } else {
    phase = 'luteal';
  }

  return {
    phase,
    cycleDay,
    cycleLength,
    periodLength,
    isPeriodDay,
    isFertileDay,
    isOvulationDay,
    ovulationDay,
    fertileStartDay,
    fertileEndDay,
  };
}
