import {
  calculateReminderTriggerDatetime,
  calculateStageDueDatetime,
  formatOffsetLabel,
  isTimestampInPast,
  isTimestampWithinDays,
} from '../src/utils/dateUtils';

describe('dateUtils - Stage Timing & Reminder Offset Calculations', () => {
  const mainTime = new Date(2026, 11, 12, 9, 0, 0, 0).toISOString();

  test('AT_MAIN returns exact main case timestamp', () => {
    const due = calculateStageDueDatetime(mainTime, 'AT_MAIN', 0, {});
    expect(due).toBe(mainTime);
  });

  test('HOURS_AFTER adds configured hours and minutes to main time', () => {
    const due = calculateStageDueDatetime(mainTime, 'HOURS_AFTER', 4, {
      hours: 4,
      minutes: 30,
    });
    const expected = new Date(2026, 11, 12, 13, 30, 0, 0).toISOString();
    expect(due).toBe(expected);
  });

  test('NEXT_DAY_TIME sets next day at specified local time (e.g., 11:00 AM)', () => {
    const due = calculateStageDueDatetime(mainTime, 'NEXT_DAY_TIME', 1, {
      timeOfDay: '11:00',
    });
    const expected = new Date(2026, 11, 13, 11, 0, 0, 0).toISOString();
    expect(due).toBe(expected);
  });

  test('DAYS_AFTER_TIME sets N days later at specified local time', () => {
    const due = calculateStageDueDatetime(mainTime, 'DAYS_AFTER_TIME', 3, {
      days: 3,
      timeOfDay: '14:15',
    });
    const expected = new Date(2026, 11, 15, 14, 15, 0, 0).toISOString();
    expect(due).toBe(expected);
  });

  test('calculateReminderTriggerDatetime subtracts offset minutes from stage due time', () => {
    const due = new Date(2026, 11, 13, 11, 0, 0, 0).toISOString();
    const trigger30 = calculateReminderTriggerDatetime(due, 30);
    expect(trigger30).toBe(new Date(2026, 11, 13, 10, 30, 0, 0).toISOString());

    const triggerAtDue = calculateReminderTriggerDatetime(due, 0);
    expect(triggerAtDue).toBe(due);
  });

  test('isTimestampInPast and isTimestampWithinDays classify rolling 7-day window accurately', () => {
    const ref = new Date(2026, 11, 12, 10, 0, 0, 0);
    const past = new Date(2026, 11, 12, 9, 59, 0, 0).toISOString();
    const day3 = new Date(2026, 11, 15, 10, 0, 0, 0).toISOString();
    const day9 = new Date(2026, 11, 21, 10, 0, 0, 0).toISOString();

    expect(isTimestampInPast(past, ref)).toBe(true);
    expect(isTimestampInPast(day3, ref)).toBe(false);
    expect(isTimestampWithinDays(day3, 7, ref)).toBe(true);
    expect(isTimestampWithinDays(day9, 7, ref)).toBe(false);
  });

  test('formatOffsetLabel formats zero, minutes, hours, and mixed offsets', () => {
    expect(formatOffsetLabel(0)).toBe('At due time');
    expect(formatOffsetLabel(15)).toBe('15 min before');
    expect(formatOffsetLabel(60)).toBe('1 hour before');
    expect(formatOffsetLabel(120)).toBe('2 hours before');
    expect(formatOffsetLabel(90)).toBe('1h 30m before');
  });
});
