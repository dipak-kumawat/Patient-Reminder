import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlarmClock, BellOff, Clock } from 'lucide-react-native';
import { useAlarmManager } from '../hooks/useAlarmManager';
import { RootStackParamList } from '../navigation/navigationRef';
import { alarmSoundService } from '../services/alarmSoundService';
import { formatAlarmTime } from '../utils/alarmTime';

type Props = NativeStackScreenProps<RootStackParamList, 'AlarmRinging'>;

export default function AlarmRingingScreen({ navigation, route }: Props) {
  const { alarmId, isSnooze } = route.params;
  const { alarms, use24Hour, snoozeAlarm, dismissRingingAlarm } =
    useAlarmManager();

  const alarm = useMemo(
    () => alarms.find(item => item.id === alarmId),
    [alarms, alarmId],
  );

  const [now, setNow] = useState(() => new Date());
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  useEffect(() => {
    const soundId = alarm?.sound ?? 'default';
    const vibration = alarm?.vibration ?? true;
    alarmSoundService.startAlarm(soundId, vibration).catch(() => {});

    return () => {
      alarmSoundService.stopAlarm().catch(() => {});
    };
  }, [alarm?.sound, alarm?.vibration]);

  const handleDismiss = useCallback(async () => {
    await dismissRingingAlarm(alarmId);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('AlarmList');
    }
  }, [alarmId, dismissRingingAlarm, navigation]);

  const handleSnooze = useCallback(async () => {
    await snoozeAlarm(alarmId);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('AlarmList');
    }
  }, [alarmId, navigation, snoozeAlarm]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        // Require explicit Dismiss or Snooze rather than silently leaving sound active.
        return true;
      },
    );
    return () => subscription.remove();
  }, []);

  const currentClock = formatAlarmTime(
    now.getHours(),
    now.getMinutes(),
    use24Hour,
  );
  const alarmClock = alarm
    ? formatAlarmTime(alarm.hour, alarm.minute, use24Hour)
    : currentClock;

  const snoozeMinutes = alarm?.snoozeDuration ?? 5;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <View style={styles.container}>
        <View style={styles.topSection}>
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>
              {isSnooze ? 'SNOOZED ALARM' : 'ALARM RINGING'}
            </Text>
          </View>

          <Text style={styles.dateText}>
            {now.toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </View>

        <View style={styles.centerSection}>
          <Animated.View
            style={[
              styles.pulseRing,
              { transform: [{ scale: pulseAnim }] },
            ]}>
            <View style={styles.iconCircle}>
              <AlarmClock size={52} color="#FFFFFF" />
            </View>
          </Animated.View>

          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{alarmClock.timeText}</Text>
            {alarmClock.period ? (
              <Text style={styles.periodText}>{alarmClock.period}</Text>
            ) : null}
          </View>

          <Text style={styles.alarmTitle}>{alarm?.title || 'Alarm'}</Text>
          {alarm?.description ? (
            <Text style={styles.alarmDescription}>{alarm.description}</Text>
          ) : null}
        </View>

        <View style={styles.actionsSection}>
          <Pressable
            onPress={() => {
              handleSnooze().catch(() => {});
            }}
            style={({ pressed }) => [
              styles.snoozeBtn,
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Snooze for ${snoozeMinutes} minutes`}>
            <Clock size={22} color="#E2E8F0" />
            <Text style={styles.snoozeText}>Snooze ({snoozeMinutes} min)</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              handleDismiss().catch(() => {});
            }}
            style={({ pressed }) => [
              styles.dismissBtn,
              pressed && styles.btnPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Dismiss alarm">
            <BellOff size={22} color="#FFFFFF" />
            <Text style={styles.dismissText}>Dismiss</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  topSection: {
    alignItems: 'center',
  },
  statusPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.5)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 12,
  },
  statusPillText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  dateText: {
    color: '#94A3B8',
    fontSize: 15,
    fontWeight: '500',
  },
  centerSection: {
    alignItems: 'center',
  },
  pulseRing: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(37, 99, 235, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  iconCircle: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 18,
    elevation: 8,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  timeText: {
    fontSize: 64,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.5,
  },
  periodText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#93C5FD',
  },
  alarmTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 10,
    textAlign: 'center',
  },
  alarmDescription: {
    fontSize: 15,
    color: '#94A3B8',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  actionsSection: {
    gap: 14,
  },
  snoozeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 18,
    borderRadius: 18,
  },
  snoozeText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#DC2626',
    paddingVertical: 18,
    borderRadius: 18,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  dismissText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  btnPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.98 }],
  },
});
