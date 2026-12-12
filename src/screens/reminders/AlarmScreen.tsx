import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AlarmClock, Check, Clock, User, X } from 'lucide-react-native';
import { AppButton, LoadingState } from '../../components';
import { reminderRepository } from '../../database/repositories/reminderRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { AlarmService } from '../../services/AlarmService';
import { useReminderStore } from '../../store/reminderStore';
import { colors, radii, spacing, typography } from '../../theme';
import { ALARM_MAX_RERINGS } from '../../utils/constants';
import { formatDisplayDateTime } from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'AlarmScreen'>;

interface DisplayAlarm {
  reminderId: string;
  caseId: string;
  patientName: string;
  stageName: string;
  dueDatetime: string;
  ringCount: number;
}

export const AlarmScreen: React.FC<Props> = ({ navigation, route }) => {
  const { reminderId } = route.params;
  const { acknowledgeAlarm, declineAlarm } = useReminderStore();

  const [alarm, setAlarm] = useState<DisplayAlarm | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const nativeActive = await AlarmService.getActiveRingingAlarm();
        if (nativeActive && nativeActive.reminderId === reminderId) {
          if (active) {
            setAlarm(nativeActive);
          }
          return;
        }
        const fromDb = await reminderRepository.getReminderById(reminderId);
        if (active && fromDb) {
          setAlarm({
            reminderId: fromDb.id,
            caseId: fromDb.caseId,
            patientName: fromDb.patientName,
            stageName: fromDb.stageName,
            dueDatetime: fromDb.dueDatetime,
            ringCount: fromDb.ringCount,
          });
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [reminderId]);

  const handleAccept = async () => {
    if (!alarm) {
      return;
    }
    setActing(true);
    try {
      await acknowledgeAlarm(alarm.reminderId);
      if (alarm.caseId) {
        navigation.replace('CaseDetails', { caseId: alarm.caseId });
      } else {
        navigation.replace('MainTabs');
      }
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to acknowledge alarm.',
      );
      setActing(false);
    }
  };

  const handleDecline = async () => {
    if (!alarm) {
      return;
    }
    setActing(true);
    try {
      const result = await declineAlarm(alarm.reminderId);
      const nextActive = await AlarmService.getActiveRingingAlarm();
      if (nextActive) {
        navigation.replace('AlarmScreen', {
          reminderId: nextActive.reminderId,
          androidAlarmId: nextActive.androidAlarmId,
        });
        return;
      }

      if (result.markedMissed) {
        Alert.alert(
          'Maximum Retries Reached',
          'This alarm has reached the 5 re-ring limit and has been marked Missed.',
        );
      }

      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.replace('MainTabs');
      }
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to decline alarm.',
      );
      setActing(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading active alarm..." />;
  }

  if (!alarm) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Alarm Dismissed</Text>
        <Text style={styles.subtitle}>
          This alarm is no longer active.
        </Text>
        <View style={styles.actions}>
          <AppButton
            label="Return to Dashboard"
            onPress={() => navigation.replace('MainTabs')}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <AlarmClock size={48} color={colors.white} />
      </View>

      <Text style={styles.overline}>
        {alarm.ringCount > 0
          ? `RE-RING ${alarm.ringCount} OF ${ALARM_MAX_RERINGS}`
          : 'PATIENT STAGE ALARM'}
      </Text>

      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <User size={20} color={colors.primaryLight} />
          <Text style={styles.patientName}>{alarm.patientName}</Text>
        </View>

        <Text style={styles.stageName}>{alarm.stageName}</Text>

        <View style={styles.dueRow}>
          <Clock size={16} color={colors.primaryLight} />
          <Text style={styles.dueText}>
            Due: {formatDisplayDateTime(alarm.dueDatetime)}
          </Text>
        </View>
      </View>

      <Text style={styles.helperText}>
        Accept stops the alarm and opens the case checklist. Decline pauses ringing and re-rings in 5 minutes.
      </Text>

      <View style={styles.actions}>
        <AppButton
          label="Accept & Open Case"
          loading={acting}
          icon={<Check size={20} color={colors.white} />}
          onPress={handleAccept}
          style={styles.acceptBtn}
        />
        <AppButton
          label="Decline (Re-ring in 5 min)"
          variant="outline"
          disabled={acting}
          icon={<X size={20} color={colors.primary} />}
          onPress={handleDecline}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  badge: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  overline: {
    ...typography.overline,
    color: colors.primaryLight,
    marginBottom: spacing.lg,
  },
  infoCard: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: radii.cardLg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  patientName: {
    ...typography.title,
    color: colors.white,
    flex: 1,
  },
  stageName: {
    ...typography.heading,
    color: colors.primaryLight,
    marginTop: spacing.xs,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  dueText: {
    ...typography.bodyMedium,
    color: colors.white,
  },
  title: {
    ...typography.display,
    color: colors.white,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.primaryLight,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  helperText: {
    ...typography.caption,
    color: colors.primaryLight,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  actions: {
    width: '100%',
    gap: spacing.md,
  },
  acceptBtn: {
    backgroundColor: colors.success,
  },
});
