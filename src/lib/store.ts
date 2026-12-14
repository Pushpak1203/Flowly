import { create } from 'zustand';
import { addDays, differenceInCalendarDays } from 'date-fns';
import {
  CyclePrediction,
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  PeriodRecord,
  formatCalendarDate,
  parseCalendarDate,
  predictNextCycle,
  sortPeriodsAscending,
  todayCalendarDate,
} from './prediction';
import {
  DEFAULT_REMINDER_SETTINGS,
  DailyLog,
  FlowLevel,
  INITIAL_PERSISTED_DATA,
  MoodId,
  PersistedFlowlyData,
  ReminderSettings,
  clearPersistedData,
  loadPersistedData,
  savePersistedData,
} from './storage';
import {
  NotificationSyncResult,
  requestNotificationPermission,
  syncLocalReminders,
} from '../features/reminders/notifications';
import { syncClient } from './syncBridge';

interface FlowlyStore extends PersistedFlowlyData {
  hydrated: boolean;
  prediction: CyclePrediction;
  notificationSync: NotificationSyncResult;
  toastMessage: string | null;

  hydrate: () => Promise<void>;
  completeOnboarding: (input: {
    lastPeriodStart: string;
    cycleLength: number;
    periodLength: number;
    reminderDaysBefore: 1 | 2 | 3 | 4 | 5;
  }) => Promise<void>;
  logPeriodStarted: (dateStr?: string) => Promise<void>;
  logPeriodEnded: (dateStr?: string) => Promise<void>;
  upsertDailyLog: (
    dateStr: string,
    patch: Partial<Omit<DailyLog, 'date'>>
  ) => Promise<void>;
  toggleSymptom: (dateStr: string, symptom: string) => Promise<void>;
  setFlowLevel: (dateStr: string, flow: FlowLevel | null) => Promise<void>;
  setMood: (dateStr: string, mood: MoodId) => Promise<void>;
  setPainLevel: (dateStr: string, painLevel: number) => Promise<void>;
  toggleCravingSwap: (swapId: string) => Promise<void>;
  updateReminderSettings: (
    patch: Partial<ReminderSettings>,
    requestPermission?: boolean
  ) => Promise<NotificationSyncResult>;
  requestNotificationsManually: () => Promise<NotificationSyncResult>;
  resetAllData: () => Promise<void>;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

function toPersisted(state: FlowlyStore): PersistedFlowlyData {
  return {
    version: 1,
    hasCompletedOnboarding: state.hasCompletedOnboarding,
    defaultCycleLength: state.defaultCycleLength,
    defaultPeriodLength: state.defaultPeriodLength,
    periods: state.periods,
    dailyLogs: state.dailyLogs,
    reminderSettings: state.reminderSettings,
    completedSwaps: state.completedSwaps,
  };
}

function recomputePrediction(
  periods: PeriodRecord[],
  defaultCycleLength: number,
  defaultPeriodLength: number
): CyclePrediction {
  return predictNextCycle(periods, defaultCycleLength, defaultPeriodLength);
}

let toastTimeout: ReturnType<typeof setTimeout> | null = null;

export const useFlowlyStore = create<FlowlyStore>((set, get) => ({
  ...INITIAL_PERSISTED_DATA,
  hydrated: false,
  prediction: predictNextCycle([], DEFAULT_CYCLE_LENGTH, DEFAULT_PERIOD_LENGTH),
  notificationSync: {
    permission: 'unknown',
    statusMessage: 'Checking notification permissions...',
    scheduledPeriodTriggerDate: null,
    errorDetail: null,
  },
  toastMessage: null,

  showToast: (msg: string) => {
    if (toastTimeout) clearTimeout(toastTimeout);
    set({ toastMessage: msg });
    toastTimeout = setTimeout(() => {
      set({ toastMessage: null });
    }, 2400);
  },

  clearToast: () => set({ toastMessage: null }),

  hydrate: async () => {
    const data = await loadPersistedData();
    const prediction = recomputePrediction(
      data.periods,
      data.defaultCycleLength,
      data.defaultPeriodLength
    );
    set({
      ...data,
      hydrated: true,
      prediction,
    });
    await syncClient.initialize().catch(() => {});
    if (data.hasCompletedOnboarding) {
      const syncRes = await syncLocalReminders(
        data.reminderSettings,
        prediction,
        false
      );
      set({ notificationSync: syncRes });
    }
  },

  completeOnboarding: async ({
    lastPeriodStart,
    cycleLength,
    periodLength,
    reminderDaysBefore,
  }) => {
    const id = `period-${lastPeriodStart}`;
    const startParsed = parseCalendarDate(lastPeriodStart);
    const computedEnd = startParsed
      ? formatCalendarDate(addDays(startParsed, periodLength - 1))
      : undefined;

    // Keep computed endDate only if it is already in the past; if still active today, leave open
    const today = todayCalendarDate();
    const endDate =
      computedEnd && computedEnd < today ? computedEnd : undefined;

    const periods: PeriodRecord[] = [{ id, startDate: lastPeriodStart, endDate }];
    const reminderSettings: ReminderSettings = {
      ...DEFAULT_REMINDER_SETTINGS,
      periodDaysBefore: reminderDaysBefore,
    };
    const prediction = recomputePrediction(periods, cycleLength, periodLength);

    set({
      hasCompletedOnboarding: true,
      defaultCycleLength: cycleLength,
      defaultPeriodLength: periodLength,
      periods,
      reminderSettings,
      prediction,
    });

    await savePersistedData(toPersisted(get()));
    const syncRes = await syncLocalReminders(reminderSettings, prediction, true);
    set({ notificationSync: syncRes });
  },

  logPeriodStarted: async (dateStr = todayCalendarDate()) => {
    const state = get();
    const sorted = sortPeriodsAscending(state.periods);

    // Avoid duplicate start within 5 days of an existing start
    const nearby = sorted.find((p) => {
      const a = parseCalendarDate(p.startDate);
      const b = parseCalendarDate(dateStr);
      return a && b ? Math.abs(differenceInCalendarDays(b, a)) <= 5 : false;
    });

    let updatedPeriods: PeriodRecord[];
    if (nearby) {
      updatedPeriods = sorted.map((p) =>
        p.id === nearby.id ? { ...p, startDate: dateStr, endDate: undefined } : p
      );
    } else {
      updatedPeriods = sortPeriodsAscending([
        ...sorted,
        { id: `period-${dateStr}-${Date.now()}`, startDate: dateStr },
      ]);
    }

    // Ensure at least light/medium flow entry on that day if not set
    const existingLog = state.dailyLogs[dateStr] ?? {
      date: dateStr,
      symptoms: [],
    };
    const updatedLogs = {
      ...state.dailyLogs,
      [dateStr]: {
        ...existingLog,
        flow: existingLog.flow ?? ('Medium' as FlowLevel),
      },
    };

    const prediction = recomputePrediction(
      updatedPeriods,
      state.defaultCycleLength,
      state.defaultPeriodLength
    );

    set({
      periods: updatedPeriods,
      dailyLogs: updatedLogs,
      prediction,
    });

    await savePersistedData(toPersisted(get()));
    const latest = updatedPeriods[updatedPeriods.length - 1];
    if (latest && syncClient.getStatus().encryptionActive) {
      syncClient
        .enqueueAndSync({
          recordId: `period:${latest.id}`,
          plaintext: latest,
        })
        .catch(() => {});
    }
    const syncRes = await syncLocalReminders(
      state.reminderSettings,
      prediction,
      false
    );
    set({ notificationSync: syncRes });
  },

  logPeriodEnded: async (dateStr = todayCalendarDate()) => {
    const state = get();
    const sorted = sortPeriodsAscending(state.periods);
    if (sorted.length === 0) return;

    // Find the latest period that started on or before dateStr
    let targetIdx = -1;
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i].startDate <= dateStr) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1) return;

    const target = sorted[targetIdx];
    const startParsed = parseCalendarDate(target.startDate);
    const endParsed = parseCalendarDate(dateStr);
    if (!startParsed || !endParsed) return;
    if (differenceInCalendarDays(endParsed, startParsed) > 14) return;

    const updatedPeriods = sorted.map((p, idx) =>
      idx === targetIdx ? { ...p, endDate: dateStr } : p
    );

    const prediction = recomputePrediction(
      updatedPeriods,
      state.defaultCycleLength,
      state.defaultPeriodLength
    );

    set({
      periods: updatedPeriods,
      prediction,
    });

    await savePersistedData(toPersisted(get()));
    const latest = updatedPeriods[updatedPeriods.length - 1];
    if (latest && syncClient.getStatus().encryptionActive) {
      syncClient
        .enqueueAndSync({
          recordId: `period:${latest.id}`,
          plaintext: latest,
        })
        .catch(() => {});
    }
    const syncRes = await syncLocalReminders(
      state.reminderSettings,
      prediction,
      false
    );
    set({ notificationSync: syncRes });
  },

  upsertDailyLog: async (dateStr, patch) => {
    const state = get();
    const current: DailyLog = state.dailyLogs[dateStr] ?? {
      date: dateStr,
      symptoms: [],
    };
    const nextLog: DailyLog = {
      ...current,
      ...patch,
      date: dateStr,
      symptoms: patch.symptoms ?? current.symptoms,
    };
    const dailyLogs = {
      ...state.dailyLogs,
      [dateStr]: nextLog,
    };
    set({ dailyLogs });
    await savePersistedData(toPersisted(get()));
    if (syncClient.getStatus().encryptionActive) {
      syncClient
        .enqueueAndSync({
          recordId: `log:${dateStr}`,
          plaintext: nextLog,
        })
        .catch(() => {});
    }
  },

  toggleSymptom: async (dateStr, symptom) => {
    const state = get();
    const current = state.dailyLogs[dateStr] ?? {
      date: dateStr,
      symptoms: [],
    };
    const exists = current.symptoms.includes(symptom);
    const nextSymptoms = exists
      ? current.symptoms.filter((s) => s !== symptom)
      : [...current.symptoms, symptom];
    await get().upsertDailyLog(dateStr, { symptoms: nextSymptoms });
  },

  setFlowLevel: async (dateStr, flow) => {
    await get().upsertDailyLog(dateStr, { flow });
  },

  setMood: async (dateStr, mood) => {
    await get().upsertDailyLog(dateStr, { mood });
  },

  setPainLevel: async (dateStr, painLevel) => {
    await get().upsertDailyLog(dateStr, { painLevel });
  },

  toggleCravingSwap: async (swapId) => {
    const state = get();
    const exists = state.completedSwaps.includes(swapId);
    const completedSwaps = exists
      ? state.completedSwaps.filter((id) => id !== swapId)
      : [...state.completedSwaps, swapId];
    set({ completedSwaps });
    await savePersistedData(toPersisted(get()));
  },

  updateReminderSettings: async (patch, requestPermission = true) => {
    const state = get();
    const reminderSettings: ReminderSettings = {
      ...state.reminderSettings,
      ...patch,
    };
    set({ reminderSettings });
    await savePersistedData(toPersisted(get()));

    const syncRes = await syncLocalReminders(
      reminderSettings,
      state.prediction,
      requestPermission
    );
    set({ notificationSync: syncRes });
    return syncRes;
  },

  requestNotificationsManually: async () => {
    const state = get();
    await requestNotificationPermission();
    const syncRes = await syncLocalReminders(
      state.reminderSettings,
      state.prediction,
      true
    );
    set({ notificationSync: syncRes });
    return syncRes;
  },

  resetAllData: async () => {
    await clearPersistedData();
    try {
      const Notifications = await import('expo-notifications');
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // Ignore if notifications module unavailable
    }
    set({
      ...INITIAL_PERSISTED_DATA,
      hydrated: true,
      prediction: predictNextCycle(
        [],
        DEFAULT_CYCLE_LENGTH,
        DEFAULT_PERIOD_LENGTH
      ),
      notificationSync: {
        permission: 'unknown',
        statusMessage: 'Notifications reset.',
        scheduledPeriodTriggerDate: null,
        errorDetail: null,
      },
    });
  },
}));
