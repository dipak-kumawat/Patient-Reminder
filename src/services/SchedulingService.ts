import { addDays } from 'date-fns';
import { setSetting } from '../database/db';
import { reminderRepository } from '../database/repositories/reminderRepository';
import { SEVEN_DAY_WINDOW_DAYS } from '../utils/constants';
import { isTimestampInPast, nowIsoUtc } from '../utils/dateUtils';
import { AlarmQueueService } from './AlarmQueueService';
import { AlarmService } from './AlarmService';

export interface SyncScheduleResult {
  scheduledCount: number;
  failedCount: number;
  errors: string[];
}

export const SchedulingService = {
  /**
   * Reconciles native events, marks stale unscheduled past reminders appropriately,
   * and schedules all eligible reminders within the next 7 days.
   */
  async reconcileSevenDaySchedule(): Promise<SyncScheduleResult> {
    const pendingEvents = await AlarmService.drainPendingEvents();
    if (pendingEvents.length > 0) {
      await AlarmQueueService.processNativeEvents(pendingEvents);
    }

    const windowEnd = addDays(new Date(), SEVEN_DAY_WINDOW_DAYS).toISOString();
    const eligible = await reminderRepository.getEligibleForRollingWindow(
      windowEnd,
    );

    const scheduledIds: string[] = [];
    const errors: string[] = [];
    let failedCount = 0;

    for (const rem of eligible) {
      if (isTimestampInPast(rem.triggerDatetime)) {
        await reminderRepository.updateReminderStatus(rem.id, 'MISSED');
        await reminderRepository.removeFromQueue(rem.id);
        continue;
      }

      try {
        const ok = await AlarmService.scheduleNativeReminder(rem);
        if (ok) {
          scheduledIds.push(rem.id);
        }
      } catch (err) {
        failedCount += 1;
        errors.push(
          err instanceof Error
            ? err.message
            : `Failed to schedule reminder ${rem.stageName}`,
        );
      }
    }

    await reminderRepository.markManyScheduled(scheduledIds);
    await setSetting('last_rolling_sync_at', nowIsoUtc());

    return {
      scheduledCount: scheduledIds.length,
      failedCount,
      errors,
    };
  },

  async cancelAlarms(alarmIds: number[]): Promise<void> {
    await AlarmService.cancelNativeAlarms(alarmIds);
  },
};
