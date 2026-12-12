import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ChevronRight,
  History,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';
import { AppButton, AppCard, AppHeader } from '../../components';
import { getSetting } from '../../database/db';
import { MainTabParamList, RootStackParamList } from '../../navigation/navigationTypes';
import { NativePermissionStatus } from '../../services/nativeAlarmBridge';
import { PermissionService } from '../../services/PermissionService';
import { useReminderStore } from '../../store/reminderStore';
import { colors, spacing, typography } from '../../theme';
import { formatDisplayDateTime } from '../../utils/dateUtils';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Settings'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const { syncRollingSchedule } = useReminderStore();
  const [permStatus, setPermStatus] = useState<NativePermissionStatus | null>(
    null,
  );
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    const [status, syncedAt] = await Promise.all([
      PermissionService.getStatus(),
      getSetting('last_rolling_sync_at').catch(() => null),
    ]);
    setPermStatus(status);
    setLastSync(syncedAt);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDiagnostics();
    }, [loadDiagnostics]),
  );

  const handleSyncSchedule = async () => {
    setSyncing(true);
    try {
      const res = await syncRollingSchedule();
      await loadDiagnostics();
      Alert.alert(
        '7-Day Schedule Synced',
        `Scheduled ${res.scheduledCount} upcoming reminder(s) for the next 7 days.${
          res.failedCount > 0 ? `\n${res.failedCount} failed to schedule.` : ''
        }`,
      );
    } catch (err) {
      Alert.alert(
        'Sync Failed',
        err instanceof Error ? err.message : 'Unable to reconcile alarm schedule.',
      );
    } finally {
      setSyncing(false);
    }
  };

  const allGranted = permStatus
    ? PermissionService.isAllCriticalGranted(permStatus)
    : false;

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Settings"
        subtitle="Permissions, alarm diagnostics & offline storage"
      />
      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() =>
              navigation.navigate('PermissionSetup', { fromSettings: true })
            }
          >
            <View style={styles.iconBox}>
              <ShieldCheck
                size={20}
                color={allGranted ? colors.success : colors.warning}
              />
            </View>
            <View style={styles.textBlock}>
              <Text style={styles.title}>Android Alarm Permissions</Text>
              <Text style={styles.subtitle}>
                {allGranted
                  ? 'All critical alarm & battery permissions granted'
                  : 'Action needed — tap to review alarm permissions'}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </AppCard>

        <AppCard style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => navigation.navigate('ReminderHistory')}
          >
            <View style={styles.iconBox}>
              <History size={20} color={colors.primary} />
            </View>
            <View style={styles.textBlock}>
              <Text style={styles.title}>Reminder History</Text>
              <Text style={styles.subtitle}>
                Review acknowledged, missed, and cancelled reminders
              </Text>
            </View>
            <ChevronRight size={20} color={colors.textMuted} />
          </TouchableOpacity>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.syncHeader}>
            <View style={styles.iconBox}>
              <RefreshCw size={20} color={colors.primary} />
            </View>
            <View style={styles.textBlock}>
              <Text style={styles.title}>7-Day Rolling Alarm Window</Text>
              <Text style={styles.subtitle}>
                {lastSync
                  ? `Last synced: ${formatDisplayDateTime(lastSync)}`
                  : 'Not synced yet'}
              </Text>
            </View>
          </View>
          <AppButton
            label="Reconcile & Refresh Schedule"
            variant="secondary"
            loading={syncing}
            onPress={handleSyncSchedule}
            style={styles.syncBtn}
          />
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconBox}>
              <Smartphone size={20} color={colors.success} />
            </View>
            <View style={styles.textBlock}>
              <Text style={styles.title}>Local Offline Mode</Text>
              <Text style={styles.subtitle}>
                All patient, template, case, and alarm records stay locally on this phone in SQLite. No cloud or internet connection is used.
              </Text>
            </View>
          </View>
        </AppCard>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  syncBtn: {
    marginTop: spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  textBlock: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    ...typography.subheading,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
  },
});
