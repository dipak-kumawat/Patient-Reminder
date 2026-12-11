import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlarmClock, Plus } from 'lucide-react-native';
import { AlarmCard } from '../components/AlarmCard';
import { NextAlarmBanner } from '../components/NextAlarmBanner';
import { PermissionBanner } from '../components/PermissionBanner';
import { useAlarmManager } from '../hooks/useAlarmManager';
import { RootStackParamList } from '../navigation/navigationRef';
import { Alarm } from '../types/alarm';

type Props = NativeStackScreenProps<RootStackParamList, 'AlarmList'>;

export default function AlarmListScreen({ navigation }: Props) {
  const {
    alarms,
    use24Hour,
    permissions,
    isLoading,
    error,
    toggleAlarm,
    deleteAlarm,
    getNextAlarm,
    toggleTimeFormat,
    requestPermissions,
    openExactAlarmSettings,
    openBatteryOptimizationSettings,
    clearError,
  } = useAlarmManager();

  const nextAlarm = useMemo(() => getNextAlarm(), [getNextAlarm]);

  const handleToggle = useCallback(
    (id: string, enabled: boolean) => {
      toggleAlarm(id, enabled).catch(err => {
        Alert.alert(
          'Unable to Update Alarm',
          err instanceof Error ? err.message : 'Please check alarm permissions.',
        );
      });
    },
    [toggleAlarm],
  );

  const handleEdit = useCallback(
    (alarmId: string) => {
      navigation.navigate('CreateEditAlarm', { alarmId });
    },
    [navigation],
  );

  const handleDelete = useCallback(
    (alarm: Alarm) => {
      Alert.alert(
        'Delete Alarm',
        `Are you sure you want to delete "${alarm.title || 'Alarm'}"?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              deleteAlarm(alarm.id).catch(() => {});
            },
          },
        ],
      );
    },
    [deleteAlarm],
  );

  const handleCreate = useCallback(() => {
    navigation.navigate('CreateEditAlarm');
  }, [navigation]);

  const renderAlarmItem = useCallback(
    ({ item }: { item: Alarm }) => (
      <AlarmCard
        alarm={item}
        use24Hour={use24Hour}
        isNextUpcoming={nextAlarm?.alarm.id === item.id}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    ),
    [use24Hour, nextAlarm?.alarm.id, handleToggle, handleEdit, handleDelete],
  );

  const keyExtractor = useCallback((item: Alarm) => item.id, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Alarms</Text>
          <Text style={styles.headerSubtitle}>
            {alarms.filter(a => a.enabled).length} of {alarms.length} active
          </Text>
        </View>

        <Pressable
          onPress={() => {
            toggleTimeFormat().catch(() => {});
          }}
          style={styles.formatToggle}
          accessibilityRole="button"
          accessibilityLabel="Toggle 12-hour or 24-hour time format">
          <Text style={styles.formatText}>{use24Hour ? '24H' : '12H'}</Text>
        </Pressable>
      </View>

      {error ? (
        <Pressable onPress={clearError} style={styles.errorBanner}>
          <Text style={styles.errorText}>{error} (Tap to dismiss)</Text>
        </Pressable>
      ) : null}

      {isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : (
        <FlatList
          data={alarms}
          keyExtractor={keyExtractor}
          renderItem={renderAlarmItem}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <>
              <PermissionBanner
                permissions={permissions}
                onRequestNotifications={() => {
                  requestPermissions().catch(() => {});
                }}
                onOpenExactAlarmSettings={() => {
                  openExactAlarmSettings().catch(() => {});
                }}
                onOpenBatterySettings={() => {
                  openBatteryOptimizationSettings().catch(() => {});
                }}
              />
              <NextAlarmBanner nextAlarm={nextAlarm} use24Hour={use24Hour} />
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <AlarmClock size={34} color="#2563EB" />
              </View>
              <Text style={styles.emptyTitle}>No alarms scheduled</Text>
              <Text style={styles.emptyDescription}>
                Tap the + button below to create your first alarm or reminder.
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <Pressable
        onPress={handleCreate}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="Create new alarm">
        <Plus size={28} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  formatToggle: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  formatText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  errorBanner: {
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '600',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 26,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  fabPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
});
