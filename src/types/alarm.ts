/**
 * Day of week index matching JavaScript `Date.prototype.getDay()`:
 * 0 = Sunday, 1 = Monday, ..., 6 = Saturday.
 */
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SnoozeDuration = 5 | 10 | 15;

export type AlarmSoundId = 'default' | 'radar' | 'chime' | 'bell' | 'gentle';

export interface AlarmSoundOption {
  id: AlarmSoundId;
  label: string;
  description: string;
  /** Filename for custom iOS/Android notification bundles if added, or 'default'. */
  notificationSound: string;
}

export interface Alarm {
  id: string;
  title: string;
  description?: string;
  /** 24-hour value: 0..23 */
  hour: number;
  /** Minute value: 0..59 */
  minute: number;
  /** Optional ISO local date string `YYYY-MM-DD` for one-time scheduled alarms. */
  date?: string;
  /** Weekday numbers (0 = Sun .. 6 = Sat). Empty array indicates a one-time alarm. */
  repeatDays: number[];
  enabled: boolean;
  sound: string;
  vibration: boolean;
  snoozeDuration: number;
  notificationIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export type CreateAlarmInput = Omit<
  Alarm,
  'id' | 'notificationIds' | 'createdAt' | 'updatedAt'
>;

export type UpdateAlarmInput = Partial<
  Omit<Alarm, 'id' | 'createdAt' | 'updatedAt'>
>;

export interface NextAlarmInfo {
  alarm: Alarm;
  triggerDate: Date;
  timeRemainingMs: number;
}

export interface AlarmPermissionStatus {
  notificationsGranted: boolean;
  exactAlarmGranted: boolean;
  batteryOptimizationEnabled: boolean;
}
