import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { AlarmPermissionStatus } from '../types/alarm';

interface PermissionBannerProps {
  permissions: AlarmPermissionStatus;
  onRequestNotifications: () => void;
  onOpenExactAlarmSettings: () => void;
  onOpenBatterySettings: () => void;
}

export function PermissionBanner({
  permissions,
  onRequestNotifications,
  onOpenExactAlarmSettings,
  onOpenBatterySettings,
}: PermissionBannerProps) {
  if (!permissions.notificationsGranted) {
    return (
      <View style={styles.banner}>
        <AlertTriangle size={18} color="#B45309" />
        <View style={styles.textCol}>
          <Text style={styles.title}>Notifications Disabled</Text>
          <Text style={styles.subtitle}>
            Enable notifications so scheduled alarms can alert you on time.
          </Text>
        </View>
        <Pressable onPress={onRequestNotifications} style={styles.actionBtn}>
          <Text style={styles.actionText}>Enable</Text>
        </Pressable>
      </View>
    );
  }

  if (Platform.OS === 'android' && !permissions.exactAlarmGranted) {
    return (
      <View style={styles.banner}>
        <AlertTriangle size={18} color="#B45309" />
        <View style={styles.textCol}>
          <Text style={styles.title}>Exact Alarm Access Required</Text>
          <Text style={styles.subtitle}>
            Allow "Alarms & reminders" in Android settings for exact timing.
          </Text>
        </View>
        <Pressable onPress={onOpenExactAlarmSettings} style={styles.actionBtn}>
          <Text style={styles.actionText}>Settings</Text>
        </Pressable>
      </View>
    );
  }

  if (Platform.OS === 'android' && permissions.batteryOptimizationEnabled) {
    return (
      <View style={styles.banner}>
        <AlertTriangle size={18} color="#B45309" />
        <View style={styles.textCol}>
          <Text style={styles.title}>Battery Optimization Active</Text>
          <Text style={styles.subtitle}>
            Disable battery optimization for reliable background alarm delivery.
          </Text>
        </View>
        <Pressable onPress={onOpenBatterySettings} style={styles.actionBtn}>
          <Text style={styles.actionText}>Adjust</Text>
        </Pressable>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  subtitle: {
    fontSize: 12,
    color: '#78350F',
    marginTop: 2,
  },
  actionBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
