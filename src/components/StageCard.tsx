import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, CheckSquare, Clock } from 'lucide-react-native';
import { Stage } from '../types/stage';
import { colors, radii, spacing, typography } from '../theme';
import { formatTimingRuleSummary } from '../utils/dateUtils';

interface StageCardProps {
  stage: Stage;
  index: number;
  onPress?: () => void;
  actions?: React.ReactNode;
}

export const StageCard: React.FC<StageCardProps> = ({
  stage,
  index,
  onPress,
  actions,
}) => {
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      {...(onPress ? { activeOpacity: 0.82, onPress } : {})}
      style={styles.card}
    >
      <View style={styles.headerRow}>
        <View style={styles.orderBadge}>
          <Text style={styles.orderText}>{index + 1}</Text>
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{stage.name}</Text>
          <View style={styles.ruleRow}>
            <Clock size={13} color={colors.primary} />
            <Text style={styles.ruleText}>
              {formatTimingRuleSummary(
                stage.timingType,
                stage.timingValue,
                stage.timingConfig,
              )}
            </Text>
          </View>
        </View>
        {actions}
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaBadge}>
          <CheckSquare size={13} color={colors.textSecondary} />
          <Text style={styles.metaText}>
            {stage.checkboxes.length}{' '}
            {stage.checkboxes.length === 1 ? 'Task' : 'Tasks'}
          </Text>
        </View>
        <View style={styles.metaBadge}>
          <Bell size={13} color={colors.textSecondary} />
          <Text style={styles.metaText}>
            {stage.reminders.length}{' '}
            {stage.reminders.length === 1 ? 'Reminder' : 'Reminders'}
          </Text>
        </View>
      </View>
    </Container>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  orderText: {
    ...typography.captionBold,
    color: colors.white,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...typography.subheading,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 5,
  },
  ruleText: {
    ...typography.caption,
    color: colors.primaryDark,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.lg,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    ...typography.caption,
  },
});
