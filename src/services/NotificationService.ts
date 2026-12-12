import { reminderRepository } from '../database/repositories/reminderRepository';
import { AlarmService } from './AlarmService';

export const NotificationService = {
  async scheduleNotificationReminder(reminderId: string): Promise<boolean> {
    const reminder = await reminderRepository.getReminderById(reminderId);
    if (!reminder || reminder.reminderType !== 'NOTIFICATION') {
      return false;
    }
    const scheduled = await AlarmService.scheduleNativeReminder(reminder);
    if (scheduled) {
      await reminderRepository.updateReminderStatus(reminder.id, 'SCHEDULED');
    }
    return scheduled;
  },

  async cancelNotificationReminder(androidAlarmId: number): Promise<void> {
    await AlarmService.cancelNativeAlarm(androidAlarmId);
  },
};
