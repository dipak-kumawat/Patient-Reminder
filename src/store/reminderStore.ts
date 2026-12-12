import { create } from 'zustand';
import { reminderRepository } from '../database/repositories/reminderRepository';
import { AlarmQueueService } from '../services/AlarmQueueService';
import { AlarmService } from '../services/AlarmService';
import {
  SchedulingService,
  SyncScheduleResult,
} from '../services/SchedulingService';
import { ReminderWithContext } from '../types/reminder';

interface ReminderState {
  upcomingReminders: ReminderWithContext[];
  historyReminders: ReminderWithContext[];
  caseReminders: ReminderWithContext[];
  loading: boolean;
  error: string | null;
  fetchUpcomingReminders: () => Promise<void>;
  fetchReminderHistory: () => Promise<void>;
  fetchRemindersByCase: (caseId: string) => Promise<void>;
  scheduleReminder: (reminderId: string) => Promise<boolean>;
  cancelReminder: (reminderId: string) => Promise<void>;
  acknowledgeAlarm: (reminderId: string) => Promise<void>;
  declineAlarm: (reminderId: string) => Promise<{
    markedMissed: boolean;
    nextRetryAt: string | null;
    newRingCount: number;
  }>;
  markReminderMissed: (reminderId: string) => Promise<void>;
  syncRollingSchedule: () => Promise<SyncScheduleResult>;
  clearError: () => void;
}

export const useReminderStore = create<ReminderState>((set, get) => ({
  upcomingReminders: [],
  historyReminders: [],
  caseReminders: [],
  loading: false,
  error: null,

  fetchUpcomingReminders: async () => {
    set({ loading: true, error: null });
    try {
      const pendingEvents = await AlarmService.drainPendingEvents();
      if (pendingEvents.length > 0) {
        await AlarmQueueService.processNativeEvents(pendingEvents);
      }
      const upcomingReminders = await reminderRepository.getUpcomingReminders();
      set({ upcomingReminders, loading: false });
    } catch (err) {
      set({
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to load upcoming reminders.',
      });
    }
  },

  fetchReminderHistory: async () => {
    set({ loading: true, error: null });
    try {
      const pendingEvents = await AlarmService.drainPendingEvents();
      if (pendingEvents.length > 0) {
        await AlarmQueueService.processNativeEvents(pendingEvents);
      }
      const historyReminders = await reminderRepository.getReminderHistory();
      set({ historyReminders, loading: false });
    } catch (err) {
      set({
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'Failed to load reminder history.',
      });
    }
  },

  fetchRemindersByCase: async (caseId: string) => {
    try {
      const caseReminders = await reminderRepository.getRemindersByCaseId(caseId);
      set({ caseReminders });
    } catch (err) {
      set({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to load case reminders.',
      });
    }
  },

  scheduleReminder: async (reminderId: string) => {
    const reminder = await reminderRepository.getReminderById(reminderId);
    if (!reminder) {
      return false;
    }
    const ok = await AlarmService.scheduleNativeReminder(reminder);
    if (ok) {
      await reminderRepository.updateReminderStatus(reminderId, 'SCHEDULED');
      await get().fetchUpcomingReminders();
    }
    return ok;
  },

  cancelReminder: async (reminderId: string) => {
    const reminder = await reminderRepository.getReminderById(reminderId);
    if (!reminder) {
      return;
    }
    await AlarmService.cancelNativeAlarm(reminder.androidAlarmId);
    await reminderRepository.updateReminderStatus(reminderId, 'CANCELLED');
    await reminderRepository.removeFromQueue(reminderId);
    await get().fetchUpcomingReminders();
  },

  acknowledgeAlarm: async (reminderId: string) => {
    await AlarmQueueService.acknowledgeAlarm(reminderId);
    await get().fetchUpcomingReminders();
  },

  declineAlarm: async (reminderId: string) => {
    const result = await AlarmQueueService.declineAlarm(reminderId);
    await get().fetchUpcomingReminders();
    return result;
  },

  markReminderMissed: async (reminderId: string) => {
    const reminder = await reminderRepository.getReminderById(reminderId);
    if (reminder) {
      await AlarmService.cancelNativeAlarm(reminder.androidAlarmId);
    }
    await reminderRepository.updateReminderStatus(reminderId, 'MISSED');
    await reminderRepository.removeFromQueue(reminderId);
    await get().fetchUpcomingReminders();
  },

  syncRollingSchedule: async () => {
    const result = await SchedulingService.reconcileSevenDaySchedule();
    await get().fetchUpcomingReminders();
    return result;
  },

  clearError: () => set({ error: null }),
}));
