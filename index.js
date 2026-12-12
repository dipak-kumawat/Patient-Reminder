/**
 * @format
 */

import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { getDatabase } from './src/database/db';
import { SchedulingService } from './src/services/SchedulingService';

AppRegistry.registerHeadlessTask('PatientReminderRollingSync', () => async () => {
  try {
    await getDatabase();
    await SchedulingService.reconcileSevenDaySchedule();
  } catch {
    // Headless sync will retry on next daily window or app launch
  }
});

AppRegistry.registerComponent(appName, () => App);
