import {
  addDays,
  addMinutes,
  endOfDay,
  format,
  isAfter,
  isBefore,
  isToday,
  parseISO,
  setHours,
  setMilliseconds,
  setMinutes,
  setSeconds,
  startOfDay,
} from 'date-fns';
import { StageTimingConfig, StageTimingType } from '../types/stage';

export function nowIsoUtc(): string {
  return new Date().toISOString();
}

export function formatDisplayDate(isoString: string): string {
  try {
    return format(parseISO(isoString), 'EEE, dd MMM yyyy');
  } catch {
    return isoString;
  }
}

export function formatDisplayTime(isoString: string): string {
  try {
    return format(parseISO(isoString), 'hh:mm a');
  } catch {
    return isoString;
  }
}

export function formatDisplayDateTime(isoString: string): string {
  try {
    return format(parseISO(isoString), 'dd MMM yyyy • hh:mm a');
  } catch {
    return isoString;
  }
}

export function formatShortDateTime(isoString: string): string {
  try {
    const date = parseISO(isoString);
    if (isToday(date)) {
      return `Today, ${format(date, 'hh:mm a')}`;
    }
    return format(date, 'dd MMM, hh:mm a');
  } catch {
    return isoString;
  }
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function getTodayUtcBounds(): { startUtc: string; endUtc: string } {
  const now = new Date();
  return {
    startUtc: startOfDay(now).toISOString(),
    endUtc: endOfDay(now).toISOString(),
  };
}

export function parseTimeOfDay(timeOfDay: string | undefined): { hours: number; minutes: number } {
  if (!timeOfDay) {
    return { hours: 11, minutes: 0 };
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeOfDay.trim());
  if (!match) {
    return { hours: 11, minutes: 0 };
  }
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return { hours, minutes };
}

/**
 * Computes a stage due timestamp (ISO UTC) from a case main date/time and a stage timing rule.
 */
export function calculateStageDueDatetime(
  mainIsoUtc: string,
  timingType: StageTimingType,
  timingValue: number,
  timingConfig: StageTimingConfig,
): string {
  const baseDate = parseISO(mainIsoUtc);

  switch (timingType) {
    case 'AT_MAIN':
      return baseDate.toISOString();

    case 'HOURS_AFTER': {
      const hours = timingConfig.hours ?? timingValue ?? 0;
      const minutes = timingConfig.minutes ?? 0;
      const totalMinutes = Math.round(hours * 60 + minutes);
      return addMinutes(baseDate, totalMinutes).toISOString();
    }

    case 'NEXT_DAY_TIME': {
      const { hours, minutes } = parseTimeOfDay(timingConfig.timeOfDay);
      const nextDay = addDays(baseDate, 1);
      const result = setMilliseconds(
        setSeconds(setMinutes(setHours(nextDay, hours), minutes), 0),
        0,
      );
      return result.toISOString();
    }

    case 'DAYS_AFTER_TIME': {
      const days = Math.max(0, timingConfig.days ?? timingValue ?? 1);
      const { hours, minutes } = parseTimeOfDay(timingConfig.timeOfDay);
      const targetDay = addDays(baseDate, days);
      const result = setMilliseconds(
        setSeconds(setMinutes(setHours(targetDay, hours), minutes), 0),
        0,
      );
      return result.toISOString();
    }
  }
}

export function calculateReminderTriggerDatetime(
  dueIsoUtc: string,
  offsetMinutes: number,
): string {
  const dueDate = parseISO(dueIsoUtc);
  return addMinutes(dueDate, -Math.max(0, offsetMinutes)).toISOString();
}

export function isTimestampInPast(isoUtc: string, referenceDate: Date = new Date()): boolean {
  return isBefore(parseISO(isoUtc), referenceDate);
}

export function isTimestampWithinDays(
  isoUtc: string,
  days: number,
  referenceDate: Date = new Date(),
): boolean {
  const target = parseISO(isoUtc);
  const upperBound = addDays(referenceDate, days);
  return !isBefore(target, referenceDate) && !isAfter(target, upperBound);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes <= 0) {
    return 'At due time';
  }
  if (offsetMinutes < 60) {
    return `${offsetMinutes} min before`;
  }
  const hours = Math.floor(offsetMinutes / 60);
  const mins = offsetMinutes % 60;
  if (mins === 0) {
    return hours === 1 ? '1 hour before' : `${hours} hours before`;
  }
  return `${hours}h ${mins}m before`;
}

export function formatTimingRuleSummary(
  timingType: StageTimingType,
  timingValue: number,
  timingConfig: StageTimingConfig,
): string {
  switch (timingType) {
    case 'AT_MAIN':
      return 'At main case date & time';
    case 'HOURS_AFTER': {
      const hours = timingConfig.hours ?? timingValue ?? 0;
      const mins = timingConfig.minutes ?? 0;
      if (hours > 0 && mins > 0) {
        return `${hours}h ${mins}m after main time`;
      }
      if (mins > 0 && hours === 0) {
        return `${mins} minutes after main time`;
      }
      return hours === 1 ? '1 hour after main time' : `${hours} hours after main time`;
    }
    case 'NEXT_DAY_TIME': {
      const { hours, minutes } = parseTimeOfDay(timingConfig.timeOfDay);
      const sample = setMinutes(setHours(new Date(), hours), minutes);
      return `Next day at ${format(sample, 'hh:mm a')}`;
    }
    case 'DAYS_AFTER_TIME': {
      const days = timingConfig.days ?? timingValue ?? 1;
      const { hours, minutes } = parseTimeOfDay(timingConfig.timeOfDay);
      const sample = setMinutes(setHours(new Date(), hours), minutes);
      const dayLabel = days === 1 ? '1 day after' : `${days} days after`;
      return `${dayLabel} at ${format(sample, 'hh:mm a')}`;
    }
  }
}
