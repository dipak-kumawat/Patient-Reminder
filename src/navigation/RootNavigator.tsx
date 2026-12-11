import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AlarmListScreen from '../screens/AlarmListScreen';
import AlarmRingingScreen from '../screens/AlarmRingingScreen';
import CreateEditAlarmScreen from '../screens/CreateEditAlarmScreen';
import {
  flushPendingNavigation,
  navigationRef,
  RootStackParamList,
} from './navigationRef';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <NavigationContainer ref={navigationRef} onReady={flushPendingNavigation}>
      <Stack.Navigator initialRouteName="AlarmList">
        <Stack.Screen
          name="AlarmList"
          component={AlarmListScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="CreateEditAlarm"
          component={CreateEditAlarmScreen}
          options={({ route }) => ({
            title: route.params?.alarmId ? 'Edit Alarm' : 'New Alarm',
            headerShadowVisible: false,
            headerStyle: { backgroundColor: '#F8FAFC' },
          })}
        />
        <Stack.Screen
          name="AlarmRinging"
          component={AlarmRingingScreen}
          options={{
            headerShown: false,
            gestureEnabled: false,
            presentation: 'fullScreenModal',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
