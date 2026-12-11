import { AlarmSoundOption, SnoozeDuration, WeekdayIndex } from '../types/alarm';

export const ALARM_STORAGE_KEYS = {
  ALARMS: '@aivideo/alarms_v1',
  TIME_FORMAT_24H: '@aivideo/use_24h_format_v1',
  TIMEZONE_OFFSET: '@aivideo/last_timezone_v1',
} as const;

export const ALARM_NOTIFICATION_CHANNEL_ID = 'ai_video_alarms_v2';
export const ALARM_NOTIFICATION_CHANNEL_NAME = 'Alarms & Reminders';
export const ALARM_IOS_CATEGORY_ID = 'AI_VIDEO_ALARM_CATEGORY';

export const ALARM_ACTION_IDS = {
  DISMISS: 'ALARM_DISMISS',
  SNOOZE: 'ALARM_SNOOZE',
} as const;

export const SNOOZE_OPTIONS: readonly SnoozeDuration[] = [5, 10, 15];

/**
 * Ordered Monday -> Sunday for UI presentation while preserving JS `getDay()` values.
 */
export const WEEKDAYS_ORDERED: ReadonlyArray<{
  day: WeekdayIndex;
  short: string;
  label: string;
}> = [
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
  { day: 0, short: 'S', label: 'Sun' },
];

export const ALARM_SOUNDS: readonly AlarmSoundOption[] = [
  {
    id: 'default',
    label: 'System Alarm',
    description: 'Device default alarm tone',
    notificationSound: 'default',
  },
  {
    id: 'radar',
    label: 'Classic Radar',
    description: 'Crisp high-alert pulse tone',
    notificationSound: 'default',
  },
  {
    id: 'chime',
    label: 'Morning Chime',
    description: 'Bright melodic wake chime',
    notificationSound: 'default',
  },
  {
    id: 'bell',
    label: 'Digital Bell',
    description: 'Clear double-ring notification bell',
    notificationSound: 'default',
  },
  {
    id: 'gentle',
    label: 'Gentle Rise',
    description: 'Soft ambient reminder tone',
    notificationSound: 'default',
  },
];

export const DEFAULT_VIBRATION_PATTERN = [0, 600, 400, 600, 800];
