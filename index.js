/**
 * @format
 */

import 'react-native-gesture-handler';
import notifee from '@notifee/react-native';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import {
  handleAlarmRescheduleHeadlessTask,
  handleNotifeeBackgroundEvent,
} from './src/services/alarmHeadlessHandler';

notifee.onBackgroundEvent(handleNotifeeBackgroundEvent);

AppRegistry.registerHeadlessTask(
  'AlarmRescheduleTask',
  () => handleAlarmRescheduleHeadlessTask,
);

AppRegistry.registerComponent(appName, () => App);
