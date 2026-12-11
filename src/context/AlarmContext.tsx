import notifee, { Event, EventType } from '@notifee/react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { ALARM_ACTION_IDS } from '../constants/alarm';
import { navigateToAlarmRinging } from '../navigation/navigationRef';
import { alarmSchedulerService } from '../services/alarmSchedulerService';
import { alarmSoundService } from '../services/alarmSoundService';
import { alarmStorageService } from '../services/alarmStorageService';
import {
  Alarm,
  AlarmPermissionStatus,
  CreateAlarmInput,
  NextAlarmInfo,
  UpdateAlarmInput,
} from '../types/alarm';
import {
  findNextUpcomingAlarm,
  sortAlarmsChronologically,
} from '../utils/alarmTime';

export interface AlarmContextValue {
  alarms: Alarm[];
  use24Hour: boolean;
  permissions: AlarmPermissionStatus;
  isLoading: boolean;
  error: string | null;
  addAlarm: (input: CreateAlarmInput) => Promise<Alarm>;
  updateAlarm: (id: string, updates: UpdateAlarmInput) => Promise<Alarm>;
  deleteAlarm: (id: string) => Promise<void>;
  toggleAlarm: (id: string, enabled?: boolean) => Promise<Alarm>;
  scheduleAlarm: (alarm: Alarm) => Promise<Alarm>;
  cancelAlarm: (id: string) => Promise<void>;
  snoozeAlarm: (id: string) => Promise<void>;
  dismissRingingAlarm: (id: string) => Promise<void>;
  getNextAlarm: () => NextAlarmInfo | null;
  toggleTimeFormat: () => Promise<void>;
  requestPermissions: () => Promise<AlarmPermissionStatus>;
  openExactAlarmSettings: () => Promise<void>;
  openBatteryOptimizationSettings: () => Promise<void>;
  openNotificationSettings: () => Promise<void>;
  refreshAlarms: () => Promise<void>;
  clearError: () => void;
}

const AlarmContext = createContext<AlarmContextValue | undefined>(undefined);

function generateAlarmId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function AlarmProvider({ children }: { children: React.ReactNode }) {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [use24Hour, setUse24Hour] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<AlarmPermissionStatus>({
    notificationsGranted: true,
    exactAlarmGranted: true,
    batteryOptimizationEnabled: false,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const alarmsRef = useRef<Alarm[]>(alarms);
  alarmsRef.current = alarms;
  const permissionsRef = useRef<AlarmPermissionStatus>(permissions);
  permissionsRef.current = permissions;

  const persistAlarms = useCallback(async (nextAlarms: Alarm[]) => {
    const sorted = sortAlarmsChronologically(nextAlarms);
    alarmsRef.current = sorted;
    setAlarms(sorted);
    await alarmStorageService.saveAlarms(sorted);
    return sorted;
  }, []);

  const refreshPermissions = useCallback(async () => {
    try {
      const status = await alarmSchedulerService.getPermissionStatus();
      setPermissions(status);
      return status;
    } catch {
      return permissionsRef.current;
    }
  }, []);

  const scheduleAlarm = useCallback(
    async (alarm: Alarm): Promise<Alarm> => {
      try {
        setError(null);
        const notificationIds = await alarmSchedulerService.scheduleAlarm(alarm);
        const updatedAlarm: Alarm = {
          ...alarm,
          notificationIds,
          updatedAt: new Date().toISOString(),
        };
        const nextList = alarmsRef.current.map(item =>
          item.id === updatedAlarm.id ? updatedAlarm : item,
        );
        await persistAlarms(nextList);
        await refreshPermissions();
        return updatedAlarm;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to schedule alarm.';
        setError(message);
        throw err;
      }
    },
    [persistAlarms, refreshPermissions],
  );

  const cancelAlarm = useCallback(
    async (id: string): Promise<void> => {
      try {
        setError(null);
        const target = alarmsRef.current.find(item => item.id === id);
        await alarmSchedulerService.cancelAlarmNotifications(
          id,
          target?.notificationIds,
        );
        if (target) {
          const nextList = alarmsRef.current.map(item =>
            item.id === id
              ? {
                  ...item,
                  enabled: false,
                  notificationIds: [],
                  updatedAt: new Date().toISOString(),
                }
              : item,
          );
          await persistAlarms(nextList);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to cancel alarm.';
        setError(message);
        throw err;
      }
    },
    [persistAlarms],
  );

  const addAlarm = useCallback(
    async (input: CreateAlarmInput): Promise<Alarm> => {
      try {
        setError(null);
        const nowIso = new Date().toISOString();
        const newAlarm: Alarm = {
          ...input,
          id: generateAlarmId(),
          notificationIds: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        const ids = newAlarm.enabled
          ? await alarmSchedulerService.scheduleAlarm(newAlarm)
          : [];
        const savedAlarm: Alarm = {
          ...newAlarm,
          notificationIds: ids,
        };

        await persistAlarms([...alarmsRef.current, savedAlarm]);
        await refreshPermissions();
        return savedAlarm;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to create alarm.';
        setError(message);
        throw err;
      }
    },
    [persistAlarms, refreshPermissions],
  );

  const updateAlarm = useCallback(
    async (id: string, updates: UpdateAlarmInput): Promise<Alarm> => {
      try {
        setError(null);
        const existing = alarmsRef.current.find(item => item.id === id);
        if (!existing) {
          throw new Error('Alarm not found.');
        }

        // Cancel old triggers first to prevent duplicates when time/days change.
        await alarmSchedulerService.cancelAlarmNotifications(
          id,
          existing.notificationIds,
        );

        const merged: Alarm = {
          ...existing,
          ...updates,
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: new Date().toISOString(),
        };

        const ids = merged.enabled
          ? await alarmSchedulerService.scheduleAlarm(merged)
          : [];
        const finalAlarm: Alarm = {
          ...merged,
          notificationIds: ids,
        };

        const nextList = alarmsRef.current.map(item =>
          item.id === id ? finalAlarm : item,
        );
        await persistAlarms(nextList);
        await refreshPermissions();
        return finalAlarm;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to update alarm.';
        setError(message);
        throw err;
      }
    },
    [persistAlarms, refreshPermissions],
  );

  const deleteAlarm = useCallback(
    async (id: string): Promise<void> => {
      try {
        setError(null);
        const existing = alarmsRef.current.find(item => item.id === id);
        await alarmSchedulerService.cancelAlarmNotifications(
          id,
          existing?.notificationIds,
        );
        const nextList = alarmsRef.current.filter(item => item.id !== id);
        await persistAlarms(nextList);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to delete alarm.';
        setError(message);
        throw err;
      }
    },
    [persistAlarms],
  );

  const toggleAlarm = useCallback(
    async (id: string, explicitEnabled?: boolean): Promise<Alarm> => {
      const existing = alarmsRef.current.find(item => item.id === id);
      if (!existing) {
        throw new Error('Alarm not found.');
      }
      const nextEnabled =
        explicitEnabled !== undefined ? explicitEnabled : !existing.enabled;
      return updateAlarm(id, { enabled: nextEnabled });
    },
    [updateAlarm],
  );

  const snoozeAlarm = useCallback(async (id: string): Promise<void> => {
    try {
      setError(null);
      await alarmSoundService.stopAlarm();
      const target = alarmsRef.current.find(item => item.id === id);
      if (!target) {
        return;
      }
      await alarmSchedulerService.scheduleSnooze(target);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to snooze alarm.';
      setError(message);
      throw err;
    }
  }, []);

  const dismissRingingAlarm = useCallback(
    async (id: string): Promise<void> => {
      try {
        setError(null);
        await alarmSoundService.stopAlarm();
        const target = alarmsRef.current.find(item => item.id === id);
        if (!target) {
          return;
        }
        await notifee.cancelDisplayedNotifications();
        if (target.repeatDays.length === 0) {
          await alarmSchedulerService.cancelAlarmNotifications(
            id,
            target.notificationIds,
          );
          const nextList = alarmsRef.current.map(item =>
            item.id === id
              ? {
                  ...item,
                  enabled: false,
                  notificationIds: [],
                  updatedAt: new Date().toISOString(),
                }
              : item,
          );
          await persistAlarms(nextList);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to dismiss alarm.';
        setError(message);
      }
    },
    [persistAlarms],
  );

  const getNextAlarm = useCallback((): NextAlarmInfo | null => {
    return findNextUpcomingAlarm(alarms);
  }, [alarms]);

  const toggleTimeFormat = useCallback(async () => {
    const next = !use24Hour;
    setUse24Hour(next);
    await alarmStorageService.saveUse24HourFormat(next);
  }, [use24Hour]);

  const requestPermissions = useCallback(async () => {
    const status = await alarmSchedulerService.requestPermissions();
    setPermissions(status);
    return status;
  }, []);

  const openExactAlarmSettings = useCallback(async () => {
    await alarmSchedulerService.openExactAlarmSettings();
  }, []);

  const openBatteryOptimizationSettings = useCallback(async () => {
    await alarmSchedulerService.openBatteryOptimizationSettings();
  }, []);

  const openNotificationSettings = useCallback(async () => {
    await alarmSchedulerService.openNotificationSettings();
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refreshAlarms = useCallback(async () => {
    setIsLoading(true);
    try {
      setError(null);
      const [loadedAlarms, saved24h, lastOffset] = await Promise.all([
        alarmStorageService.loadAlarms(),
        alarmStorageService.loadUse24HourFormat(),
        alarmStorageService.getLastTimezoneOffset(),
      ]);
      setUse24Hour(saved24h);

      await alarmSchedulerService.initialize();
      const currentOffset = new Date().getTimezoneOffset();
      const timezoneChanged =
        lastOffset !== null && lastOffset !== currentOffset;

      const reconciled = await alarmSchedulerService.reconcileAlarms(loadedAlarms);
      await persistAlarms(reconciled);

      if (timezoneChanged || lastOffset === null) {
        await alarmStorageService.saveTimezoneOffset(currentOffset);
      }

      const status = await alarmSchedulerService.getPermissionStatus();
      setPermissions(status);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load scheduled alarms.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [persistAlarms]);

  const handleForegroundNotificationEvent = useCallback(
    async (event: Event) => {
      const { type, detail } = event;
      const notification = detail.notification;
      const alarmId =
        typeof notification?.data?.alarmId === 'string'
          ? notification.data.alarmId
          : undefined;

      if (!alarmId) {
        return;
      }

      const isSnooze = notification?.data?.isSnooze === '1';

      if (type === EventType.DELIVERED || type === EventType.PRESS) {
        navigateToAlarmRinging({ alarmId, isSnooze });
      } else if (type === EventType.ACTION_PRESS) {
        const actionId = detail.pressAction?.id;
        if (notification?.id) {
          await notifee.cancelNotification(notification.id);
        }
        if (actionId === ALARM_ACTION_IDS.DISMISS) {
          await dismissRingingAlarm(alarmId);
        } else if (actionId === ALARM_ACTION_IDS.SNOOZE) {
          await snoozeAlarm(alarmId);
        } else {
          navigateToAlarmRinging({ alarmId, isSnooze });
        }
      }
    },
    [dismissRingingAlarm, snoozeAlarm],
  );

  // Initial bootstrap + check cold-start initial notification.
  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshAlarms();
      if (!mounted) {
        return;
      }
      try {
        const initial = await notifee.getInitialNotification();
        const alarmId =
          typeof initial?.notification?.data?.alarmId === 'string'
            ? initial.notification.data.alarmId
            : undefined;
        if (alarmId) {
          const actionId = initial?.pressAction?.id;
          if (actionId === ALARM_ACTION_IDS.DISMISS) {
            await dismissRingingAlarm(alarmId);
          } else if (actionId === ALARM_ACTION_IDS.SNOOZE) {
            await snoozeAlarm(alarmId);
          } else {
            navigateToAlarmRinging({
              alarmId,
              isSnooze: initial?.notification?.data?.isSnooze === '1',
            });
          }
        }
      } catch {
        // Ignore cold-start notification check errors in tests/simulators.
      }
    })();

    return () => {
      mounted = false;
    };
  }, [dismissRingingAlarm, refreshAlarms, snoozeAlarm]);

  // Foreground notification observer.
  useEffect(() => {
    const unsubscribe = notifee.onForegroundEvent(event => {
      handleForegroundNotificationEvent(event).catch(() => {});
    });
    return unsubscribe;
  }, [handleForegroundNotificationEvent]);

  // Re-check permissions & timezone changes whenever app returns to foreground.
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        (async () => {
          const status = await alarmSchedulerService.getPermissionStatus();
          setPermissions(status);

          const lastOffset = await alarmStorageService.getLastTimezoneOffset();
          const currentOffset = new Date().getTimezoneOffset();
          if (lastOffset !== null && lastOffset !== currentOffset) {
            const reconciled = await alarmSchedulerService.reconcileAlarms(
              alarmsRef.current,
            );
            await persistAlarms(reconciled);
            await alarmStorageService.saveTimezoneOffset(currentOffset);
          }
        })().catch(() => {});
      }
    };

    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, [persistAlarms]);

  const value = useMemo<AlarmContextValue>(
    () => ({
      alarms,
      use24Hour,
      permissions,
      isLoading,
      error,
      addAlarm,
      updateAlarm,
      deleteAlarm,
      toggleAlarm,
      scheduleAlarm,
      cancelAlarm,
      snoozeAlarm,
      dismissRingingAlarm,
      getNextAlarm,
      toggleTimeFormat,
      requestPermissions,
      openExactAlarmSettings,
      openBatteryOptimizationSettings,
      openNotificationSettings,
      refreshAlarms,
      clearError,
    }),
    [
      alarms,
      use24Hour,
      permissions,
      isLoading,
      error,
      addAlarm,
      updateAlarm,
      deleteAlarm,
      toggleAlarm,
      scheduleAlarm,
      cancelAlarm,
      snoozeAlarm,
      dismissRingingAlarm,
      getNextAlarm,
      toggleTimeFormat,
      requestPermissions,
      openExactAlarmSettings,
      openBatteryOptimizationSettings,
      openNotificationSettings,
      refreshAlarms,
      clearError,
    ],
  );

  return (
    <AlarmContext.Provider value={value}>{children}</AlarmContext.Provider>
  );
}

export function useAlarmContext(): AlarmContextValue {
  const ctx = useContext(AlarmContext);
  if (!ctx) {
    throw new Error('useAlarmManager must be used within an AlarmProvider.');
  }
  return ctx;
}
