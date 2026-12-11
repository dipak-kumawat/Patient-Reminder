import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlarmClock } from 'lucide-react-native';
import { NextAlarmInfo } from '../types/alarm';
import { formatAlarmTime, formatCountdown } from '../utils/alarmTime';

interface NextAlarmBannerProps {
  nextAlarm: NextAlarmInfo | null;
  use24Hour: boolean;
}

export function NextAlarmBanner({
  nextAlarm,
  use24Hour,
}: NextAlarmBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!nextAlarm) {
      return;
    }
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => clearInterval(interval);
  }, [nextAlarm]);

  if (!nextAlarm) {
    return (
      <View style={styles.emptyBanner}>
        <AlarmClock size={20} color="#64748B" />
        <Text style={styles.emptyText}>No upcoming alarms enabled</Text>
      </View>
    );
  }

  const remainingMs = Math.max(0, nextAlarm.triggerDate.getTime() - nowMs);
  const { timeText, period } = formatAlarmTime(
    nextAlarm.alarm.hour,
    nextAlarm.alarm.minute,
    use24Hour,
  );
  const dayLabel = nextAlarm.triggerDate.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={styles.banner}>
      <View style={styles.iconBox}>
        <AlarmClock size={22} color="#FFFFFF" />
      </View>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>NEXT ALARM • {formatCountdown(remainingMs).toUpperCase()}</Text>
        <View style={styles.timeLine}>
          <Text style={styles.time}>
            {timeText}
            {period ? ` ${period}` : ''}
          </Text>
          <Text style={styles.date}>• {dayLabel}</Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {nextAlarm.alarm.title || 'Alarm'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#1E3A8A',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#BFDBFE',
    letterSpacing: 0.7,
  },
  timeLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 2,
  },
  time: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  date: {
    fontSize: 13,
    fontWeight: '500',
    color: '#DBEAFE',
  },
  title: {
    fontSize: 13,
    color: '#E2E8F0',
    marginTop: 2,
  },
  emptyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#475569',
  },
});
