import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidNotificationSetting,
  AndroidVisibility,
  AuthorizationStatus,
  RepeatFrequency,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import {
  ALARM_ACTION_IDS,
  ALARM_IOS_CATEGORY_ID,
  ALARM_NOTIFICATION_CHANNEL_ID,
  ALARM_NOTIFICATION_CHANNEL_NAME,
  ALARM_SOUNDS,
} from '../constants/alarm';
import { Alarm, AlarmPermissionStatus } from '../types/alarm';
import {
  formatAlarmTime,
  getNextOccurrenceForWeekday,
  getNextTriggerDate,
} from '../utils/alarmTime';

function buildDeterministicBaseId(alarmId: string): string {
  return `alarm_${alarmId}`;
}

function resolveNotificationSound(soundId: string): string {
  return (
    ALARM_SOUNDS.find(item => item.id === soundId)?.notificationSound ?? 'default'
  );
}

export const alarmSchedulerService = {
  /**
   * Initializes Android notification channel and iOS notification action categories.
   * Safe to call multiple times (idempotent).
   */
  async initialize(): Promise<void> {
    if (Platform.OS === 'android') {
      await notifee.createChannel({
        id: ALARM_NOTIFICATION_CHANNEL_ID,
        name: ALARM_NOTIFICATION_CHANNEL_NAME,
        importance: AndroidImportance.HIGH,
        visibility: AndroidVisibility.PUBLIC,
        sound: 'default',
        vibration: true,
        bypassDnd: true,
      });
    } else if (Platform.OS === 'ios') {
      await notifee.setNotificationCategories([
        {
          id: ALARM_IOS_CATEGORY_ID,
          actions: [
            {
              id: ALARM_ACTION_IDS.SNOOZE,
              title: 'Snooze',
            },
            {
              id: ALARM_ACTION_IDS.DISMISS,
              title: 'Dismiss',
              destructive: true,
            },
          ],
        },
      ]);
    }
  },

  /**
   * Checks notification, exact alarm (Android 12+), and battery optimization status.
   */
  async getPermissionStatus(): Promise<AlarmPermissionStatus> {
    const settings = await notifee.getNotificationSettings();
    const notificationsGranted =
      settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === AuthorizationStatus.PROVISIONAL;

    let exactAlarmGranted = true;
    let batteryOptimizationEnabled = false;

    if (Platform.OS === 'android') {
      exactAlarmGranted =
        settings.android.alarm === AndroidNotificationSetting.ENABLED;
      batteryOptimizationEnabled = await notifee.isBatteryOptimizationEnabled();
    }

    return {
      notificationsGranted,
      exactAlarmGranted,
      batteryOptimizationEnabled,
    };
  },

  /**
   * Requests notification permission (POST_NOTIFICATIONS on Android 13+ & UNUserNotificationCenter on iOS).
   */
  async requestPermissions(): Promise<AlarmPermissionStatus> {
    await notifee.requestPermission({
      sound: true,
      alert: true,
      badge: true,
      criticalAlert: true,
    });
    return this.getPermissionStatus();
  },

  async openExactAlarmSettings(): Promise<void> {
    if (Platform.OS === 'android') {
      await notifee.openAlarmPermissionSettings();
    }
  },

  async openBatteryOptimizationSettings(): Promise<void> {
    if (Platform.OS === 'android') {
      await notifee.openBatteryOptimizationSettings();
    }
  },

  async openNotificationSettings(): Promise<void> {
    await notifee.openNotificationSettings(
      Platform.OS === 'android' ? ALARM_NOTIFICATION_CHANNEL_ID : undefined,
    );
  },

  /**
   * Cancels all scheduled or displayed notifications belonging to an alarm,
   * preventing duplicate triggers across edits, toggles, and deletions.
   */
  async cancelAlarmNotifications(
    alarmId: string,
    knownIds: string[] = [],
  ): Promise<void> {
    const baseId = buildDeterministicBaseId(alarmId);
    const candidateIds = new Set<string>([
      ...knownIds,
      baseId,
      `${baseId}_snooze`,
      ...[0, 1, 2, 3, 4, 5, 6].map(day => `${baseId}_day_${day}`),
    ]);

    const pendingIds = await notifee.getTriggerNotificationIds();
    for (const id of pendingIds) {
      if (id.startsWith(`${baseId}_`) || id === baseId) {
        candidateIds.add(id);
      }
    }

    await Promise.all(
      Array.from(candidateIds).map(id => notifee.cancelNotification(id)),
    );
  },

  /**
   * Schedules an alarm's local trigger notifications.
   * Returns the list of scheduled notification IDs, or `[]` if disabled or expired.
   */
  async scheduleAlarm(alarm: Alarm): Promise<string[]> {
    await this.initialize();
    await this.cancelAlarmNotifications(alarm.id, alarm.notificationIds);

    if (!alarm.enabled) {
      return [];
    }

    const permissionStatus = await this.getPermissionStatus();
    if (!permissionStatus.notificationsGranted) {
      const updated = await this.requestPermissions();
      if (!updated.notificationsGranted) {
        throw new Error(
          'Notification permission is required to schedule alarms.',
        );
      }
    }

    const now = new Date();
    const repeatDays = [...new Set(alarm.repeatDays)].filter(
      d => d >= 0 && d <= 6,
    );
    const scheduledIds: string[] = [];

    if (repeatDays.length > 0) {
      for (const weekday of repeatDays) {
        const triggerDate = getNextOccurrenceForWeekday(
          weekday,
          alarm.hour,
          alarm.minute,
          now,
        );
        const notificationId = `${buildDeterministicBaseId(alarm.id)}_day_${weekday}`;
        await this.createTriggerForTimestamp(
          alarm,
          notificationId,
          triggerDate.getTime(),
          RepeatFrequency.WEEKLY,
        );
        scheduledIds.push(notificationId);
      }
      return scheduledIds;
    }

    const nextDate = getNextTriggerDate(alarm, now);
    if (!nextDate) {
      return [];
    }

    const notificationId = buildDeterministicBaseId(alarm.id);
    await this.createTriggerForTimestamp(
      alarm,
      notificationId,
      nextDate.getTime(),
      undefined,
    );
    scheduledIds.push(notificationId);
    return scheduledIds;
  },

  /**
   * Schedules a one-shot snooze notification `snoozeMinutes` from now.
   */
  async scheduleSnooze(alarm: Alarm): Promise<string> {
    await this.initialize();
    const snoozeId = `${buildDeterministicBaseId(alarm.id)}_snooze`;
    await notifee.cancelNotification(snoozeId);

    const snoozeMinutes = alarm.snoozeDuration || 5;
    const snoozeTimestamp = Date.now() + snoozeMinutes * 60_000;

    await this.createTriggerForTimestamp(
      alarm,
      snoozeId,
      snoozeTimestamp,
      undefined,
      true,
    );
    return snoozeId;
  },

  /**
   * Re-schedules all enabled alarms (used on app startup, timezone change, or Android boot restore).
   * Returns updated alarm objects with refreshed `notificationIds` and expired one-time alarms disabled.
   */
  async reconcileAlarms(alarms: Alarm[]): Promise<Alarm[]> {
    await this.initialize();
    const now = new Date();
    const updatedAlarms: Alarm[] = [];

    for (const alarm of alarms) {
      if (!alarm.enabled) {
        await this.cancelAlarmNotifications(alarm.id, alarm.notificationIds);
        updatedAlarms.push({ ...alarm, notificationIds: [] });
        continue;
      }

      const nextDate = getNextTriggerDate(alarm, now);
      if (!nextDate) {
        // One-time dated alarm has already elapsed.
        await this.cancelAlarmNotifications(alarm.id, alarm.notificationIds);
        updatedAlarms.push({
          ...alarm,
          enabled: false,
          notificationIds: [],
          updatedAt: new Date().toISOString(),
        });
        continue;
      }

      const ids = await this.scheduleAlarm(alarm);
      updatedAlarms.push({
        ...alarm,
        notificationIds: ids,
      });
    }

    return updatedAlarms;
  },

  async createTriggerForTimestamp(
    alarm: Alarm,
    notificationId: string,
    timestamp: number,
    repeatFrequency?: RepeatFrequency,
    isSnooze = false,
  ): Promise<void> {
    const { timeText, period } = formatAlarmTime(
      alarm.hour,
      alarm.minute,
      false,
    );
    const formattedTime = period ? `${timeText} ${period}` : timeText;
    const title = isSnooze
      ? `Snoozed: ${alarm.title}`
      : alarm.title || 'Alarm';
    const body = alarm.description?.trim()
      ? `${formattedTime} • ${alarm.description.trim()}`
      : `Scheduled for ${formattedTime}`;

    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp,
      repeatFrequency,
      alarmManager:
        Platform.OS === 'android'
          ? {
              type: AlarmType.SET_ALARM_CLOCK,
            }
          : undefined,
    };

    const sound = resolveNotificationSound(alarm.sound);

    await notifee.createTriggerNotification(
      {
        id: notificationId,
        title,
        body,
        data: {
          alarmId: alarm.id,
          sound: alarm.sound,
          vibration: alarm.vibration ? '1' : '0',
          snoozeDuration: String(alarm.snoozeDuration),
          isSnooze: isSnooze ? '1' : '0',
        },
        android: {
          channelId: ALARM_NOTIFICATION_CHANNEL_ID,
          category: AndroidCategory.ALARM,
          importance: AndroidImportance.HIGH,
          visibility: AndroidVisibility.PUBLIC,
          sound,
          loopSound: true,
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
          fullScreenAction: {
            id: 'default',
            launchActivity: 'default',
          },
          actions: [
            {
              title: `Snooze (${alarm.snoozeDuration}m)`,
              pressAction: {
                id: ALARM_ACTION_IDS.SNOOZE,
              },
            },
            {
              title: 'Dismiss',
              pressAction: {
                id: ALARM_ACTION_IDS.DISMISS,
                launchActivity: 'default',
              },
            },
          ],
          autoCancel: false,
          ongoing: true,
        },
        ios: {
          categoryId: ALARM_IOS_CATEGORY_ID,
          sound,
          interruptionLevel: 'timeSensitive',
          foregroundPresentationOptions: {
            banner: true,
            list: true,
            sound: true,
          },
        },
      },
      trigger,
    );
  },
};
