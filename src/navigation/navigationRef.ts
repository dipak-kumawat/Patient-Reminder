import { createNavigationContainerRef } from '@react-navigation/native';

export type RootStackParamList = {
  AlarmList: undefined;
  CreateEditAlarm: { alarmId?: string } | undefined;
  AlarmRinging: { alarmId: string; isSnooze?: boolean };
};

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

let pendingRingingParams: RootStackParamList['AlarmRinging'] | null = null;

export function navigateToAlarmRinging(
  params: RootStackParamList['AlarmRinging'],
): void {
  if (navigationRef.isReady()) {
    pendingRingingParams = null;
    const currentRoute = navigationRef.getCurrentRoute();
    if (
      currentRoute?.name === 'AlarmRinging' &&
      (currentRoute.params as RootStackParamList['AlarmRinging'] | undefined)
        ?.alarmId === params.alarmId
    ) {
      return;
    }
    navigationRef.navigate('AlarmRinging', params);
  } else {
    pendingRingingParams = params;
  }
}

export function flushPendingNavigation(): void {
  if (pendingRingingParams && navigationRef.isReady()) {
    const params = pendingRingingParams;
    pendingRingingParams = null;
    navigationRef.navigate('AlarmRinging', params);
  }
}
