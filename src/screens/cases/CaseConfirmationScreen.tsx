import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlarmClock,
  AlertTriangle,
  Bell,
  Calendar,
  CheckSquare,
  User,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  EmptyState,
  LoadingState,
} from '../../components';
import { caseRepository } from '../../database/repositories/caseRepository';
import { patientRepository } from '../../database/repositories/patientRepository';
import { templateRepository } from '../../database/repositories/templateRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useCaseStore } from '../../store/caseStore';
import { colors, spacing, typography } from '../../theme';
import {
  CalculatedStagePreview,
  SchedulingConflict,
} from '../../types/case';
import { Patient } from '../../types/patient';
import { TemplateWithStages } from '../../types/template';
import {
  calculateReminderTriggerDatetime,
  calculateStageDueDatetime,
  formatDisplayDateTime,
  formatOffsetLabel,
  isTimestampInPast,
} from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'CaseConfirmation'>;

export const CaseConfirmationScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { patientId, templateId, mainDatetime } = route.params;
  const { createCase } = useCaseStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [template, setTemplate] = useState<TemplateWithStages | null>(null);
  const [previewStages, setPreviewStages] = useState<CalculatedStagePreview[]>(
    [],
  );
  const [conflicts, setConflicts] = useState<SchedulingConflict[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [pat, tpl] = await Promise.all([
          patientRepository.getById(patientId),
          templateRepository.getById(templateId),
        ]);
        if (!active) {
          return;
        }
        setPatient(pat);
        setTemplate(tpl);

        if (tpl) {
          const calculated: CalculatedStagePreview[] = tpl.stages.map(
            (stage) => {
              const dueDatetime = calculateStageDueDatetime(
                mainDatetime,
                stage.timingType,
                stage.timingValue,
                stage.timingConfig,
              );
              return {
                tempId: stage.id,
                stageName: stage.name,
                position: stage.position,
                dueDatetime,
                checkboxLabels: stage.checkboxes.map((cb) => cb.label),
                reminders: stage.reminders.map((rem) => {
                  const triggerDatetime = calculateReminderTriggerDatetime(
                    dueDatetime,
                    rem.offsetMinutes,
                  );
                  return {
                    offsetMinutes: rem.offsetMinutes,
                    reminderType: rem.reminderType,
                    triggerDatetime,
                    isInPast: isTimestampInPast(triggerDatetime),
                  };
                }),
              };
            },
          );

          setPreviewStages(calculated);

          const detected = await caseRepository.findStageConflicts(
            calculated.map((s) => s.dueDatetime),
          );
          if (active) {
            setConflicts(detected);
          }
        }
      } catch {
        if (active) {
          Alert.alert('Error', 'Unable to calculate schedule preview.');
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
  }, [mainDatetime, patientId, templateId]);

  const handleConfirmSave = async () => {
    if (!patient || !template) {
      return;
    }
    setSaving(true);
    try {
      const { caseRecord, schedulingErrors } = await createCase({
        patientId: patient.id,
        templateId: template.id,
        templateNameSnapshot: template.name,
        mainDatetime,
        stages: previewStages.map((s) => ({
          stageName: s.stageName,
          position: s.position,
          dueDatetime: s.dueDatetime,
          checkboxLabels: s.checkboxLabels,
          reminders: s.reminders.map((r) => ({
            offsetMinutes: r.offsetMinutes,
            reminderType: r.reminderType,
            triggerDatetime: r.triggerDatetime,
          })),
        })),
      });

      if (schedulingErrors.length > 0) {
        Alert.alert(
          'Case Saved With Scheduling Warning',
          `Case was saved locally, but some alarms could not be scheduled:\n${schedulingErrors.join(
            '\n',
          )}`,
        );
      }

      navigation.replace('CaseDetails', { caseId: caseRecord.id });
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not create case.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Confirm Case" onBack={() => navigation.goBack()} />
        <LoadingState message="Calculating due times and checking conflicts..." />
      </View>
    );
  }

  if (!patient || !template) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Confirm Case" onBack={() => navigation.goBack()} />
        <View style={styles.content}>
          <EmptyState
            icon={<AlertTriangle size={28} color={colors.danger} />}
            title="Missing patient or template"
            description="The selected patient or template is no longer available."
            actionLabel="Go Back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Confirm Case Schedule"
        subtitle="Review calculated stages & reminders"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <User size={18} color={colors.primary} />
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>{patient.name}</Text>
              <Text style={styles.summarySub}>
                {patient.phone || 'No phone number'}
              </Text>
            </View>
          </View>
          <View style={[styles.summaryRow, styles.summaryDivider]}>
            <Calendar size={18} color={colors.primary} />
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>{template.name}</Text>
              <Text style={styles.summarySub}>
                Main Time: {formatDisplayDateTime(mainDatetime)}
              </Text>
            </View>
          </View>
        </AppCard>

        {conflicts.length > 0 ? (
          <AppCard accentColor={colors.warning} style={styles.conflictCard}>
            <View style={styles.conflictHeader}>
              <AlertTriangle size={20} color={colors.warning} />
              <Text style={styles.conflictTitle}>
                Another patient is already scheduled at this time.
              </Text>
            </View>
            {conflicts.map((c, idx) => (
              <Text key={`${c.caseId}_${idx}`} style={styles.conflictItem}>
                • {c.patientName} — {c.stageName} (
                {formatDisplayDateTime(c.dueDatetime)})
              </Text>
            ))}
            <Text style={styles.conflictNote}>
              You can still continue and save this case if intended.
            </Text>
          </AppCard>
        ) : null}

        <Text style={styles.sectionTitle}>
          Calculated Stages ({previewStages.length})
        </Text>

        {previewStages.map((stage, idx) => (
          <AppCard key={stage.tempId} style={styles.stageCard}>
            <View style={styles.stageHeader}>
              <View style={styles.orderBadge}>
                <Text style={styles.orderText}>{idx + 1}</Text>
              </View>
              <View style={styles.stageHeaderText}>
                <Text style={styles.stageName}>{stage.stageName}</Text>
                <Text style={styles.dueText}>
                  Due: {formatDisplayDateTime(stage.dueDatetime)}
                </Text>
              </View>
            </View>

            {stage.checkboxLabels.length > 0 ? (
              <View style={styles.subBlock}>
                <View style={styles.subHeader}>
                  <CheckSquare size={14} color={colors.textSecondary} />
                  <Text style={styles.subHeaderText}>
                    Checklist ({stage.checkboxLabels.length})
                  </Text>
                </View>
                {stage.checkboxLabels.map((lbl, cIdx) => (
                  <Text key={`${lbl}_${cIdx}`} style={styles.subItem}>
                    • {lbl}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={styles.subBlock}>
              <Text style={styles.subHeaderText}>
                Reminders ({stage.reminders.length})
              </Text>
              {stage.reminders.length === 0 ? (
                <Text style={styles.subItem}>No reminders configured</Text>
              ) : (
                stage.reminders.map((rem, rIdx) => (
                  <View key={rIdx} style={styles.reminderRow}>
                    {rem.reminderType === 'ALARM' ? (
                      <AlarmClock size={14} color={colors.warning} />
                    ) : (
                      <Bell size={14} color={colors.primary} />
                    )}
                    <Text
                      style={[
                        styles.reminderText,
                        rem.isInPast && styles.pastReminderText,
                      ]}
                    >
                      {rem.reminderType === 'ALARM' ? 'Alarm' : 'Notification'} •{' '}
                      {formatOffsetLabel(rem.offsetMinutes)} (
                      {formatDisplayDateTime(rem.triggerDatetime)})
                      {rem.isInPast ? ' — Skipped (in past)' : ''}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </AppCard>
        ))}

        <View style={styles.actions}>
          <AppButton
            label={
              conflicts.length > 0
                ? 'Save Case Anyway'
                : 'Confirm & Schedule Case'
            }
            loading={saving}
            onPress={handleConfirmSave}
          />
          <AppButton
            label="Go Back & Edit"
            variant="outline"
            disabled={saving}
            onPress={() => navigation.goBack()}
          />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  summaryCard: { marginBottom: spacing.lg },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryDivider: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  summaryText: { flex: 1 },
  summaryTitle: { ...typography.subheading },
  summarySub: { ...typography.caption, marginTop: 2 },
  conflictCard: {
    marginBottom: spacing.lg,
    backgroundColor: colors.warningLight,
  },
  conflictHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  conflictTitle: {
    ...typography.subheading,
    color: colors.textPrimary,
    flex: 1,
  },
  conflictItem: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  conflictNote: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.md,
  },
  stageCard: {
    marginBottom: spacing.md,
  },
  stageHeader: {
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
  stageHeaderText: { flex: 1 },
  stageName: { ...typography.subheading },
  dueText: {
    ...typography.captionBold,
    color: colors.primaryDark,
    marginTop: 2,
  },
  subBlock: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  subHeaderText: {
    ...typography.captionBold,
    marginBottom: 4,
  },
  subItem: {
    ...typography.caption,
    color: colors.textPrimary,
    marginLeft: 4,
    marginBottom: 2,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  reminderText: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  pastReminderText: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
});
