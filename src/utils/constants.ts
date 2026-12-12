export const APP_NAME = 'Patient Reminder';

export const ALARM_MAX_RERINGS = 5;
export const ALARM_RETRY_INTERVAL_MINUTES = 5;
export const SEVEN_DAY_WINDOW_DAYS = 7;

export const REMINDER_OFFSET_PRESETS = [
  { label: 'At due time', minutes: 0 },
  { label: '15 minutes before', minutes: 15 },
  { label: '30 minutes before', minutes: 30 },
  { label: '45 minutes before', minutes: 45 },
  { label: '1 hour before', minutes: 60 },
  { label: '2 hours before', minutes: 120 },
  { label: '6 hours before', minutes: 360 },
  { label: '12 hours before', minutes: 720 },
  { label: '24 hours before', minutes: 1440 },
] as const;

export const TIMING_RULE_LABELS = {
  AT_MAIN: 'At main case date & time',
  HOURS_AFTER: 'Hours after main time',
  NEXT_DAY_TIME: 'Next day at specific time',
  DAYS_AFTER_TIME: 'Days after at specific time',
} as const;
