import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ClipboardList, Home, Settings, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabParamList } from './navigationTypes';
import { colors } from '../theme';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { PatientListScreen } from '../screens/patients/PatientListScreen';
import { TemplateListScreen } from '../screens/templates/TemplateListScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

interface TabIconProps {
  color: string;
  size: number;
}

const renderHomeIcon = ({ color, size }: TabIconProps) => (
  <Home size={size} color={color} />
);

const renderPatientsIcon = ({ color, size }: TabIconProps) => (
  <Users size={size} color={color} />
);

const renderTemplatesIcon = ({ color, size }: TabIconProps) => (
  <ClipboardList size={size} color={color} />
);

const renderSettingsIcon = ({ color, size }: TabIconProps) => (
  <Settings size={size} color={color} />
);

export const MainTabNavigator: React.FC = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 62 + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: renderHomeIcon,
        }}
      />
      <Tab.Screen
        name="Patients"
        component={PatientListScreen}
        options={{
          tabBarLabel: 'Patients',
          tabBarIcon: renderPatientsIcon,
        }}
      />
      <Tab.Screen
        name="Templates"
        component={TemplateListScreen}
        options={{
          tabBarLabel: 'Templates',
          tabBarIcon: renderTemplatesIcon,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: 'Settings',
          tabBarIcon: renderSettingsIcon,
        }}
      />
    </Tab.Navigator>
  );
};
