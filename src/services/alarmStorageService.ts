import { ALARM_STORAGE_KEYS } from '../constants/alarm';
import { Alarm } from '../types/alarm';
import { getStorageItem, setStorageItem } from '../utils/storage';

/**
 * Validates and normalizes persisted alarm payloads so corrupt or partial entries never crash the app.
 */
function normalizeAlarm(raw: unknown): Alarm | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const item = raw as Record<string, unknown>;
  if (
    typeof item.id !== 'string' ||
    typeof item.hour !== 'number' ||
    typeof item.minute !== 'number'
  ) {
    return null;
  }

  return {
    id: item.id,
    title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Alarm',
    description: typeof item.description === 'string' ? item.description : undefined,
    hour: Math.max(0, Math.min(23, Math.floor(item.hour))),
    minute: Math.max(0, Math.min(59, Math.floor(item.minute))),
    date: typeof item.date === 'string' ? item.date : undefined,
    repeatDays: Array.isArray(item.repeatDays)
      ? item.repeatDays.filter(
          (d): d is number => typeof d === 'number' && d >= 0 && d <= 6,
        )
      : [],
    enabled: Boolean(item.enabled),
    sound: typeof item.sound === 'string' ? item.sound : 'default',
    vibration: item.vibration !== undefined ? Boolean(item.vibration) : true,
    snoozeDuration:
      typeof item.snoozeDuration === 'number' && [5, 10, 15].includes(item.snoozeDuration)
        ? item.snoozeDuration
        : 5,
    notificationIds: Array.isArray(item.notificationIds)
      ? item.notificationIds.filter((id): id is string => typeof id === 'string')
      : [],
    createdAt:
      typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    updatedAt:
      typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
  };
}

export const alarmStorageService = {
  async loadAlarms(): Promise<Alarm[]> {
    try {
      const stored = await getStorageItem<unknown[]>(ALARM_STORAGE_KEYS.ALARMS);
      if (!Array.isArray(stored)) {
        return [];
      }
      return stored
        .map(normalizeAlarm)
        .filter((alarm): alarm is Alarm => alarm !== null);
    } catch {
      return [];
    }
  },

  async saveAlarms(alarms: Alarm[]): Promise<void> {
    await setStorageItem(ALARM_STORAGE_KEYS.ALARMS, alarms);
  },

  async loadUse24HourFormat(): Promise<boolean> {
    try {
      const stored = await getStorageItem<boolean>(
        ALARM_STORAGE_KEYS.TIME_FORMAT_24H,
      );
      return stored ?? false;
    } catch {
      return false;
    }
  },

  async saveUse24HourFormat(use24Hour: boolean): Promise<void> {
    await setStorageItem(ALARM_STORAGE_KEYS.TIME_FORMAT_24H, use24Hour);
  },

  async getLastTimezoneOffset(): Promise<number | null> {
    try {
      return await getStorageItem<number>(ALARM_STORAGE_KEYS.TIMEZONE_OFFSET);
    } catch {
      return null;
    }
  },

  async saveTimezoneOffset(offsetMinutes: number): Promise<void> {
    await setStorageItem(ALARM_STORAGE_KEYS.TIMEZONE_OFFSET, offsetMinutes);
  },
};
