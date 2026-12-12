export type StageTimingType =
  | 'AT_MAIN'
  | 'HOURS_AFTER'
  | 'NEXT_DAY_TIME'
  | 'DAYS_AFTER_TIME';

export interface StageTimingConfig {
  hours?: number;
  minutes?: number;
  days?: number;
  timeOfDay?: string; // HH:mm 24-hour format, e.g., "11:00"
}

export interface StageCheckboxTemplate {
  id: string;
  stageId: string;
  label: string;
  position: number;
}

export type ReminderType = 'ALARM' | 'NOTIFICATION';

export interface StageReminderTemplate {
  id: string;
  stageId: string;
  offsetMinutes: number; // 0 = at due time, 15 = 15m before, etc.
  reminderType: ReminderType;
}

export interface Stage {
  id: string;
  templateId: string;
  name: string;
  position: number;
  timingType: StageTimingType;
  timingValue: number;
  timingConfig: StageTimingConfig;
  checkboxes: StageCheckboxTemplate[];
  reminders: StageReminderTemplate[];
}

export interface StageInput {
  name: string;
  position?: number;
  timingType: StageTimingType;
  timingValue: number;
  timingConfig: StageTimingConfig;
  checkboxLabels: string[];
  reminders: Array<{
    offsetMinutes: number;
    reminderType: ReminderType;
  }>;
}
