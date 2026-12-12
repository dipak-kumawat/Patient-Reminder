import React, { useCallback } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Bell,
  BriefcaseMedical,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus,
  Users,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  EmptyState,
  ReminderCard,
  StatCard,
} from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/navigationTypes';
import { useCaseStore } from '../../store/caseStore';
import { useReminderStore } from '../../store/reminderStore';
import { colors, radii, spacing, typography } from '../../theme';
import {
  formatDisplayDate,
  formatDisplayTime,
  getGreeting,
} from '../../utils/dateUtils';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const DashboardScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { stats, todayTasks, loading, fetchDashboardData } = useCaseStore();
  const { upcomingReminders, fetchUpcomingReminders } = useReminderStore();
  const todayLabel = formatDisplayDate(new Date().toISOString());

  const loadDashboard = useCallback(() => {
    fetchDashboardData().catch(() => {});
    fetchUpcomingReminders().catch(() => {});
  }, [fetchDashboardData, fetchUpcomingReminders]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard]),
  );

  const previewReminders = upcomingReminders.slice(0, 3);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, spacing.lg) + spacing.sm },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadDashboard}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.dateText}>{todayLabel}</Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('UpcomingReminders')}
            style={styles.bellButton}
            accessibilityRole="button"
            accessibilityLabel="Upcoming reminders"
          >
            <Bell size={22} color={colors.primary} />
            {upcomingReminders.length > 0 ? (
              <View style={styles.badgeDot} />
            ) : null}
          </TouchableOpacity>
        </View>

        <AppButton
          label="Create New Case"
          icon={<Plus size={18} color={colors.white} />}
          onPress={() => navigation.navigate('CreateCase')}
          style={styles.ctaButton}
        />

        <View style={styles.statsGrid}>
          <StatCard
            label="Total Patients"
            value={stats.totalPatients}
            icon={<Users size={18} color={colors.primary} />}
            style={styles.statItem}
          />
          <StatCard
            label="Active Cases"
            value={stats.activeCases}
            icon={<BriefcaseMedical size={18} color={colors.primaryDark} />}
            tintColor={colors.primaryDark}
            style={styles.statItem}
          />
          <StatCard
            label="Pending Stages"
            value={stats.pendingStages}
            icon={<Clock size={18} color={colors.warning} />}
            tintColor={colors.warning}
            backgroundTint={colors.warningLight}
            style={styles.statItem}
          />
          <StatCard
            label="Completed Today"
            value={stats.completedStagesToday}
            icon={<CheckCircle2 size={18} color={colors.success} />}
            tintColor={colors.success}
            backgroundTint={colors.successLight}
            style={styles.statItem}
          />
        </View>

        <AppCard
          accentColor={colors.danger}
          style={styles.missedCard}
          onPress={() => navigation.navigate('ReminderHistory')}
        >
          <View style={styles.missedRow}>
            <View style={styles.missedLeft}>
              <AlertTriangle size={20} color={colors.danger} />
              <Text style={styles.missedLabel}>Missed Stages</Text>
            </View>
            <Text style={styles.missedValue}>{stats.missedStages}</Text>
          </View>
        </AppCard>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Reminders</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('UpcomingReminders')}
          >
            <Text style={styles.linkText}>View all</Text>
          </TouchableOpacity>
        </View>

        {previewReminders.length === 0 ? (
          <EmptyState
            icon={<Bell size={28} color={colors.primary} />}
            title="No upcoming reminders"
            description="Reminders scheduled from patient cases will appear here."
          />
        ) : (
          previewReminders.map((rem) => (
            <ReminderCard
              key={rem.id}
              reminder={rem}
              onPress={() =>
                navigation.navigate('CaseDetails', { caseId: rem.caseId })
              }
            />
          ))
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Patient Tasks</Text>
        </View>

        {todayTasks.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck size={28} color={colors.primary} />}
            title="No pending tasks for today"
            description="Create a patient and template, then assign a new case to track tasks."
            actionLabel={stats.totalPatients === 0 ? 'Add Patient' : 'Create Case'}
            onAction={() =>
              navigation.navigate(
                stats.totalPatients === 0 ? 'PatientForm' : 'CreateCase',
              )
            }
          />
        ) : (
          todayTasks.map((task) => {
            const isMissed = task.status === 'MISSED';
            return (
              <AppCard
                key={task.caseStageId}
                accentColor={isMissed ? colors.danger : colors.primary}
                style={styles.taskCard}
                onPress={() =>
                  navigation.navigate('CaseDetails', { caseId: task.caseId })
                }
              >
                <View style={styles.taskRow}>
                  <View style={styles.taskInfo}>
                    <View style={styles.taskTop}>
                      <Text style={styles.taskPatient} numberOfLines={1}>
                        {task.patientName}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: isMissed
                              ? colors.dangerLight
                              : colors.warningLight,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            {
                              color: isMissed ? colors.danger : colors.warning,
                            },
                          ]}
                        >
                          {isMissed ? 'MISSED' : 'PENDING'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.taskStage}>{task.stageName}</Text>
                    <Text style={styles.taskMeta}>
                      Due {formatDisplayTime(task.dueDatetime)}
                      {task.totalCheckboxes > 0
                        ? ` • ${task.completedCheckboxes}/${task.totalCheckboxes} checked`
                        : ''}
                    </Text>
                  </View>
                  <ChevronRight size={19} color={colors.textMuted} />
                </View>
              </AppCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  greeting: {
    ...typography.title,
  },
  dateText: {
    ...typography.caption,
    marginTop: 2,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  ctaButton: {
    marginBottom: spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  statItem: {
    width: '48%',
  },
  missedCard: {
    marginTop: spacing.md,
  },
  missedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  missedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  missedLabel: {
    ...typography.subheading,
  },
  missedValue: {
    ...typography.title,
    color: colors.danger,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.heading,
  },
  linkText: {
    ...typography.captionBold,
    color: colors.primary,
  },
  taskCard: {
    marginBottom: spacing.md,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taskInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  taskTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  taskPatient: {
    ...typography.subheading,
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  statusPillText: {
    ...typography.overline,
    fontSize: 10,
  },
  taskStage: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 2,
  },
  taskMeta: {
    ...typography.captionBold,
    color: colors.primaryDark,
    marginTop: 4,
  },
});
