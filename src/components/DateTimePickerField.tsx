import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Calendar, Clock } from 'lucide-react-native';
import { format } from 'date-fns';
import { colors, radii, spacing, typography } from '../theme';

interface DateTimePickerFieldProps {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  onChange: (next: Date) => void;
  minimumDate?: Date;
  error?: string;
}

export const DateTimePickerField: React.FC<DateTimePickerFieldProps> = ({
  label,
  mode,
  value,
  onChange,
  minimumDate,
  error,
}) => {
  const [showPicker, setShowPicker] = useState(false);

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (event.type === 'set' && selected) {
      onChange(selected);
    }
  };

  const formattedValue =
    mode === 'date' ? format(value, 'EEE, dd MMM yyyy') : format(value, 'hh:mm a');

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setShowPicker(true)}
        style={[styles.field, Boolean(error) && styles.errorBorder]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formattedValue}`}
      >
        <View style={styles.icon}>
          {mode === 'date' ? (
            <Calendar size={18} color={colors.primary} />
          ) : (
            <Clock size={18} color={colors.primary} />
          )}
        </View>
        <Text style={styles.valueText}>{formattedValue}</Text>
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {showPicker ? (
        <DateTimePicker
          value={value}
          mode={mode}
          is24Hour={false}
          display="default"
          minimumDate={minimumDate}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginBottom: spacing.xs + 2,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  errorBorder: {
    borderColor: colors.danger,
  },
  icon: {
    marginRight: spacing.sm,
  },
  valueText: {
    ...typography.bodyMedium,
  },
  errorText: {
    ...typography.caption,
    color: colors.danger,
    marginTop: spacing.xs,
  },
});
