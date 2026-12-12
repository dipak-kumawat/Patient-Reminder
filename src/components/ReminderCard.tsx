import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlarmClock, Bell } from 'lucide-react-native';
import { ReminderWithContext } from '../types/reminder';
import { colors, radii, spacing, typography } from '../theme';
import { formatShortDateTime } from '../utils/dateUtils';

interface ReminderCardProps {
  reminder: ReminderWithContext;
  onPress?: () => void;
}

export const ReminderCard: React.FC<ReminderCardProps> = ({
  reminder,
  onPress,
}) => {
  const isAlarm = reminder.reminderType === 'ALARM';
  const statusColor =
    reminder.status === 'MISSED'
      ? colors.danger
      : reminder.status === 'ACKNOWLEDGED'
      ? colors.success
      : reminder.status === 'RINGING'
      ? colors.warning
      : colors.primary;

  const statusBg =
    reminder.status === 'MISSED'
      ? colors.dangerLight
      : reminder.status === 'ACKNOWLEDGED'
      ? colors.successLight
      : reminder.status === 'RINGING'
      ? colors.warningLight
      : colors.primaryLight;

  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      {...(onPress ? { activeOpacity: 0.82, onPress } : {})}
      style={styles.card}
    >
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: isAlarm ? colors.warningLight : colors.primaryLight },
        ]}
      >
        {isAlarm ? (
          <AlarmClock size={20} color={colors.warning} />
        ) : (
          <Bell size={20} color={colors.primary} />
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.patientName} numberOfLines={1}>
            {reminder.patientName}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {reminder.status}
            </Text>
          </View>
        </View>
        <Text style={styles.stageName} numberOfLines={1}>
          {reminder.stageName}
        </Text>
        <View style={styles.timeRow}>
          <Text style={styles.timeLabel}>
            {isAlarm ? 'Alarm' : 'Notification'}:{' '}
            {formatShortDateTime(reminder.triggerDatetime)}
          </Text>
          <Text style={styles.dueLabel}>
            Due: {formatShortDateTime(reminder.dueDatetime)}
          </Text>
        </View>
      </View>
    </Container>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  patientName: {
    ...typography.subheading,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  statusText: {
    ...typography.overline,
    fontSize: 10,
  },
  stageName: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 2,
  },
  timeRow: {
    marginTop: spacing.xs + 2,
    gap: 2,
  },
  timeLabel: {
    ...typography.captionBold,
    color: colors.primaryDark,
  },
  dueLabel: {
    ...typography.caption,
  },
});
