import { useMemo } from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { getPhaseForDate, PhaseInfo } from './phase';
import { parseCalendarDate, todayCalendarDate } from './prediction';
import { useFlowlyStore } from './store';
import { PhaseAccent, phaseAccents } from '../theme/tokens';
import tipsContent from '../content/tips.json';

export interface UsePhaseResult extends PhaseInfo {
  today: string;
  accent: PhaseAccent;
  dailyTip: string;
  daysUntilNextPeriod: number | null;
  isCurrentlyOnPeriod: boolean;
  inAppPeriodReminder: string | null;
}

/**
 * Deterministic index from YYYY-MM-DD so the daily tip changes smoothly each day.
 */
function dateSeed(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function usePhase(targetDate?: string): UsePhaseResult {
  const periods = useFlowlyStore((s) => s.periods);
  const prediction = useFlowlyStore((s) => s.prediction);
  const reminderSettings = useFlowlyStore((s) => s.reminderSettings);
  const notificationSync = useFlowlyStore((s) => s.notificationSync);

  const today = targetDate ?? todayCalendarDate();

  return useMemo(() => {
    const info = getPhaseForDate(
      today,
      periods,
      prediction.averageCycleLength,
      prediction.averagePeriodLength
    );
    const accent = phaseAccents[info.phase];
    const phaseTips = tipsContent[info.phase];
    const dailyTip = phaseTips[dateSeed(today) % phaseTips.length];

    let daysUntilNextPeriod: number | null = null;
    if (prediction.expectedStartDate) {
      const expected = parseCalendarDate(prediction.expectedStartDate);
      const todayParsed = parseCalendarDate(today);
      if (expected && todayParsed) {
        daysUntilNextPeriod = differenceInCalendarDays(expected, todayParsed);
      }
    }

    // Active period check: latest period has started <= today and either has no endDate (within 10d) or endDate >= today
    const latest = periods.length > 0 ? periods[periods.length - 1] : null;
    let isCurrentlyOnPeriod = false;
    if (latest && latest.startDate <= today) {
      if (latest.endDate) {
        isCurrentlyOnPeriod = latest.endDate >= today;
      } else {
        const s = parseCalendarDate(latest.startDate);
        const t = parseCalendarDate(today);
        if (s && t) {
          const d = differenceInCalendarDays(t, s);
          isCurrentlyOnPeriod = d >= 0 && d < prediction.averagePeriodLength;
        }
      }
    }

    // Fallback in-app banner when within reminder window and OS notifications are denied/unavailable
    let inAppPeriodReminder: string | null = null;
    if (
      reminderSettings.periodAlertEnabled &&
      daysUntilNextPeriod !== null &&
      daysUntilNextPeriod >= 0 &&
      daysUntilNextPeriod <= reminderSettings.periodDaysBefore &&
      notificationSync.permission !== 'granted'
    ) {
      inAppPeriodReminder =
        daysUntilNextPeriod === 0
          ? 'Your predicted period window starts today.'
          : `Heads-up: your predicted period window starts in ${daysUntilNextPeriod} ${
              daysUntilNextPeriod === 1 ? 'day' : 'days'
            }.`;
    }

    return {
      ...info,
      today,
      accent,
      dailyTip,
      daysUntilNextPeriod,
      isCurrentlyOnPeriod,
      inAppPeriodReminder,
    };
  }, [today, periods, prediction, reminderSettings, notificationSync.permission]);
}
