import { NativeModules, Platform } from 'react-native';

export interface NativePermissionStatus {
  notifications: boolean;
  exactAlarm: boolean;
  fullScreenIntent: boolean;
  batteryOptimizationIgnored: boolean;
  manufacturer: string;
  androidVersion: number;
}

export interface NativeSchedulePayload {
  reminderId: string;
  androidAlarmId: number;
  triggerAtMillis: number;
  reminderType: 'ALARM' | 'NOTIFICATION';
  patientName: string;
  stageName: string;
  dueDatetime: string;
  caseId: string;
  caseCreatedAtMillis: number;
  ringCount: number;
}

export interface NativeAlarmEvent {
  eventType:
    | 'ALARM_RINGING'
    | 'ALARM_ACCEPTED'
    | 'ALARM_DECLINED'
    | 'ALARM_MISSED'
    | 'NOTIFICATION_DELIVERED'
    | 'OPEN_CASE'
    | 'RESCHEDULE_NEEDED';
  reminderId: string;
  caseId?: string;
  ringCount?: number;
  nextRetryAtMillis?: number;
  timestampMillis: number;
}

export interface ActiveAlarmPayload {
  reminderId: string;
  caseId: string;
  patientName: string;
  stageName: string;
  dueDatetime: string;
  ringCount: number;
  androidAlarmId: number;
}

export interface InitialNavTarget {
  screen: 'AlarmScreen' | 'CaseDetails';
  reminderId?: string;
  caseId?: string;
}

export interface PatientAlarmNativeModule {
  scheduleReminder(payload: NativeSchedulePayload): Promise<boolean>;
  cancelAlarm(androidAlarmId: number): Promise<boolean>;
  cancelAlarms(androidAlarmIds: number[]): Promise<boolean>;
  acknowledgeCurrentAlarm(reminderId: string): Promise<boolean>;
  declineCurrentAlarm(reminderId: string): Promise<{
    nextRetryAtMillis: number;
    newRingCount: number;
    markedMissed: boolean;
  }>;
  getPendingAlarmEvents(): Promise<NativeAlarmEvent[]>;
  getActiveRingingAlarm(): Promise<ActiveAlarmPayload | null>;
  getInitialNavigationTarget(): Promise<InitialNavTarget | null>;
  getPermissionStatus(): Promise<NativePermissionStatus>;
  requestNotificationPermission(): Promise<boolean>;
  openExactAlarmSettings(): Promise<void>;
  openFullScreenIntentSettings(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
  openNotificationSettings(): Promise<void>;
  openAppDetailsSettings(): Promise<void>;
}

export function getNativeAlarmModule(): PatientAlarmNativeModule | null {
  if (Platform.OS !== 'android') {
    return null;
  }
  const mod = NativeModules.PatientAlarmModule as
    | PatientAlarmNativeModule
    | undefined;
  return mod ?? null;
}
