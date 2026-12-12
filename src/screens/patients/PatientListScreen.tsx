import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Plus, Search, Users, X } from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  EmptyState,
  LoadingState,
  PatientCard,
} from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/navigationTypes';
import { usePatientStore } from '../../store/patientStore';
import { colors, radii, spacing, typography } from '../../theme';
import { Patient } from '../../types/patient';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Patients'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const PatientListScreen: React.FC<Props> = ({ navigation }) => {
  const {
    patients,
    loading,
    searchQuery,
    setSearchQuery,
    fetchPatients,
  } = usePatientStore();
  const [localQuery, setLocalQuery] = useState(searchQuery);

  useFocusEffect(
    useCallback(() => {
      fetchPatients(localQuery).catch(() => {
        Alert.alert('Database Error', 'Could not load patients.');
      });
    }, [fetchPatients, localQuery]),
  );

  const handleSearchChange = (text: string) => {
    setLocalQuery(text);
    setSearchQuery(text);
    fetchPatients(text).catch(() => {});
  };

  const renderItem = ({ item }: { item: Patient }) => (
    <PatientCard
      patient={item}
      onPress={() => navigation.navigate('PatientDetails', { patientId: item.id })}
    />
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Patients"
        subtitle={`${patients.length} ${patients.length === 1 ? 'patient' : 'patients'} stored locally`}
        rightAction={
          <AppButton
            label="Add"
            fullWidth={false}
            icon={<Plus size={16} color={colors.white} />}
            onPress={() => navigation.navigate('PatientForm')}
          />
        }
      />

      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Search size={18} color={colors.textSecondary} />
          <TextInput
            value={localQuery}
            onChangeText={handleSearchChange}
            placeholder="Search by name, phone, or note..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {localQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => handleSearchChange('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {loading && patients.length === 0 ? (
        <LoadingState message="Loading patients..." />
      ) : (
        <FlatList
          data={patients}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Users size={28} color={colors.primary} />}
              title={localQuery.trim() ? 'No matching patients' : 'No patients yet'}
              description={
                localQuery.trim()
                  ? 'Try searching with a different name or phone number.'
                  : 'Add your first patient to assign workflow templates and track reminders.'
              }
              actionLabel={localQuery.trim() ? undefined : 'Add Patient'}
              onAction={
                localQuery.trim()
                  ? undefined
                  : () => navigation.navigate('PatientForm')
              }
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
});
