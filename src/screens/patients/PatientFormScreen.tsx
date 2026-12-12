import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Phone, User } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  LoadingState,
} from '../../components';
import { patientRepository } from '../../database/repositories/patientRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { usePatientStore } from '../../store/patientStore';
import { colors, spacing } from '../../theme';
import { PatientFormValues, patientSchema } from '../../utils/validators';

type Props = NativeStackScreenProps<RootStackParamList, 'PatientForm'>;

export const PatientFormScreen: React.FC<Props> = ({ navigation, route }) => {
  const patientId = route.params?.patientId;
  const isEditing = Boolean(patientId);
  const { addPatient, updatePatient } = usePatientStore();
  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      name: '',
      phone: '',
      note: '',
    },
  });

  useEffect(() => {
    let active = true;
    if (!patientId) {
      return undefined;
    }

    (async () => {
      try {
        const patient = await patientRepository.getById(patientId);
        if (!active) {
          return;
        }
        if (!patient) {
          Alert.alert('Not Found', 'Patient record no longer exists.');
          navigation.goBack();
          return;
        }
        reset({
          name: patient.name,
          phone: patient.phone,
          note: patient.note,
        });
      } catch {
        if (active) {
          Alert.alert('Error', 'Could not load patient record.');
        }
      } finally {
        if (active) {
          setLoadingInitial(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [navigation, patientId, reset]);

  const onSubmit = async (values: PatientFormValues) => {
    setSubmitting(true);
    try {
      if (patientId) {
        await updatePatient(patientId, values);
      } else {
        await addPatient(values);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save patient record.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInitial) {
    return (
      <View style={styles.screen}>
        <AppHeader
          title={isEditing ? 'Edit Patient' : 'Add Patient'}
          onBack={() => navigation.goBack()}
        />
        <LoadingState message="Loading patient..." />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title={isEditing ? 'Edit Patient' : 'Add Patient'}
        subtitle="Saved locally in SQLite"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Patient Name"
                  required
                  placeholder="e.g., Rahul Sharma"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                  leftIcon={<User size={18} color={colors.textSecondary} />}
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Phone Number"
                  placeholder="e.g., +91 98765 43210"
                  keyboardType="phone-pad"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.phone?.message}
                  leftIcon={<Phone size={18} color={colors.textSecondary} />}
                />
              )}
            />

            <Controller
              control={control}
              name="note"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Short Note"
                  placeholder="Optional clinical or follow-up note"
                  multiline
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.note?.message}
                  containerStyle={styles.lastInput}
                />
              )}
            />
          </AppCard>

          <View style={styles.actions}>
            <AppButton
              label={isEditing ? 'Update Patient' : 'Save Patient'}
              loading={submitting}
              onPress={handleSubmit(onSubmit)}
            />
            <AppButton
              label="Cancel"
              variant="outline"
              disabled={submitting}
              onPress={() => navigation.goBack()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  lastInput: { marginBottom: 0 },
  actions: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
});
