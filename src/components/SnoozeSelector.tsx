import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SNOOZE_OPTIONS } from '../constants/alarm';
import { SnoozeDuration } from '../types/alarm';

interface SnoozeSelectorProps {
  value: number;
  onChange: (duration: SnoozeDuration) => void;
}

function SnoozeSelectorComponent({ value, onChange }: SnoozeSelectorProps) {
  return (
    <View style={styles.row}>
      {SNOOZE_OPTIONS.map(option => {
        const active = value === option;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            style={[styles.option, active && styles.optionActive]}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}>
            <Text style={[styles.label, active && styles.labelActive]}>
              {option} min
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const SnoozeSelector = memo(SnoozeSelectorComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  optionActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  labelActive: {
    color: '#1D4ED8',
  },
});
