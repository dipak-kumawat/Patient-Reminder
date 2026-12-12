import { ReminderWithContext } from '../types/reminder';
import {
  ActiveAlarmPayload,
  getNativeAlarmModule,
  InitialNavTarget,
  NativeAlarmEvent,
} from './nativeAlarmBridge';

export const AlarmService = {
  async scheduleNativeReminder(reminder: ReminderWithContext): Promise<boolean> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return false;
    }

    const triggerAtMillis = new Date(reminder.triggerDatetime).getTime();
    const caseCreatedAtMillis = new Date(reminder.caseCreatedAt).getTime();

    if (Number.isNaN(triggerAtMillis) || triggerAtMillis <= Date.now()) {
      return false;
    }

    return mod.scheduleReminder({
      reminderId: reminder.id,
      androidAlarmId: reminder.androidAlarmId,
      triggerAtMillis,
      reminderType: reminder.reminderType,
      patientName: reminder.patientName,
      stageName: reminder.stageName,
      dueDatetime: reminder.dueDatetime,
      caseId: reminder.caseId,
      caseCreatedAtMillis: Number.isNaN(caseCreatedAtMillis)
        ? Date.now()
        : caseCreatedAtMillis,
      ringCount: reminder.ringCount,
    });
  },

  async cancelNativeAlarm(androidAlarmId: number): Promise<void> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return;
    }
    await mod.cancelAlarm(androidAlarmId);
  },

  async cancelNativeAlarms(androidAlarmIds: number[]): Promise<void> {
    if (androidAlarmIds.length === 0) {
      return;
    }
    const mod = getNativeAlarmModule();
    if (!mod) {
      return;
    }
    await mod.cancelAlarms(androidAlarmIds);
  },

  async acknowledgeAlarm(reminderId: string): Promise<boolean> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return true;
    }
    return mod.acknowledgeCurrentAlarm(reminderId);
  },

  async declineAlarm(reminderId: string): Promise<{
    nextRetryAtMillis: number;
    newRingCount: number;
    markedMissed: boolean;
  }> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return {
        nextRetryAtMillis: Date.now() + 5 * 60 * 1000,
        newRingCount: 1,
        markedMissed: false,
      };
    }
    return mod.declineCurrentAlarm(reminderId);
  },

  async drainPendingEvents(): Promise<NativeAlarmEvent[]> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return [];
    }
    try {
      return await mod.getPendingAlarmEvents();
    } catch {
      return [];
    }
  },

  async getActiveRingingAlarm(): Promise<ActiveAlarmPayload | null> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return null;
    }
    try {
      return await mod.getActiveRingingAlarm();
    } catch {
      return null;
    }
  },

  async getInitialNavigationTarget(): Promise<InitialNavTarget | null> {
    const mod = getNativeAlarmModule();
    if (!mod) {
      return null;
    }
    try {
      return await mod.getInitialNavigationTarget();
    } catch {
      return null;
    }
  },
};
