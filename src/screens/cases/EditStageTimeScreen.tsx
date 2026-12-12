import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AlarmClock, Bell } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  DateTimePickerField,
  LoadingState,
} from '../../components';
import {
  caseRepository,
  ReminderConfigSnapshotItem,
} from '../../database/repositories/caseRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useCaseStore } from '../../store/caseStore';
import { colors, spacing, typography } from '../../theme';
import {
  calculateReminderTriggerDatetime,
  formatDisplayDateTime,
  formatOffsetLabel,
  isTimestampInPast,
} from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'EditStageTime'>;

export const EditStageTimeScreen: React.FC<Props> = ({ navigation, route }) => {
  const { caseId, caseStageId } = route.params;
  const { updateCaseStageTime } = useCaseStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stageName, setStageName] = useState('');
  const [dateVal, setDateVal] = useState<Date>(new Date());
  const [timeVal, setTimeVal] = useState<Date>(new Date());
  const [reminderSnapshot, setReminderSnapshot] = useState<
    ReminderConfigSnapshotItem[]
  >([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [caseRec, snapshot] = await Promise.all([
          caseRepository.getCaseById(caseId),
          caseRepository.getStageSnapshotConfig(caseStageId),
        ]);
        if (!active) {
          return;
        }
        const stage = caseRec?.stages.find((s) => s.id === caseStageId);
        if (!stage) {
          Alert.alert('Not Found', 'Stage no longer exists.');
          navigation.goBack();
          return;
        }
        const parsed = new Date(stage.dueDatetime);
        setStageName(stage.stageNameSnapshot);
        setDateVal(parsed);
        setTimeVal(parsed);
        setReminderSnapshot(snapshot);
      } catch {
        if (active) {
          Alert.alert('Error', 'Unable to load stage schedule.');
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
  }, [caseId, caseStageId, navigation]);

  const combinedIso = useMemo(() => {
    const combined = new Date(
      dateVal.getFullYear(),
      dateVal.getMonth(),
      dateVal.getDate(),
      timeVal.getHours(),
      timeVal.getMinutes(),
      0,
      0,
    );
    return combined.toISOString();
  }, [dateVal, timeVal]);

  const previewReminders = useMemo(() => {
    return reminderSnapshot.map((cfg) => {
      const triggerDatetime = calculateReminderTriggerDatetime(
        combinedIso,
        cfg.offsetMinutes,
      );
      return {
        ...cfg,
        triggerDatetime,
        isInPast: isTimestampInPast(triggerDatetime),
      };
    });
  }, [combinedIso, reminderSnapshot]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { schedulingErrors } = await updateCaseStageTime(
        caseStageId,
        combinedIso,
      );
      if (schedulingErrors.length > 0) {
        Alert.alert(
          'Updated With Warning',
          `Stage time saved, but some alarms failed to schedule:\n${schedulingErrors.join(
            '\n',
          )}`,
        );
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to update stage due time.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <AppHeader
          title="Edit Stage Due Time"
          onBack={() => navigation.goBack()}
        />
        <LoadingState message="Loading stage..." />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Edit Stage Due Time"
        subtitle={stageName}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.card}>
          <Text style={styles.noteText}>
            Changing this stage's due time preserves all checkbox progress and leaves other stages unchanged. Previous pending reminders for this stage will be replaced.
          </Text>

          <DateTimePickerField
            label="New Due Date"
            mode="date"
            value={dateVal}
            onChange={setDateVal}
          />

          <DateTimePickerField
            label="New Due Time"
            mode="time"
            value={timeVal}
            onChange={setTimeVal}
          />
        </AppCard>

        <Text style={styles.sectionTitle}>Recalculated Reminders</Text>
        <AppCard style={styles.card}>
          {previewReminders.length === 0 ? (
            <Text style={styles.emptyText}>
              No reminders configured for this stage.
            </Text>
          ) : (
            previewReminders.map((rem, idx) => (
              <View key={idx} style={styles.remRow}>
                {rem.reminderType === 'ALARM' ? (
                  <AlarmClock size={16} color={colors.warning} />
                ) : (
                  <Bell size={16} color={colors.primary} />
                )}
                <Text
                  style={[
                    styles.remText,
                    rem.isInPast && styles.pastText,
                  ]}
                >
                  {formatOffsetLabel(rem.offsetMinutes)} •{' '}
                  {formatDisplayDateTime(rem.triggerDatetime)}
                  {rem.isInPast ? ' (Skipped — in past)' : ''}
                </Text>
              </View>
            ))
          )}
        </AppCard>

        <AppButton
          label="Save New Stage Time"
          loading={saving}
          onPress={handleSave}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  noteText: {
    ...typography.caption,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
  },
  remRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  remText: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  pastText: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
});
