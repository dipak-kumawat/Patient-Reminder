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
  BriefcaseMedical,
  CheckCircle2,
  ChevronRight,
  Edit3,
  FileText,
  Phone,
  Plus,
  Trash2,
  User,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
} from '../../components';
import { caseRepository } from '../../database/repositories/caseRepository';
import { patientRepository } from '../../database/repositories/patientRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { usePatientStore } from '../../store/patientStore';
import { colors, radii, spacing, typography } from '../../theme';
import { CaseRecord } from '../../types/case';
import { Patient } from '../../types/patient';
import { formatDisplayDateTime } from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'PatientDetails'>;

export const PatientDetailsScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { patientId } = route.params;
  const { deletePatient } = usePatientStore();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pat, patCases] = await Promise.all([
        patientRepository.getById(patientId),
        caseRepository.getCasesByPatientId(patientId),
      ]);
      setPatient(pat);
      setCases(patCases);
    } catch {
      Alert.alert('Error', 'Unable to load patient details.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await deletePatient(patientId);
      setDeleteDialogVisible(false);
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete patient.',
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Patient Details" onBack={() => navigation.goBack()} />
        <LoadingState message="Loading patient profile..." />
      </View>
    );
  }

  if (!patient) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Patient Details" onBack={() => navigation.goBack()} />
        <View style={styles.content}>
          <EmptyState
            icon={<User size={28} color={colors.primary} />}
            title="Patient not found"
            description="This patient record may have been deleted."
            actionLabel="Go Back"
            onAction={() => navigation.goBack()}
          />
        </View>
      </View>
    );
  }

  const activeCases = cases.filter((c) => c.status === 'ACTIVE');
  const completedCases = cases.filter((c) => c.status === 'COMPLETED');

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Patient Profile"
        onBack={() => navigation.goBack()}
        rightAction={
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('PatientForm', { patientId: patient.id })
              }
              style={styles.iconAction}
              accessibilityLabel="Edit patient"
            >
              <Edit3 size={19} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setDeleteDialogVisible(true)}
              style={[styles.iconAction, styles.dangerIconAction]}
              accessibilityLabel="Delete patient"
            >
              <Trash2 size={19} color={colors.danger} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.profileCard}>
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              <User size={26} color={colors.primary} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.name}>{patient.name}</Text>
              <View style={styles.phoneRow}>
                <Phone size={14} color={colors.textSecondary} />
                <Text style={styles.phoneText}>
                  {patient.phone || 'No phone number'}
                </Text>
              </View>
            </View>
          </View>

          {patient.note ? (
            <View style={styles.noteBox}>
              <FileText size={15} color={colors.textSecondary} />
              <Text style={styles.noteText}>{patient.note}</Text>
            </View>
          ) : null}

          <View style={styles.countRow}>
            <View style={styles.countChip}>
              <Text style={styles.countNumber}>{activeCases.length}</Text>
              <Text style={styles.countLabel}>Active Cases</Text>
            </View>
            <View style={[styles.countChip, styles.completedChip]}>
              <Text style={[styles.countNumber, { color: colors.success }]}>
                {completedCases.length}
              </Text>
              <Text style={styles.countLabel}>Completed Cases</Text>
            </View>
          </View>
        </AppCard>

        <AppButton
          label="Create New Case"
          icon={<Plus size={18} color={colors.white} />}
          onPress={() =>
            navigation.navigate('CreateCase', {
              preselectedPatientId: patient.id,
            })
          }
          style={styles.createCaseBtn}
        />

        <Text style={styles.sectionTitle}>Active Cases</Text>
        {activeCases.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <Text style={styles.emptyText}>No active cases for this patient.</Text>
          </AppCard>
        ) : (
          activeCases.map((item) => {
            const doneCount = item.stages.filter(
              (s) => s.status === 'COMPLETED',
            ).length;
            return (
              <AppCard
                key={item.id}
                accentColor={colors.primary}
                style={styles.caseCard}
                onPress={() =>
                  navigation.navigate('CaseDetails', { caseId: item.id })
                }
              >
                <View style={styles.caseRow}>
                  <View style={styles.caseInfo}>
                    <Text style={styles.caseTitle}>
                      {item.templateNameSnapshot}
                    </Text>
                    <Text style={styles.caseMeta}>
                      {formatDisplayDateTime(item.mainDatetime)}
                    </Text>
                    <Text style={styles.caseProgress}>
                      {doneCount} / {item.stages.length} stages completed
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.textMuted} />
                </View>
              </AppCard>
            );
          })
        )}

        <Text style={styles.sectionTitle}>Completed Case History</Text>
        {completedCases.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <Text style={styles.emptyText}>No completed cases yet.</Text>
          </AppCard>
        ) : (
          completedCases.map((item) => (
            <AppCard
              key={item.id}
              accentColor={colors.success}
              style={styles.caseCard}
              onPress={() =>
                navigation.navigate('CaseDetails', { caseId: item.id })
              }
            >
              <View style={styles.caseRow}>
                <View style={styles.caseInfo}>
                  <View style={styles.completedTitleRow}>
                    <CheckCircle2 size={16} color={colors.success} />
                    <Text style={styles.caseTitle}>
                      {item.templateNameSnapshot}
                    </Text>
                  </View>
                  <Text style={styles.caseMeta}>
                    {formatDisplayDateTime(item.mainDatetime)}
                  </Text>
                </View>
                <BriefcaseMedical size={18} color={colors.success} />
              </View>
            </AppCard>
          ))
        )}
      </ScrollView>

      <ConfirmationDialog
        visible={deleteDialogVisible}
        title="Delete Patient?"
        message={
          cases.length > 0
            ? `Deleting ${patient.name} will also permanently delete ${cases.length} associated ${
                cases.length === 1 ? 'case' : 'cases'
              } and cancel all pending alarms and notifications.`
            : `Are you sure you want to delete ${patient.name}? This action cannot be undone.`
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteDialogVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconAction: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconAction: {
    backgroundColor: colors.dangerLight,
  },
  profileCard: {
    marginBottom: spacing.lg,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    ...typography.title,
    fontSize: 20,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  phoneText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radii.md,
  },
  noteText: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  countRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  countChip: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.primaryLight,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  completedChip: {
    backgroundColor: colors.successLight,
  },
  countNumber: {
    ...typography.title,
    color: colors.primaryDark,
  },
  countLabel: {
    ...typography.captionBold,
    marginTop: 2,
  },
  createCaseBtn: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  emptyCard: {
    marginBottom: spacing.lg,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
  },
  caseCard: {
    marginBottom: spacing.md,
  },
  caseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  caseInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  completedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  caseTitle: {
    ...typography.subheading,
  },
  caseMeta: {
    ...typography.caption,
    marginTop: 3,
  },
  caseProgress: {
    ...typography.captionBold,
    color: colors.primaryDark,
    marginTop: 4,
  },
});
