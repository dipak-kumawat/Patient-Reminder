import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import {
  AlarmClock,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Trash2,
  User,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  CheckboxItem,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
} from '../../components';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useCaseStore } from '../../store/caseStore';
import { useReminderStore } from '../../store/reminderStore';
import { colors, radii, spacing, typography } from '../../theme';
import { formatDisplayDateTime, formatShortDateTime } from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'CaseDetails'>;

export const CaseDetailsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { caseId } = route.params;
  const {
    activeCase,
    loading,
    fetchCaseById,
    completeCheckbox,
    completeStage,
    deleteCase,
  } = useCaseStore();
  const { caseReminders, fetchRemindersByCase } = useReminderStore();

  const [deleteVisible, setDeleteVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadCase = useCallback(async () => {
    await Promise.all([fetchCaseById(caseId), fetchRemindersByCase(caseId)]);
  }, [caseId, fetchCaseById, fetchRemindersByCase]);

  useFocusEffect(
    useCallback(() => {
      loadCase();
    }, [loadCase]),
  );

  const handleToggleCheckbox = async (checkboxId: string) => {
    try {
      await completeCheckbox(checkboxId);
      await fetchRemindersByCase(caseId);
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to update task.',
      );
    }
  };

  const handleCompleteStageWithoutCheckboxes = async (caseStageId: string) => {
    try {
      await completeStage(caseStageId);
      await fetchRemindersByCase(caseId);
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error ? err.message : 'Unable to complete stage.',
      );
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteCase(caseId);
      setDeleteVisible(false);
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete case.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading && (!activeCase || activeCase.id !== caseId)) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Case Checklist" onBack={() => navigation.goBack()} />
        <LoadingState message="Loading case details..." />
      </View>
    );
  }

  if (!activeCase || activeCase.id !== caseId) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Case Checklist" onBack={() => navigation.goBack()} />
        <View style={styles.content}>
          <EmptyState
            icon={<Calendar size={28} color={colors.primary} />}
            title="Case not found"
            description="This patient case may have been deleted."
            actionLabel="Go Back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </View>
    );
  }

  const isCaseCompleted = activeCase.status === 'COMPLETED';

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Case Checklist"
        subtitle={activeCase.templateNameSnapshot}
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            onPress={() => setDeleteVisible(true)}
            style={styles.deleteIconBtn}
            accessibilityLabel="Delete case"
          >
            <Trash2 size={19} color={colors.danger} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard
          accentColor={isCaseCompleted ? colors.success : colors.primary}
          style={styles.headerCard}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('PatientDetails', {
                  patientId: activeCase.patientId,
                })
              }
              style={styles.patientBadgeRow}
            >
              <User size={18} color={colors.primary} />
              <Text style={styles.patientName}>
                {activeCase.patientName ?? 'Patient'}
              </Text>
            </TouchableOpacity>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: isCaseCompleted
                    ? colors.successLight
                    : colors.primaryLight,
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  {
                    color: isCaseCompleted
                      ? colors.success
                      : colors.primaryDark,
                  },
                ]}
              >
                {activeCase.status}
              </Text>
            </View>
          </View>

          {activeCase.patientPhone ? (
            <Text style={styles.phoneText}>{activeCase.patientPhone}</Text>
          ) : null}

          <View style={styles.metaLine}>
            <Calendar size={14} color={colors.textSecondary} />
            <Text style={styles.metaText}>
              Main Date: {formatDisplayDateTime(activeCase.mainDatetime)}
            </Text>
          </View>
        </AppCard>

        <Text style={styles.sectionTitle}>Workflow Stages</Text>

        {activeCase.stages.map((stage, idx) => {
          const isCompleted = stage.status === 'COMPLETED';
          const isMissed = stage.status === 'MISSED';
          const accent = isCompleted
            ? colors.success
            : isMissed
            ? colors.danger
            : colors.primary;

          return (
            <AppCard key={stage.id} accentColor={accent} style={styles.stageCard}>
              <View style={styles.stageHeader}>
                <View style={styles.stageTitleWrap}>
                  <Text style={styles.stageTitle}>
                    {idx + 1}. {stage.stageNameSnapshot}
                  </Text>
                  <View style={styles.dueRow}>
                    <Clock size={13} color={accent} />
                    <Text style={[styles.dueText, { color: accent }]}>
                      Due: {formatDisplayDateTime(stage.dueDatetime)}
                    </Text>
                  </View>
                </View>

                <View style={styles.stageRight}>
                  <View
                    style={[
                      styles.stageBadge,
                      {
                        backgroundColor: isCompleted
                          ? colors.successLight
                          : isMissed
                          ? colors.dangerLight
                          : colors.primaryLight,
                      },
                    ]}
                  >
                    <Text style={[styles.stageBadgeText, { color: accent }]}>
                      {stage.status}
                    </Text>
                  </View>
                  {!isCompleted ? (
                    <TouchableOpacity
                      onPress={() =>
                        navigation.navigate('EditStageTime', {
                          caseId: activeCase.id,
                          caseStageId: stage.id,
                        })
                      }
                      style={styles.editTimeBtn}
                      accessibilityLabel="Edit stage due time"
                    >
                      <Edit3 size={15} color={colors.primary} />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <View style={styles.checkboxList}>
                {stage.checkboxes.length === 0 ? (
                  isCompleted ? (
                    <View style={styles.noCbDone}>
                      <CheckCircle2 size={16} color={colors.success} />
                      <Text style={styles.noCbDoneText}>Stage completed</Text>
                    </View>
                  ) : (
                    <AppButton
                      label="Mark Stage Complete"
                      variant="secondary"
                      onPress={() =>
                        handleCompleteStageWithoutCheckboxes(stage.id)
                      }
                    />
                  )
                ) : (
                  stage.checkboxes.map((cb) => (
                    <CheckboxItem
                      key={cb.id}
                      label={cb.labelSnapshot}
                      checked={cb.isCompleted}
                      subtitle={
                        cb.completedAt
                          ? `Completed ${formatShortDateTime(cb.completedAt)}`
                          : undefined
                      }
                      onToggle={() => handleToggleCheckbox(cb.id)}
                    />
                  ))
                )}
              </View>
            </AppCard>
          );
        })}

        <Text style={styles.sectionTitle}>
          Case Reminders ({caseReminders.length})
        </Text>
        <AppCard>
          {caseReminders.length === 0 ? (
            <Text style={styles.emptyRemText}>
              No scheduled reminders recorded for this case.
            </Text>
          ) : (
            caseReminders.map((rem) => (
              <View key={rem.id} style={styles.remRow}>
                {rem.reminderType === 'ALARM' ? (
                  <AlarmClock size={16} color={colors.warning} />
                ) : (
                  <Bell size={16} color={colors.primary} />
                )}
                <View style={styles.remInfo}>
                  <Text style={styles.remTitle}>
                    {rem.stageName} • {rem.reminderType}
                  </Text>
                  <Text style={styles.remSub}>
                    {formatDisplayDateTime(rem.triggerDatetime)}
                    {rem.ringCount > 0 ? ` • Re-rings: ${rem.ringCount}/5` : ''}
                  </Text>
                </View>
                <Text style={styles.remStatus}>{rem.status}</Text>
              </View>
            ))
          )}
        </AppCard>
      </ScrollView>

      <ConfirmationDialog
        visible={deleteVisible}
        title="Delete Case?"
        message="Deleting this case will cancel all scheduled alarms and notifications for every stage. This cannot be undone."
        confirmLabel="Delete Case"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  deleteIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCard: { marginBottom: spacing.xl },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  patientBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flex: 1,
  },
  patientName: {
    ...typography.title,
    fontSize: 19,
  },
  statusPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statusText: {
    ...typography.overline,
  },
  phoneText: {
    ...typography.caption,
    marginTop: 4,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  metaText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  stageCard: {
    marginBottom: spacing.md,
  },
  stageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stageTitleWrap: {
    flex: 1,
  },
  stageTitle: {
    ...typography.subheading,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  dueText: {
    ...typography.captionBold,
  },
  stageRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  stageBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  stageBadgeText: {
    ...typography.overline,
    fontSize: 10,
  },
  editTimeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxList: {
    marginTop: spacing.md,
  },
  noCbDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  noCbDoneText: {
    ...typography.captionBold,
    color: colors.success,
  },
  emptyRemText: {
    ...typography.caption,
    textAlign: 'center',
  },
  remRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  remInfo: { flex: 1 },
  remTitle: { ...typography.bodyMedium, fontSize: 14 },
  remSub: { ...typography.caption, marginTop: 2 },
  remStatus: { ...typography.overline, color: colors.textSecondary },
});
