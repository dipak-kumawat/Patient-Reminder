import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HeartPulse } from 'lucide-react-native';
import { getDatabase, getSetting } from '../../database/db';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { AlarmService } from '../../services/AlarmService';
import { PermissionService } from '../../services/PermissionService';
import { SchedulingService } from '../../services/SchedulingService';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen: React.FC<Props> = ({ navigation }) => {
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        await getDatabase();
        await SchedulingService.reconcileSevenDaySchedule();

        const activeAlarm = await AlarmService.getActiveRingingAlarm();
        if (!active) {
          return;
        }
        if (activeAlarm) {
          navigation.replace('AlarmScreen', {
            reminderId: activeAlarm.reminderId,
            androidAlarmId: activeAlarm.androidAlarmId,
          });
          return;
        }

        const navTarget = await AlarmService.getInitialNavigationTarget();
        if (!active) {
          return;
        }
        if (navTarget?.screen === 'AlarmScreen' && navTarget.reminderId) {
          navigation.replace('AlarmScreen', {
            reminderId: navTarget.reminderId,
          });
          return;
        }
        if (navTarget?.screen === 'CaseDetails' && navTarget.caseId) {
          navigation.reset({
            index: 1,
            routes: [
              { name: 'MainTabs' },
              { name: 'CaseDetails', params: { caseId: navTarget.caseId } },
            ],
          });
          return;
        }

        const [setupDone, permStatus] = await Promise.all([
          getSetting('initial_setup_completed'),
          PermissionService.getStatus(),
        ]);
        if (!active) {
          return;
        }

        const criticalGranted =
          permStatus.notifications && permStatus.exactAlarm;

        if (setupDone === 'true' || criticalGranted) {
          navigation.replace('MainTabs');
        } else {
          navigation.replace('PermissionSetup');
        }
      } catch {
        if (active) {
          navigation.replace('MainTabs');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.logoCard}>
        <HeartPulse size={44} color={colors.white} />
      </View>
      <Text style={styles.title}>Patient Reminder</Text>
      <Text style={styles.subtitle}>
        Offline Clinical Workflow & Alarm Assistant
      </Text>
      <ActivityIndicator
        size="small"
        color={colors.primary}
        style={styles.loader}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  logoCard: {
    width: 84,
    height: 84,
    borderRadius: radii.cardLg + 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.display,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.caption,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  loader: {
    marginTop: spacing.xxl,
  },
});
