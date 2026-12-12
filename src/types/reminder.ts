import { ReminderType } from './stage';

export type ScheduledReminderStatus =
  | 'PENDING'
  | 'SCHEDULED'
  | 'RINGING'
  | 'ACKNOWLEDGED'
  | 'MISSED'
  | 'CANCELLED';

export type AlarmQueueStatus = 'WAITING' | 'RINGING' | 'RETRY_SCHEDULED' | 'COMPLETED';

export interface ScheduledReminder {
  id: string;
  caseStageId: string;
  triggerDatetime: string; // ISO UTC timestamp
  reminderType: ReminderType;
  status: ScheduledReminderStatus;
  ringCount: number; // Initial ring = 0, re-rings = 1..5
  androidAlarmId: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderWithContext extends ScheduledReminder {
  caseId: string;
  patientId: string;
  patientName: string;
  stageName: string;
  dueDatetime: string;
  caseCreatedAt: string;
}

export interface AlarmQueueEntry {
  id: string;
  reminderId: string;
  queueStatus: AlarmQueueStatus;
  nextRetryAt: string | null;
  queuePosition: number;
  createdAt: string;
}
