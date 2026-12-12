import React, { useEffect } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AlarmService } from '../services/AlarmService';
import {
  InitialNavTarget,
  NativeAlarmEvent,
} from '../services/nativeAlarmBridge';
import { SchedulingService } from '../services/SchedulingService';
import { useCaseStore } from '../store/caseStore';
import { useReminderStore } from '../store/reminderStore';
import { navigationTheme } from '../theme';
import { RootStackParamList } from './navigationTypes';
import { MainTabNavigator } from './MainTabNavigator';
import { SplashScreen } from '../screens/onboarding/SplashScreen';
import { PermissionSetupScreen } from '../screens/onboarding/PermissionSetupScreen';
import { UpcomingRemindersScreen } from '../screens/dashboard/UpcomingRemindersScreen';
import { PatientFormScreen } from '../screens/patients/PatientFormScreen';
import { PatientDetailsScreen } from '../screens/patients/PatientDetailsScreen';
import { TemplateFormScreen } from '../screens/templates/TemplateFormScreen';
import { StageFormScreen } from '../screens/templates/StageFormScreen';
import { ReminderConfigScreen } from '../screens/templates/ReminderConfigScreen';
import { CreateCaseScreen } from '../screens/cases/CreateCaseScreen';
import { CaseConfirmationScreen } from '../screens/cases/CaseConfirmationScreen';
import { CaseDetailsScreen } from '../screens/cases/CaseDetailsScreen';
import { EditStageTimeScreen } from '../screens/cases/EditStageTimeScreen';
import { AlarmScreen } from '../screens/reminders/AlarmScreen';
import { ReminderHistoryScreen } from '../screens/reminders/ReminderHistoryScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  useEffect(() => {
    const syncAll = () => {
      SchedulingService.reconcileSevenDaySchedule()
        .then(() => {
          useCaseStore.getState().fetchDashboardData().catch(() => {});
          useReminderStore.getState().fetchUpcomingReminders().catch(() => {});
        })
        .catch(() => {});
    };

    const alarmEventSub = DeviceEventEmitter.addListener(
      'PatientAlarmEvent',
      (event: NativeAlarmEvent) => {
        if (event.eventType === 'ALARM_RINGING' && navigationRef.isReady()) {
          navigationRef.navigate('AlarmScreen', {
            reminderId: event.reminderId,
          });
        }
        syncAll();
      },
    );

    const navEventSub = DeviceEventEmitter.addListener(
      'PatientAlarmNavigation',
      (target: InitialNavTarget) => {
        if (!navigationRef.isReady()) {
          return;
        }
        if (target.screen === 'AlarmScreen' && target.reminderId) {
          navigationRef.navigate('AlarmScreen', {
            reminderId: target.reminderId,
          });
        } else if (target.screen === 'CaseDetails' && target.caseId) {
          navigationRef.navigate('CaseDetails', {
            caseId: target.caseId,
          });
        }
      },
    );

    const appStateSub = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        syncAll();
        const activeAlarm = await AlarmService.getActiveRingingAlarm();
        if (activeAlarm && navigationRef.isReady()) {
          const currentRoute = navigationRef.getCurrentRoute();
          if (currentRoute?.name !== 'AlarmScreen') {
            navigationRef.navigate('AlarmScreen', {
              reminderId: activeAlarm.reminderId,
              androidAlarmId: activeAlarm.androidAlarmId,
            });
          }
        }
      }
    });

    return () => {
      alarmEventSub.remove();
      navEventSub.remove();
      appStateSub.remove();
    };
  }, []);

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="PermissionSetup" component={PermissionSetupScreen} />
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />
        <Stack.Screen
          name="UpcomingReminders"
          component={UpcomingRemindersScreen}
        />
        <Stack.Screen name="PatientForm" component={PatientFormScreen} />
        <Stack.Screen name="PatientDetails" component={PatientDetailsScreen} />
        <Stack.Screen name="TemplateForm" component={TemplateFormScreen} />
        <Stack.Screen name="StageForm" component={StageFormScreen} />
        <Stack.Screen name="ReminderConfig" component={ReminderConfigScreen} />
        <Stack.Screen name="CreateCase" component={CreateCaseScreen} />
        <Stack.Screen
          name="CaseConfirmation"
          component={CaseConfirmationScreen}
        />
        <Stack.Screen name="CaseDetails" component={CaseDetailsScreen} />
        <Stack.Screen name="EditStageTime" component={EditStageTimeScreen} />
        <Stack.Screen
          name="AlarmScreen"
          component={AlarmScreen}
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="ReminderHistory" component={ReminderHistoryScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
