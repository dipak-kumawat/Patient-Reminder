import React, { memo } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Bell, Pencil, Trash2, Volume2 } from 'lucide-react-native';
import { ALARM_SOUNDS } from '../constants/alarm';
import { Alarm } from '../types/alarm';
import { formatAlarmTime, formatRepeatSummary } from '../utils/alarmTime';

interface AlarmCardProps {
  alarm: Alarm;
  use24Hour: boolean;
  isNextUpcoming: boolean;
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (id: string) => void;
  onDelete: (alarm: Alarm) => void;
}

function AlarmCardComponent({
  alarm,
  use24Hour,
  isNextUpcoming,
  onToggle,
  onEdit,
  onDelete,
}: AlarmCardProps) {
  const { timeText, period } = formatAlarmTime(
    alarm.hour,
    alarm.minute,
    use24Hour,
  );
  const repeatSummary = formatRepeatSummary(alarm);
  const soundLabel =
    ALARM_SOUNDS.find(s => s.id === alarm.sound)?.label ?? 'System Alarm';

  return (
    <Pressable
      onPress={() => onEdit(alarm.id)}
      style={({ pressed }) => [
        styles.card,
        isNextUpcoming && alarm.enabled && styles.cardNext,
        !alarm.enabled && styles.cardDisabled,
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Edit alarm ${alarm.title} at ${timeText} ${period ?? ''}`}>
      <View style={styles.topRow}>
        <View style={styles.timeWrapper}>
          <View style={styles.timeRow}>
            <Text
              style={[styles.timeText, !alarm.enabled && styles.textDisabled]}>
              {timeText}
            </Text>
            {period ? (
              <Text
                style={[styles.periodText, !alarm.enabled && styles.textDisabled]}>
                {period}
              </Text>
            ) : null}
            {isNextUpcoming && alarm.enabled ? (
              <View style={styles.nextBadge}>
                <Bell size={11} color="#1D4ED8" />
                <Text style={styles.nextBadgeText}>NEXT</Text>
              </View>
            ) : null}
          </View>
          <Text
            style={[styles.titleText, !alarm.enabled && styles.textDisabled]}
            numberOfLines={1}>
            {alarm.title || 'Alarm'}
          </Text>
          {alarm.description ? (
            <Text
              style={[
                styles.descriptionText,
                !alarm.enabled && styles.textDisabled,
              ]}
              numberOfLines={1}>
              {alarm.description}
            </Text>
          ) : null}
        </View>

        <Switch
          value={alarm.enabled}
          onValueChange={value => onToggle(alarm.id, value)}
          trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
          thumbColor={alarm.enabled ? '#2563EB' : '#F8FAFC'}
          accessibilityLabel={`Toggle alarm ${alarm.title}`}
        />
      </View>

      <View style={styles.bottomRow}>
        <View style={styles.metaRow}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{repeatSummary}</Text>
          </View>
          <View style={styles.soundMeta}>
            <Volume2 size={13} color="#64748B" />
            <Text style={styles.metaText}>{soundLabel}</Text>
          </View>
          <Text style={styles.metaText}>• Snooze {alarm.snoozeDuration}m</Text>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => onEdit(alarm.id)}
            hitSlop={8}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${alarm.title}`}>
            <Pencil size={16} color="#475569" />
          </Pressable>
          <Pressable
            onPress={() => onDelete(alarm)}
            hitSlop={8}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${alarm.title}`}>
            <Trash2 size={16} color="#DC2626" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

export const AlarmCard = memo(AlarmCardComponent);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardNext: {
    borderColor: '#2563EB',
    backgroundColor: '#F8FBFF',
  },
  cardDisabled: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.8,
  },
  cardPressed: {
    opacity: 0.92,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  timeWrapper: {
    flex: 1,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  timeText: {
    fontSize: 34,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  periodText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#475569',
  },
  nextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginLeft: 6,
    alignSelf: 'center',
  },
  nextBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 0.6,
  },
  titleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 2,
  },
  descriptionText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  textDisabled: {
    color: '#94A3B8',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  soundMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
});
