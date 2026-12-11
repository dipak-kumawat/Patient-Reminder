import notifee, { Event, EventType } from '@notifee/react-native';
import { ALARM_ACTION_IDS } from '../constants/alarm';
import { alarmSchedulerService } from './alarmSchedulerService';
import { alarmSoundService } from './alarmSoundService';
import { alarmStorageService } from './alarmStorageService';

/**
 * Handles Notifee events when the app is backgrounded or terminated.
 * Registered at top-level in `index.js`.
 */
export async function handleNotifeeBackgroundEvent(event: Event): Promise<void> {
  const { type, detail } = event;
  const notification = detail.notification;
  const alarmId =
    typeof notification?.data?.alarmId === 'string'
      ? notification.data.alarmId
      : undefined;

  if (!alarmId) {
    return;
  }

  if (type === EventType.ACTION_PRESS) {
    const actionId = detail.pressAction?.id;

    if (actionId === ALARM_ACTION_IDS.DISMISS) {
      if (notification?.id) {
        await notifee.cancelNotification(notification.id);
      }
      await alarmSoundService.stopAlarm();

      const alarms = await alarmStorageService.loadAlarms();
      const target = alarms.find(item => item.id === alarmId);
      if (target && target.repeatDays.length === 0) {
        const updated = alarms.map(item =>
          item.id === alarmId
            ? {
                ...item,
                enabled: false,
                notificationIds: [],
                updatedAt: new Date().toISOString(),
              }
            : item,
        );
        await alarmStorageService.saveAlarms(updated);
      }
    } else if (actionId === ALARM_ACTION_IDS.SNOOZE) {
      if (notification?.id) {
        await notifee.cancelNotification(notification.id);
      }
      await alarmSoundService.stopAlarm();

      const alarms = await alarmStorageService.loadAlarms();
      const target = alarms.find(item => item.id === alarmId);
      if (target) {
        await alarmSchedulerService.scheduleSnooze(target);
      }
    }
  } else if (type === EventType.DISMISSED) {
    await alarmSoundService.stopAlarm();
  }
}

/**
 * Android Headless JS task invoked on device reboot or timezone change
 * by `AlarmBootReceiver` + `AlarmRescheduleService`.
 */
export async function handleAlarmRescheduleHeadlessTask(): Promise<void> {
  const alarms = await alarmStorageService.loadAlarms();
  if (alarms.length === 0) {
    return;
  }
  const reconciled = await alarmSchedulerService.reconcileAlarms(alarms);
  await alarmStorageService.saveAlarms(reconciled);
  await alarmStorageService.saveTimezoneOffset(new Date().getTimezoneOffset());
}
