import React, { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { History } from 'lucide-react-native';
import {
  AppHeader,
  EmptyState,
  LoadingState,
  ReminderCard,
} from '../../components';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useReminderStore } from '../../store/reminderStore';
import { colors, spacing } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ReminderHistory'>;

export const ReminderHistoryScreen: React.FC<Props> = ({ navigation }) => {
  const { historyReminders, loading, fetchReminderHistory } =
    useReminderStore();

  useFocusEffect(
    useCallback(() => {
      fetchReminderHistory().catch(() => {});
    }, [fetchReminderHistory]),
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Reminder History"
        subtitle="Acknowledged, missed & cancelled alerts"
        onBack={() => navigation.goBack()}
      />
      {loading && historyReminders.length === 0 ? (
        <LoadingState message="Loading reminder history..." />
      ) : (
        <FlatList
          data={historyReminders}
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
              icon={<History size={28} color={colors.primary} />}
              title="No reminder history yet"
              description="Past alarms and notifications will be logged here."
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
