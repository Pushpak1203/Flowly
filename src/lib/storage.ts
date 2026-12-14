import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { PeriodRecord } from './prediction';

export type FlowLevel = 'Light' | 'Medium' | 'Heavy';
export type MoodId = 'Calm' | 'Happy' | 'Tired' | 'Sensitive' | 'Low';

export interface DailyLog {
  date: string; // YYYY-MM-DD
  flow?: FlowLevel | null;
  symptoms: string[];
  mood?: MoodId | null;
  painLevel?: number | null; // 1..10
  notes?: string;
}

export interface ReminderSettings {
  periodAlertEnabled: boolean;
  periodDaysBefore: 1 | 2 | 3 | 4 | 5;
  dailyLogEnabled: boolean;
  dailyLogHour: number; // 0..23
  dailyLogMinute: number; // 0..59
  reliefReminderEnabled: boolean;
}

export interface PersistedFlowlyData {
  version: 1;
  hasCompletedOnboarding: boolean;
  defaultCycleLength: number;
  defaultPeriodLength: number;
  periods: PeriodRecord[];
  dailyLogs: Record<string, DailyLog>;
  reminderSettings: ReminderSettings;
  completedSwaps: string[];
}

export const STORAGE_KEY = '@flowly/state/v1';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  periodAlertEnabled: true,
  periodDaysBefore: 2,
  dailyLogEnabled: true,
  dailyLogHour: 20,
  dailyLogMinute: 0,
  reliefReminderEnabled: false,
};

export const INITIAL_PERSISTED_DATA: PersistedFlowlyData = {
  version: 1,
  hasCompletedOnboarding: false,
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  periods: [],
  dailyLogs: {},
  reminderSettings: DEFAULT_REMINDER_SETTINGS,
  completedSwaps: [],
};

export async function loadPersistedData(): Promise<PersistedFlowlyData> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return INITIAL_PERSISTED_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedFlowlyData>;
    return {
      version: 1,
      hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
      defaultCycleLength:
        typeof parsed.defaultCycleLength === 'number'
          ? parsed.defaultCycleLength
          : 28,
      defaultPeriodLength:
        typeof parsed.defaultPeriodLength === 'number'
          ? parsed.defaultPeriodLength
          : 5,
      periods: Array.isArray(parsed.periods) ? parsed.periods : [],
      dailyLogs:
        parsed.dailyLogs && typeof parsed.dailyLogs === 'object'
          ? parsed.dailyLogs
          : {},
      reminderSettings: {
        ...DEFAULT_REMINDER_SETTINGS,
        ...(parsed.reminderSettings ?? {}),
      },
      completedSwaps: Array.isArray(parsed.completedSwaps)
        ? parsed.completedSwaps
        : [],
    };
  } catch {
    return INITIAL_PERSISTED_DATA;
  }
}

export async function savePersistedData(
  data: PersistedFlowlyData
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function clearPersistedData(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export async function exportFlowlyDataAsJson(
  data: PersistedFlowlyData
): Promise<{ uri: string; shared: boolean }> {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'Flowly',
    privacyNote: 'Exported directly from your device. Flowly has no servers.',
    data,
  };
  const jsonString = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.document, `flowly-export-${stamp}.json`);
  file.create({ intermediates: true, overwrite: true });
  await file.write(jsonString);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export Flowly cycle data',
      UTI: 'public.json',
    });
  }
  return { uri: file.uri, shared: canShare };
}
