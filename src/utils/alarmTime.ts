import { WEEKDAYS_ORDERED } from '../constants/alarm';
import { Alarm, NextAlarmInfo } from '../types/alarm';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

/**
 * Formats an ISO local date (`YYYY-MM-DD`) from a `Date` object.
 */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a `YYYY-MM-DD` string into local year/month/day numbers, or returns null.
 */
export function parseLocalDateString(
  dateStr?: string,
): { year: number; month: number; day: number } | null {
  if (!dateStr) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const candidate = new Date(year, month, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Formats hour/minute into display time and optional AM/PM suffix.
 */
export function formatAlarmTime(
  hour: number,
  minute: number,
  use24Hour: boolean,
): { timeText: string; period: 'AM' | 'PM' | null } {
  const paddedMinute = String(minute).padStart(2, '0');
  if (use24Hour) {
    const paddedHour = String(hour).padStart(2, '0');
    return { timeText: `${paddedHour}:${paddedMinute}`, period: null };
  }

  const period: 'AM' | 'PM' = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return {
    timeText: `${displayHour}:${paddedMinute}`,
    period,
  };
}

/**
 * Produces a concise human-readable label for repeat weekdays or scheduled date.
 */
export function formatRepeatSummary(alarm: Pick<Alarm, 'repeatDays' | 'date'>): string {
  const days = [...new Set(alarm.repeatDays)].sort((a, b) => a - b);

  if (days.length === 0) {
    if (alarm.date) {
      const parsed = parseLocalDateString(alarm.date);
      if (parsed) {
        const dt = new Date(parsed.year, parsed.month, parsed.day);
        const todayStr = toLocalDateString(new Date());
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        if (alarm.date === todayStr) {
          return 'Today';
        }
        if (alarm.date === toLocalDateString(tomorrow)) {
          return 'Tomorrow';
        }
        return dt.toLocaleDateString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
      }
    }
    return 'Once';
  }

  if (days.length === 7) {
    return 'Every day';
  }
  const weekdaysKey = '1,2,3,4,5';
  const weekendsKey = '0,6';
  const key = days.join(',');
  if (key === weekdaysKey) {
    return 'Weekdays';
  }
  if (key === weekendsKey) {
    return 'Weekends';
  }

  return WEEKDAYS_ORDERED.filter(w => days.includes(w.day))
    .map(w => w.label)
    .join(', ');
}

/**
 * Computes the next trigger `Date` for a specific weekday (`0..6`) at `hour:minute` strictly after `reference`.
 */
export function getNextOccurrenceForWeekday(
  weekday: number,
  hour: number,
  minute: number,
  reference: Date = new Date(),
): Date {
  const target = new Date(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate(),
    hour,
    minute,
    0,
    0,
  );
  const currentDay = reference.getDay();
  let dayOffset = (weekday - currentDay + 7) % 7;
  if (dayOffset === 0 && target.getTime() <= reference.getTime()) {
    dayOffset = 7;
  }
  target.setDate(target.getDate() + dayOffset);
  return target;
}

/**
 * Computes the next upcoming `Date` when an alarm will fire, or `null` if a dated one-time alarm is in the past.
 */
export function getNextTriggerDate(
  alarm: Pick<Alarm, 'hour' | 'minute' | 'date' | 'repeatDays'>,
  reference: Date = new Date(),
): Date | null {
  const repeatDays = [...new Set(alarm.repeatDays)].filter(
    d => d >= 0 && d <= 6,
  );

  if (repeatDays.length > 0) {
    let earliest: Date | null = null;
    for (const day of repeatDays) {
      const candidate = getNextOccurrenceForWeekday(
        day,
        alarm.hour,
        alarm.minute,
        reference,
      );
      if (!earliest || candidate.getTime() < earliest.getTime()) {
        earliest = candidate;
      }
    }
    return earliest;
  }

  const parsedDate = parseLocalDateString(alarm.date);
  if (parsedDate) {
    const exact = new Date(
      parsedDate.year,
      parsedDate.month,
      parsedDate.day,
      alarm.hour,
      alarm.minute,
      0,
      0,
    );
    return exact.getTime() > reference.getTime() ? exact : null;
  }

  const next = new Date(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate(),
    alarm.hour,
    alarm.minute,
    0,
    0,
  );
  if (next.getTime() <= reference.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

/**
 * Sorts alarms chronologically by time of day (hour, minute), then by title.
 */
export function sortAlarmsChronologically(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort((a, b) => {
    const minutesA = a.hour * 60 + a.minute;
    const minutesB = b.hour * 60 + b.minute;
    if (minutesA !== minutesB) {
      return minutesA - minutesB;
    }
    return a.title.localeCompare(b.title);
  });
}

/**
 * Returns the earliest enabled upcoming alarm relative to `reference`.
 */
export function findNextUpcomingAlarm(
  alarms: Alarm[],
  reference: Date = new Date(),
): NextAlarmInfo | null {
  let best: NextAlarmInfo | null = null;

  for (const alarm of alarms) {
    if (!alarm.enabled) {
      continue;
    }
    const triggerDate = getNextTriggerDate(alarm, reference);
    if (!triggerDate) {
      continue;
    }
    const timeRemainingMs = triggerDate.getTime() - reference.getTime();
    if (timeRemainingMs <= 0) {
      continue;
    }
    if (!best || triggerDate.getTime() < best.triggerDate.getTime()) {
      best = {
        alarm,
        triggerDate,
        timeRemainingMs,
      };
    }
  }

  return best;
}

/**
 * Formats a countdown duration such as "in 6h 14m" or "in less than 1m".
 */
export function formatCountdown(ms: number): string {
  if (ms <= 0) {
    return 'now';
  }
  if (ms < MS_PER_MINUTE) {
    return 'in less than 1m';
  }

  const totalMinutes = Math.ceil(ms / MS_PER_MINUTE);
  const days = Math.floor(ms / MS_PER_DAY);
  const hours = Math.floor((ms % MS_PER_DAY) / MS_PER_HOUR);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `in ${days}d ${hours}h` : `in ${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `in ${hours}h ${minutes}m` : `in ${hours}h`;
  }
  return `in ${minutes}m`;
}
