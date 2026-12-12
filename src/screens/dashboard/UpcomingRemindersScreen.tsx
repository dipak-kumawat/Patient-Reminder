import React, { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Bell } from 'lucide-react-native';
import {
  AppHeader,
  EmptyState,
  LoadingState,
  ReminderCard,
} from '../../components';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useReminderStore } from '../../store/reminderStore';
import { colors, spacing } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'UpcomingReminders'>;

export const UpcomingRemindersScreen: React.FC<Props> = ({ navigation }) => {
  const { upcomingReminders, loading, fetchUpcomingReminders } =
    useReminderStore();

  useFocusEffect(
    useCallback(() => {
      fetchUpcomingReminders().catch(() => {});
    }, [fetchUpcomingReminders]),
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Upcoming Reminders"
        subtitle="Scheduled alarms & notifications"
        onBack={() => navigation.goBack()}
      />
      {loading && upcomingReminders.length === 0 ? (
        <LoadingState message="Loading upcoming reminders..." />
      ) : (
        <FlatList
          data={upcomingReminders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <ReminderCard
              reminder={item}
              onPress={() =>
                navigation.navigate('CaseDetails', { caseId: item.caseId })
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Bell size={28} color={colors.primary} />}
              title="No scheduled reminders"
              description="Upcoming alarms and notifications for active patient cases will appear here."
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
});
