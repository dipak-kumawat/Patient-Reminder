/* eslint-env jest */
import 'react-native-gesture-handler/jestSetup';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async key => store.get(key) ?? null),
      setItem: jest.fn(async (key, value) => {
        store.set(key, value);
      }),
      removeItem: jest.fn(async key => {
        store.delete(key);
      }),
      clear: jest.fn(async () => {
        store.clear();
      }),
      getAllKeys: jest.fn(async () => Array.from(store.keys())),
    },
  };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }) => children,
    SafeAreaView: ({ children }) => children,
    SafeAreaInsetsContext: React.createContext(inset),
    SafeAreaFrameContext: React.createContext(frame),
    initialWindowMetrics: { insets: inset, frame },
    useSafeAreaInsets: () => inset,
    useSafeAreaFrame: () => frame,
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') {
          return true;
        }
        return (props) => React.createElement('LucideIcon', props);
      },
    },
  );
});

jest.mock('@notifee/react-native', () => {
  return {
    __esModule: true,
    default: {
      createChannel: jest.fn().mockResolvedValue('ai_video_alarms_v2'),
      setNotificationCategories: jest.fn().mockResolvedValue(undefined),
      getNotificationSettings: jest.fn().mockResolvedValue({
        authorizationStatus: 1,
        android: { alarm: 1 },
      }),
      requestPermission: jest.fn().mockResolvedValue({
        authorizationStatus: 1,
        android: { alarm: 1 },
      }),
      isBatteryOptimizationEnabled: jest.fn().mockResolvedValue(false),
      openAlarmPermissionSettings: jest.fn().mockResolvedValue(undefined),
      openBatteryOptimizationSettings: jest.fn().mockResolvedValue(undefined),
      openNotificationSettings: jest.fn().mockResolvedValue(undefined),
      getTriggerNotificationIds: jest.fn().mockResolvedValue([]),
      createTriggerNotification: jest.fn().mockResolvedValue('notif_1'),
      cancelNotification: jest.fn().mockResolvedValue(undefined),
      cancelDisplayedNotifications: jest.fn().mockResolvedValue(undefined),
      getInitialNotification: jest.fn().mockResolvedValue(null),
      onForegroundEvent: jest.fn(() => () => {}),
      onBackgroundEvent: jest.fn(),
    },
    AlarmType: { SET_ALARM_CLOCK: 4 },
    AndroidCategory: { ALARM: 'alarm' },
    AndroidImportance: { HIGH: 4 },
    AndroidNotificationSetting: { ENABLED: 1 },
    AndroidVisibility: { PUBLIC: 1 },
    AuthorizationStatus: { AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0 },
    EventType: { DELIVERED: 3, PRESS: 1, ACTION_PRESS: 2, DISMISSED: 0 },
    RepeatFrequency: { WEEKLY: 2 },
    TriggerType: { TIMESTAMP: 0 },
  };
});

jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  return (props) => React.createElement('DateTimePicker', props);
});
