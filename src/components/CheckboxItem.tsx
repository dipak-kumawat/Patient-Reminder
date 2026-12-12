import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors, radii, spacing, typography } from '../theme';

interface CheckboxItemProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  subtitle?: string;
  disabled?: boolean;
}

export const CheckboxItem: React.FC<CheckboxItemProps> = ({
  label,
  checked,
  onToggle,
  subtitle,
  disabled = false,
}) => {
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={[styles.row, checked && styles.rowChecked]}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Check size={15} color={colors.white} strokeWidth={3} /> : null}
      </View>
      <View style={styles.textBlock}>
        <Text style={[styles.label, checked && styles.labelChecked]}>{label}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    minHeight: 48,
  },
  rowChecked: {
    backgroundColor: colors.successLight,
    borderColor: '#B8E2D0',
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    backgroundColor: colors.surface,
  },
  boxChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  textBlock: {
    flex: 1,
  },
  label: {
    ...typography.bodyMedium,
  },
  labelChecked: {
    textDecorationLine: 'line-through',
    color: colors.textSecondary,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
  },
});
