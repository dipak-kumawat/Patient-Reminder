import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WEEKDAYS_ORDERED } from '../constants/alarm';

interface WeekdaySelectorProps {
  selectedDays: number[];
  onChange: (days: number[]) => void;
}

const PRESETS: ReadonlyArray<{ label: string; days: number[] }> = [
  { label: 'Once', days: [] },
  { label: 'Weekdays', days: [1, 2, 3, 4, 5] },
  { label: 'Weekends', days: [0, 6] },
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
];

function WeekdaySelectorComponent({
  selectedDays,
  onChange,
}: WeekdaySelectorProps) {
  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      onChange(selectedDays.filter(item => item !== day));
    } else {
      onChange([...selectedDays, day].sort((a, b) => a - b));
    }
  };

  const selectedKey = [...selectedDays].sort((a, b) => a - b).join(',');

  return (
    <View>
      <View style={styles.daysRow}>
        {WEEKDAYS_ORDERED.map(item => {
          const active = selectedDays.includes(item.day);
          return (
            <Pressable
              key={item.day}
              onPress={() => toggleDay(item.day)}
              style={[styles.dayButton, active && styles.dayButtonActive]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={item.label}>
              <Text style={[styles.dayText, active && styles.dayTextActive]}>
                {item.short}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.presetsRow}>
        {PRESETS.map(preset => {
          const presetKey = [...preset.days].sort((a, b) => a - b).join(',');
          const active = selectedKey === presetKey;
          return (
            <Pressable
              key={preset.label}
              onPress={() => onChange([...preset.days])}
              style={[styles.presetChip, active && styles.presetChipActive]}>
              <Text
                style={[styles.presetText, active && styles.presetTextActive]}>
                {preset.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const WeekdaySelector = memo(WeekdaySelectorComponent);

const styles = StyleSheet.create({
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayButton: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  dayTextActive: {
    color: '#FFFFFF',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  presetChipActive: {
    backgroundColor: '#DBEAFE',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  presetTextActive: {
    color: '#1D4ED8',
  },
});
