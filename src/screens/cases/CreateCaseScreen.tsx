import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import {
  ChevronDown,
  ClipboardList,
  Search,
  User,
  X,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  DateTimePickerField,
  EmptyState,
} from '../../components';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { usePatientStore } from '../../store/patientStore';
import { useTemplateStore } from '../../store/templateStore';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateCase'>;

export const CreateCaseScreen: React.FC<Props> = ({ navigation, route }) => {
  const preselectedPatientId = route.params?.preselectedPatientId;
  const preselectedTemplateId = route.params?.preselectedTemplateId;

  const { patients, fetchPatients } = usePatientStore();
  const { templates, fetchTemplates } = useTemplateStore();

  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    preselectedPatientId ?? '',
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    preselectedTemplateId ?? '',
  );

  const [mainDate, setMainDate] = useState<Date>(() => {
    const d = new Date();
    d.setSeconds(0, 0);
    return d;
  });
  const [mainTime, setMainTime] = useState<Date>(() => {
    const d = new Date();
    d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    return d;
  });

  const [patientModalVisible, setPatientModalVisible] = useState(false);
  const [templateModalVisible, setTemplateModalVisible] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const [templateSearch, setTemplateSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      fetchPatients('').catch(() => {});
      fetchTemplates().catch(() => {});
    }, [fetchPatients, fetchTemplates]),
  );

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId],
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) {
      return patients;
    }
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q),
    );
  }, [patientSearch, patients]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) {
      return templates;
    }
    return templates.filter((t) => t.name.toLowerCase().includes(q));
  }, [templateSearch, templates]);

  const handleContinue = () => {
    if (!selectedPatient) {
      Alert.alert('Patient Required', 'Please select a patient first.');
      return;
    }
    if (!selectedTemplate) {
      Alert.alert('Template Required', 'Please select a workflow template.');
      return;
    }
    if ((selectedTemplate.stageCount ?? 0) === 0) {
      Alert.alert(
        'Template Has No Stages',
        'Please add at least one stage to this template before assigning it to a patient.',
      );
      return;
    }

    const combined = new Date(
      mainDate.getFullYear(),
      mainDate.getMonth(),
      mainDate.getDate(),
      mainTime.getHours(),
      mainTime.getMinutes(),
      0,
      0,
    );

    navigation.navigate('CaseConfirmation', {
      patientId: selectedPatient.id,
      templateId: selectedTemplate.id,
      mainDatetime: combined.toISOString(),
    });
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Create New Case"
        subtitle="Assign a workflow template to a patient"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <AppCard style={styles.card}>
          <Text style={styles.fieldLabel}>1. Select Patient *</Text>
          <TouchableOpacity
            onPress={() => setPatientModalVisible(true)}
            style={styles.selector}
            accessibilityRole="button"
          >
            <User size={18} color={colors.primary} />
            <Text
              style={[
                styles.selectorText,
                !selectedPatient && styles.placeholderText,
              ]}
              numberOfLines={1}
            >
              {selectedPatient
                ? `${selectedPatient.name}${
                    selectedPatient.phone ? ` (${selectedPatient.phone})` : ''
                  }`
                : 'Choose a patient...'}
            </Text>
            <ChevronDown size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          <Text style={styles.fieldLabel}>2. Select Template *</Text>
          <TouchableOpacity
            onPress={() => setTemplateModalVisible(true)}
            style={styles.selector}
            accessibilityRole="button"
          >
            <ClipboardList size={18} color={colors.primary} />
            <Text
              style={[
                styles.selectorText,
                !selectedTemplate && styles.placeholderText,
              ]}
              numberOfLines={1}
            >
              {selectedTemplate
                ? `${selectedTemplate.name} (${
                    selectedTemplate.stageCount ?? 0
                  } stages)`
                : 'Choose a workflow template...'}
            </Text>
            <ChevronDown size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          <DateTimePickerField
            label="3. Main Case Date *"
            mode="date"
            value={mainDate}
            onChange={setMainDate}
          />

          <DateTimePickerField
            label="4. Main Case Time *"
            mode="time"
            value={mainTime}
            onChange={setMainTime}
          />
        </AppCard>

        <AppButton
          label="Preview Schedule & Continue"
          onPress={handleContinue}
        />
      </ScrollView>

      <Modal
        visible={patientModalVisible}
        animationType="slide"
        onRequestClose={() => setPatientModalVisible(false)}
      >
        <View style={styles.modalScreen}>
          <AppHeader
            title="Select Patient"
            rightAction={
              <TouchableOpacity onPress={() => setPatientModalVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            }
          />
          <View style={styles.searchWrap}>
            <View style={styles.searchBar}>
              <Search size={18} color={colors.textSecondary} />
              <TextInput
                value={patientSearch}
                onChangeText={setPatientSearch}
                placeholder="Search patients..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
            </View>
          </View>
          <FlatList
            data={filteredPatients}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.modalList}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setSelectedPatientId(item.id);
                  setPatientModalVisible(false);
                }}
                style={[
                  styles.optionCard,
                  item.id === selectedPatientId && styles.optionCardSelected,
                ]}
              >
                <Text style={styles.optionTitle}>{item.name}</Text>
                {item.phone ? (
                  <Text style={styles.optionSub}>{item.phone}</Text>
                ) : null}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <EmptyState
                icon={<User size={26} color={colors.primary} />}
                title="No patients found"
                description="Add a patient first before creating a case."
                actionLabel="Add Patient"
                onAction={() => {
                  setPatientModalVisible(false);
                  navigation.navigate('PatientForm');
                }}
              />
            }
          />
        </View>
      </Modal>

      <Modal
        visible={templateModalVisible}
        animationType="slide"
        onRequestClose={() => setTemplateModalVisible(false)}
      >
        <View style={styles.modalScreen}>
          <AppHeader
            title="Select Workflow Template"
            rightAction={
              <TouchableOpacity onPress={() => setTemplateModalVisible(false)}>
                <X size={22} color={colors.textPrimary} />
              </TouchableOpacity>
            }
          />
          <View style={styles.searchWrap}>
            <View style={styles.searchBar}>
              <Search size={18} color={colors.textSecondary} />
              <TextInput
                value={templateSearch}
                onChangeText={setTemplateSearch}
                placeholder="Search templates..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
            </View>
          </View>
          <FlatList
            data={filteredTemplates}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.modalList}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => {
                  setSelectedTemplateId(item.id);
                  setTemplateModalVisible(false);
                }}
                style={[
                  styles.optionCard,
                  item.id === selectedTemplateId && styles.optionCardSelected,
                ]}
              >
                <Text style={styles.optionTitle}>{item.name}</Text>
                <Text style={styles.optionSub}>
                  {item.stageCount ?? 0}{' '}
                  {(item.stageCount ?? 0) === 1 ? 'stage' : 'stages'}
                </Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <EmptyState
                icon={<ClipboardList size={26} color={colors.primary} />}
                title="No templates found"
                description="Create a workflow template first."
                actionLabel="Create Template"
                onAction={() => {
                  setTemplateModalVisible(false);
                  navigation.navigate('TemplateForm');
                }}
              />
            }
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.xl },
  fieldLabel: {
    ...typography.captionBold,
    color: colors.textPrimary,
    marginBottom: spacing.xs + 2,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    minHeight: 50,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  selectorText: {
    ...typography.bodyMedium,
    flex: 1,
  },
  placeholderText: {
    color: colors.textMuted,
    fontWeight: '400',
  },
  modalScreen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  searchBar: {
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
  },
  modalList: {
    padding: spacing.lg,
  },
  optionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  optionTitle: {
    ...typography.subheading,
  },
  optionSub: {
    ...typography.caption,
    marginTop: 2,
  },
});
