import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tintColor?: string;
  backgroundTint?: string;
  style?: ViewStyle;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  tintColor = colors.primary,
  backgroundTint = colors.primaryLight,
  style,
}) => {
  return (
    <View style={[styles.card, style]}>
      <View style={[styles.iconBadge, { backgroundColor: backgroundTint }]}>{icon}</View>
      <Text style={[styles.value, { color: tintColor }]}>{value}</Text>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md + 2,
    minHeight: 108,
    justifyContent: 'space-between',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  value: {
    ...typography.title,
    fontSize: 24,
    lineHeight: 28,
  },
  label: {
    ...typography.caption,
    marginTop: 2,
  },
});
