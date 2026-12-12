import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlarmClock,
  BatteryCharging,
  Bell,
  CheckCircle2,
  Info,
  ShieldAlert,
} from 'lucide-react-native';
import { AppButton, AppCard, AppHeader } from '../../components';
import { setSetting } from '../../database/db';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { NativePermissionStatus } from '../../services/nativeAlarmBridge';
import { PermissionService } from '../../services/PermissionService';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PermissionSetup'>;

export const PermissionSetupScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const fromSettings = route.params?.fromSettings ?? false;
  const [status, setStatus] = useState<NativePermissionStatus | null>(null);

  const refreshStatus = useCallback(async () => {
    const next = await PermissionService.getStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    refreshStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshStatus();
      }
    });
    return () => sub.remove();
  }, [refreshStatus]);

  const handleRequestNotifications = async () => {
    await PermissionService.requestNotifications();
    await refreshStatus();
  };

  const handleContinue = async () => {
    await setSetting('initial_setup_completed', 'true').catch(() => {});
    if (fromSettings) {
      navigation.goBack();
    } else {
      navigation.replace('MainTabs');
    }
  };

  const oemHint = status
    ? PermissionService.getManufacturerGuidance(status.manufacturer)
    : null;

  const renderBadge = (granted: boolean | undefined) => (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: granted ? colors.successLight : colors.warningLight,
        },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: granted ? colors.success : colors.warning },
        ]}
      >
        {granted ? 'GRANTED' : 'REQUIRED'}
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Device Permissions"
        subtitle="Verified against actual Android settings"
        onBack={fromSettings ? () => navigation.goBack() : undefined}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lead}>
          Patient Reminder works completely offline. Android requires these system permissions so alarms ring accurately even when locked or idle.
        </Text>

        <AppCard style={styles.card}>
          <View style={styles.row}>
            <Bell size={22} color={colors.primary} />
            <View style={styles.textBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.itemTitle}>Notifications</Text>
                {renderBadge(status?.notifications)}
              </View>
              <Text style={styles.itemDesc}>
                Shows silent reminders and active alarm Accept / Decline controls.
              </Text>
              {!status?.notifications ? (
                <AppButton
                  label="Allow Notifications"
                  variant="secondary"
                  fullWidth={false}
                  onPress={handleRequestNotifications}
                  style={styles.actionBtn}
                />
              ) : (
                <View style={styles.grantedRow}>
                  <CheckCircle2 size={15} color={colors.success} />
                  <Text style={styles.grantedText}>Permission enabled</Text>
                </View>
              )}
            </View>
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.row}>
            <AlarmClock size={22} color={colors.warning} />
            <View style={styles.textBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.itemTitle}>Exact Alarms</Text>
                {renderBadge(status?.exactAlarm)}
              </View>
              <Text style={styles.itemDesc}>
                Required on Android 12+ so AlarmManager fires at the exact scheduled minute.
              </Text>
              {!status?.exactAlarm ? (
                <AppButton
                  label="Open Exact Alarm Settings"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => PermissionService.openExactAlarmSettings()}
                  style={styles.actionBtn}
                />
              ) : (
                <View style={styles.grantedRow}>
                  <CheckCircle2 size={15} color={colors.success} />
                  <Text style={styles.grantedText}>Exact alarm permitted</Text>
                </View>
              )}
            </View>
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.row}>
            <ShieldAlert size={22} color={colors.danger} />
            <View style={styles.textBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.itemTitle}>Full-Screen Alerts</Text>
                {renderBadge(status?.fullScreenIntent)}
              </View>
              <Text style={styles.itemDesc}>
                Allows the ringing alarm screen to appear over the lock screen on Android 14+.
              </Text>
              {!status?.fullScreenIntent ? (
                <AppButton
                  label="Open Full-Screen Settings"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => PermissionService.openFullScreenIntentSettings()}
                  style={styles.actionBtn}
                />
              ) : (
                <View style={styles.grantedRow}>
                  <CheckCircle2 size={15} color={colors.success} />
                  <Text style={styles.grantedText}>Full-screen alert enabled</Text>
                </View>
              )}
            </View>
          </View>
        </AppCard>

        <AppCard style={styles.card}>
          <View style={styles.row}>
            <BatteryCharging size={22} color={colors.success} />
            <View style={styles.textBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.itemTitle}>Battery Optimization</Text>
                {renderBadge(status?.batteryOptimizationIgnored)}
              </View>
              <Text style={styles.itemDesc}>
                Exempting Patient Reminder prevents Android Doze and vendor savers from delaying alarms.
              </Text>
              {!status?.batteryOptimizationIgnored ? (
                <AppButton
                  label="Exempt Battery Optimization"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() =>
                    PermissionService.openBatteryOptimizationSettings()
                  }
                  style={styles.actionBtn}
                />
              ) : (
                <View style={styles.grantedRow}>
                  <CheckCircle2 size={15} color={colors.success} />
                  <Text style={styles.grantedText}>Unrestricted battery</Text>
                </View>
              )}
            </View>
          </View>
        </AppCard>

        {oemHint ? (
          <AppCard accentColor={colors.primary} style={styles.card}>
            <View style={styles.row}>
              <Info size={20} color={colors.primary} />
              <View style={styles.textBlock}>
                <Text style={styles.itemTitle}>
                  Device Guidance ({status?.manufacturer})
                </Text>
                <Text style={styles.itemDesc}>{oemHint}</Text>
                <AppButton
                  label="Open App Info"
                  variant="outline"
                  fullWidth={false}
                  onPress={() => PermissionService.openAppDetailsSettings()}
                  style={styles.actionBtn}
                />
              </View>
            </View>
          </AppCard>
        ) : null}

        <AppButton
          label={fromSettings ? 'Done' : 'Continue to Dashboard'}
          onPress={handleContinue}
          style={styles.continueButton}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  lead: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  card: { marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  textBlock: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitle: { ...typography.subheading, flex: 1 },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.overline,
    fontSize: 10,
  },
  itemDesc: {
    ...typography.caption,
    marginTop: 4,
  },
  actionBtn: {
    marginTop: spacing.md,
    minHeight: 40,
    paddingVertical: spacing.sm,
  },
  grantedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  grantedText: {
    ...typography.captionBold,
    color: colors.success,
  },
  continueButton: {
    marginTop: spacing.md,
  },
});
