import { Alarm } from '../src/types/alarm';
import {
  findNextUpcomingAlarm,
  formatAlarmTime,
  formatCountdown,
  formatRepeatSummary,
  getNextTriggerDate,
  sortAlarmsChronologically,
} from '../src/utils/alarmTime';

function buildAlarm(overrides: Partial<Alarm>): Alarm {
  return {
    id: '1',
    title: 'Test Alarm',
    hour: 7,
    minute: 30,
    repeatDays: [],
    enabled: true,
    sound: 'default',
    vibration: true,
    snoozeDuration: 5,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('alarmTime utilities', () => {
  test('formats 12h and 24h times properly', () => {
    expect(formatAlarmTime(0, 5, false)).toEqual({
      timeText: '12:05',
      period: 'AM',
    });
    expect(formatAlarmTime(13, 45, false)).toEqual({
      timeText: '1:45',
      period: 'PM',
    });
    expect(formatAlarmTime(7, 5, true)).toEqual({
      timeText: '07:05',
      period: null,
    });
  });

  test('formats repeat summaries', () => {
    expect(formatRepeatSummary({ repeatDays: [1, 2, 3, 4, 5] })).toBe(
      'Weekdays',
    );
    expect(formatRepeatSummary({ repeatDays: [0, 6] })).toBe('Weekends');
    expect(formatRepeatSummary({ repeatDays: [0, 1, 2, 3, 4, 5, 6] })).toBe(
      'Every day',
    );
    expect(formatRepeatSummary({ repeatDays: [1, 3] })).toBe('Mon, Wed');
    expect(formatRepeatSummary({ repeatDays: [] })).toBe('Once');
  });

  test('computes next trigger date for one-time and recurring alarms', () => {
    // Wednesday 2026-12-09 10:00:00 local time
    const ref = new Date(2026, 11, 9, 10, 0, 0, 0);

    const laterToday = getNextTriggerDate(
      { hour: 11, minute: 30, repeatDays: [] },
      ref,
    );
    expect(laterToday?.getDate()).toBe(9);
    expect(laterToday?.getHours()).toBe(11);

    const tomorrowRollover = getNextTriggerDate(
      { hour: 9, minute: 0, repeatDays: [] },
      ref,
    );
    expect(tomorrowRollover?.getDate()).toBe(10);

    // Recurring Friday (day 5)
    const recurring = getNextTriggerDate(
      { hour: 8, minute: 0, repeatDays: [5] },
      ref,
    );
    expect(recurring?.getDay()).toBe(5);
    expect(recurring?.getDate()).toBe(11);

    // Past dated one-time alarm returns null
    const pastDated = getNextTriggerDate(
      { hour: 8, minute: 0, date: '2026-12-01', repeatDays: [] },
      ref,
    );
    expect(pastDated).toBeNull();
  });

  test('sorts chronologically and finds earliest enabled upcoming alarm', () => {
    const ref = new Date(2026, 11, 9, 8, 0, 0, 0);
    const alarms: Alarm[] = [
      buildAlarm({ id: 'late', hour: 21, minute: 0, enabled: true }),
      buildAlarm({ id: 'early_off', hour: 6, minute: 0, enabled: false }),
      buildAlarm({ id: 'soon', hour: 9, minute: 15, enabled: true }),
    ];

    const sorted = sortAlarmsChronologically(alarms);
    expect(sorted.map(a => a.id)).toEqual(['early_off', 'soon', 'late']);

    const next = findNextUpcomingAlarm(sorted, ref);
    expect(next?.alarm.id).toBe('soon');
    expect(formatCountdown(next!.timeRemainingMs)).toBe('in 1h 15m');
  });
});
