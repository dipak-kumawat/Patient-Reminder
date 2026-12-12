import { addMinutes } from 'date-fns';
import { reminderRepository } from '../database/repositories/reminderRepository';
import {
  ALARM_MAX_RERINGS,
  ALARM_RETRY_INTERVAL_MINUTES,
} from '../utils/constants';
import { AlarmService } from './AlarmService';
import { NativeAlarmEvent } from './nativeAlarmBridge';

export const AlarmQueueService = {
  async processNativeEvents(events: NativeAlarmEvent[]): Promise<void> {
    for (const event of events) {
      const reminder = await reminderRepository.getReminderById(event.reminderId);
      if (!reminder) {
        continue;
      }

      switch (event.eventType) {
        case 'ALARM_RINGING':
          await reminderRepository.updateReminderStatus(
            reminder.id,
            'RINGING',
            event.ringCount ?? reminder.ringCount,
          );
          await reminderRepository.enqueueAlarm(reminder.id, 'RINGING', null);
          break;

        case 'ALARM_ACCEPTED':
          await reminderRepository.updateReminderStatus(
            reminder.id,
            'ACKNOWLEDGED',
            event.ringCount ?? reminder.ringCount,
          );
          await reminderRepository.removeFromQueue(reminder.id);
          break;

        case 'ALARM_DECLINED': {
          const nextRingCount = event.ringCount ?? reminder.ringCount + 1;
          const nextRetryIso = event.nextRetryAtMillis
            ? new Date(event.nextRetryAtMillis).toISOString()
            : addMinutes(
                new Date(),
                ALARM_RETRY_INTERVAL_MINUTES,
              ).toISOString();

          await reminderRepository.updateReminderStatus(
            reminder.id,
            'SCHEDULED',
            nextRingCount,
            nextRetryIso,
          );
          await reminderRepository.moveQueueEntryToBack(
            reminder.id,
            nextRetryIso,
          );
          break;
        }

        case 'ALARM_MISSED':
          await reminderRepository.updateReminderStatus(
            reminder.id,
            'MISSED',
            event.ringCount ?? reminder.ringCount,
          );
          await reminderRepository.removeFromQueue(reminder.id);
          break;

        case 'NOTIFICATION_DELIVERED':
          await reminderRepository.updateReminderStatus(
            reminder.id,
            'ACKNOWLEDGED',
          );
          break;

        default:
          break;
      }
    }
  },

  async acknowledgeAlarm(reminderId: string): Promise<void> {
    await AlarmService.acknowledgeAlarm(reminderId);
    await reminderRepository.updateReminderStatus(reminderId, 'ACKNOWLEDGED');
    await reminderRepository.removeFromQueue(reminderId);
  },

  async declineAlarm(reminderId: string): Promise<{
    markedMissed: boolean;
    nextRetryAt: string | null;
    newRingCount: number;
  }> {
    const reminder = await reminderRepository.getReminderById(reminderId);
    if (!reminder) {
      throw new Error('Reminder record not found.');
    }

    const nativeResult = await AlarmService.declineAlarm(reminderId);

    if (nativeResult.markedMissed || reminder.ringCount >= ALARM_MAX_RERINGS) {
      await reminderRepository.updateReminderStatus(
        reminderId,
        'MISSED',
        nativeResult.newRingCount,
      );
      await reminderRepository.removeFromQueue(reminderId);
      return {
        markedMissed: true,
        nextRetryAt: null,
        newRingCount: nativeResult.newRingCount,
      };
    }

    const nextRetryIso = new Date(nativeResult.nextRetryAtMillis).toISOString();
    await reminderRepository.updateReminderStatus(
      reminderId,
      'SCHEDULED',
      nativeResult.newRingCount,
      nextRetryIso,
    );
    await reminderRepository.moveQueueEntryToBack(reminderId, nextRetryIso);

    return {
      markedMissed: false,
      nextRetryAt: nextRetryIso,
      newRingCount: nativeResult.newRingCount,
    };
  },
};
