import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { addDays, setHours, setMilliseconds, setMinutes, setSeconds } from 'date-fns';
import { CyclePrediction, parseCalendarDate } from '../../lib/prediction';
import { ReminderSettings } from '../../lib/storage';
import { palette } from '../../theme/tokens';

export type NotificationPermissionState =
  | 'unknown'
  | 'granted'
  | 'denied'
  | 'error';

export interface NotificationSyncResult {
  permission: NotificationPermissionState;
  statusMessage: string;
  scheduledPeriodTriggerDate: string | null;
  errorDetail: string | null;
}

const CHANNEL_ID = 'flowly-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Flowly Cycle Reminders',
    // AndroidImportance.DEFAULT = 5
    importance: 5 as Notifications.AndroidImportance,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: palette.rose,
  });
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.granted || res.status === 'granted') {
      return 'granted';
    }
    return res.status === 'denied' ? 'denied' : 'unknown';
  } catch {
    return 'error';
  }
}

export async function requestNotificationPermission(): Promise<{
  permission: NotificationPermissionState;
  canAskAgain: boolean;
}> {
  try {
    await ensureAndroidNotificationChannel();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted || existing.status === 'granted') {
      return { permission: 'granted', canAskAgain: existing.canAskAgain };
    }
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    if (requested.granted || requested.status === 'granted') {
      return { permission: 'granted', canAskAgain: requested.canAskAgain };
    }
    return {
      permission: 'denied',
      canAskAgain: requested.canAskAgain,
    };
  } catch {
    return { permission: 'error', canAskAgain: false };
  }
}

/**
 * Cancels existing scheduled Flowly local reminders and reschedules based on
 * the current prediction window and user preferences. Never throws silently.
 */
export async function syncLocalReminders(
  settings: ReminderSettings,
  prediction: CyclePrediction,
  requestIfNeeded: boolean = false
): Promise<NotificationSyncResult> {
  try {
    const anyEnabled =
      settings.periodAlertEnabled ||
      settings.dailyLogEnabled ||
      settings.reliefReminderEnabled;

    // Always cancel old schedules first so predictions stay accurate
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!anyEnabled) {
      return {
        permission: await getNotificationPermissionState(),
        statusMessage: 'All local reminders are currently paused.',
        scheduledPeriodTriggerDate: null,
        errorDetail: null,
      };
    }

    let permState = await getNotificationPermissionState();
    if (permState !== 'granted' && requestIfNeeded) {
      const req = await requestNotificationPermission();
      permState = req.permission;
    }

    if (permState !== 'granted') {
      return {
        permission: permState,
        statusMessage:
          permState === 'denied'
            ? 'Notification permission is off. Flowly will remind you gently inside the app instead.'
            : 'Notification permission not granted yet. Enable notifications to receive local alerts.',
        scheduledPeriodTriggerDate: null,
        errorDetail:
          permState === 'denied' ? 'Permission denied by OS' : null,
      };
    }

    await ensureAndroidNotificationChannel();

    let scheduledPeriodTriggerDate: string | null = null;
    const now = new Date();

    // 1. Period-coming alert (1-5 days before predicted start)
    if (settings.periodAlertEnabled && prediction.expectedStartDate) {
      const expectedDate = parseCalendarDate(prediction.expectedStartDate);
      if (expectedDate) {
        let triggerDate = addDays(expectedDate, -settings.periodDaysBefore);
        triggerDate = setHours(triggerDate, 9);
        triggerDate = setMinutes(triggerDate, 0);
        triggerDate = setSeconds(triggerDate, 0);
        triggerDate = setMilliseconds(triggerDate, 0);

        if (triggerDate.getTime() > now.getTime()) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'Gentle heads-up from Flowly',
              body: `Your next period window begins in about ${settings.periodDaysBefore} ${
                settings.periodDaysBefore === 1 ? 'day' : 'days'
              }. Take good care of yourself.`,
              sound: 'default',
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: triggerDate,
              channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
            },
          });
          scheduledPeriodTriggerDate = triggerDate.toISOString();
        }
      }
    }

    // 2. Daily check-in reminder
    if (settings.dailyLogEnabled) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Flowly check-in',
          body: 'How is your body and heart feeling today? Take 10 seconds to log.',
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: settings.dailyLogHour,
          minute: settings.dailyLogMinute,
          channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
        },
      });
    }

    // 3. Relief & self-care reminder
    if (settings.reliefReminderEnabled) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Soft pause for care',
          body: 'Sip something warm, stretch your shoulders, or take two calm breaths.',
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 14,
          minute: 30,
          channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
        },
      });
    }

    return {
      permission: 'granted',
      statusMessage: 'Local reminders are scheduled on your device.',
      scheduledPeriodTriggerDate,
      errorDetail: null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to schedule local alerts';
    return {
      permission: 'error',
      statusMessage:
        'Local notification scheduling is unavailable in this environment; in-app reminder banners stay active.',
      scheduledPeriodTriggerDate: null,
      errorDetail: msg,
    };
  }
}
