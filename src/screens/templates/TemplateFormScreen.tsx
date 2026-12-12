import React, { useCallback, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  ClipboardList,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
  StageCard,
} from '../../components';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useTemplateStore } from '../../store/templateStore';
import { colors, spacing, typography } from '../../theme';
import { Stage } from '../../types/stage';
import { TemplateFormValues, templateSchema } from '../../utils/validators';

type Props = NativeStackScreenProps<RootStackParamList, 'TemplateForm'>;

export const TemplateFormScreen: React.FC<Props> = ({ navigation, route }) => {
  const [templateId, setTemplateId] = useState<string | undefined>(
    route.params?.templateId,
  );
  const isEditing = Boolean(templateId);

  const {
    activeTemplate,
    fetchTemplateById,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    deleteStage,
    reorderStages,
  } = useTemplateStore();

  const [loading, setLoading] = useState(Boolean(templateId));
  const [saving, setSaving] = useState(false);
  const [deleteTplVisible, setDeleteTplVisible] = useState(false);
  const [stageToDelete, setStageToDelete] = useState<Stage | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const loadTemplate = useCallback(
    async (id: string) => {
      setLoading(true);
      try {
        const tpl = await fetchTemplateById(id);
        if (!tpl) {
          Alert.alert('Not Found', 'Template no longer exists.');
          navigation.goBack();
          return;
        }
        reset({
          name: tpl.name,
          description: tpl.description,
        });
      } catch {
        Alert.alert('Error', 'Unable to load template.');
      } finally {
        setLoading(false);
      }
    },
    [fetchTemplateById, navigation, reset],
  );

  useFocusEffect(
    useCallback(() => {
      if (templateId) {
        loadTemplate(templateId);
      }
    }, [loadTemplate, templateId]),
  );

  const onSubmit = async (values: TemplateFormValues) => {
    setSaving(true);
    try {
      if (templateId) {
        await updateTemplate(templateId, values);
        Alert.alert('Saved', 'Template details updated.');
      } else {
        const created = await addTemplate(values);
        setTemplateId(created.id);
        await fetchTemplateById(created.id);
      }
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save template.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!templateId) {
      return;
    }
    try {
      await deleteTemplate(templateId);
      setDeleteTplVisible(false);
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete template.',
      );
    }
  };

  const handleMoveStage = async (index: number, direction: -1 | 1) => {
    if (!templateId || !activeTemplate) {
      return;
    }
    const stages = [...activeTemplate.stages];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= stages.length) {
      return;
    }
    const [moved] = stages.splice(index, 1);
    stages.splice(targetIndex, 0, moved);
    await reorderStages(
      templateId,
      stages.map((s) => s.id),
    );
  };

  const handleConfirmDeleteStage = async () => {
    if (!templateId || !stageToDelete) {
      return;
    }
    try {
      await deleteStage(templateId, stageToDelete.id);
      setStageToDelete(null);
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete stage.',
      );
    }
  };

  if (loading && isEditing && !activeTemplate) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Edit Template" onBack={() => navigation.goBack()} />
        <LoadingState message="Loading template..." />
      </View>
    );
  }

  const stages = templateId && activeTemplate?.id === templateId
    ? activeTemplate.stages
    : [];

  return (
    <View style={styles.screen}>
      <AppHeader
        title={isEditing ? 'Edit Template' : 'Create Template'}
        subtitle={
          isEditing
            ? 'Changes only affect future cases'
            : 'Save name first to add workflow stages'
        }
        onBack={() => navigation.goBack()}
        rightAction={
          isEditing ? (
            <TouchableOpacity
              onPress={() => setDeleteTplVisible(true)}
              style={styles.deleteHeaderBtn}
              accessibilityLabel="Delete template"
            >
              <Trash2 size={19} color={colors.danger} />
            </TouchableOpacity>
          ) : null
        }
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <AppCard style={styles.formCard}>
            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Template Name"
                  required
                  placeholder="e.g., Blood Test"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.name?.message}
                  leftIcon={
                    <ClipboardList size={18} color={colors.textSecondary} />
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Description (Optional)"
                  placeholder="e.g., Standard CBC & report dispatch workflow"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.description?.message}
                  containerStyle={styles.lastInput}
                />
              )}
            />

            <View style={styles.saveRow}>
              <AppButton
                label={isEditing ? 'Save Template Info' : 'Save & Continue'}
                loading={saving}
                onPress={handleSubmit(onSubmit)}
                style={styles.saveBtn}
              />
              <AppButton
                label="Cancel"
                variant="outline"
                fullWidth={false}
                onPress={() => navigation.goBack()}
              />
            </View>
          </AppCard>

          {templateId ? (
            <View style={styles.stagesSection}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Workflow Stages</Text>
                  <Text style={styles.sectionSubtitle}>
                    Ordered steps, due time rules, checkboxes & reminders
                  </Text>
                </View>
                <AppButton
                  label="Add Stage"
                  fullWidth={false}
                  icon={<Plus size={16} color={colors.white} />}
                  onPress={() =>
                    navigation.navigate('StageForm', { templateId })
                  }
                />
              </View>

              {stages.length === 0 ? (
                <EmptyState
                  icon={<Layers size={26} color={colors.primary} />}
                  title="No stages added yet"
                  description="Add stages like Blood Collection, PDF to Client, and Hard Copy."
                  actionLabel="Add First Stage"
                  onAction={() =>
                    navigation.navigate('StageForm', { templateId })
                  }
                />
              ) : (
                stages.map((stage, index) => (
                  <StageCard
                    key={stage.id}
                    stage={stage}
                    index={index}
                    onPress={() =>
                      navigation.navigate('StageForm', {
                        templateId,
                        stageId: stage.id,
                      })
                    }
                    actions={
                      <View style={styles.stageActions}>
                        <TouchableOpacity
                          onPress={() =>
                            navigation.navigate('ReminderConfig', {
                              templateId,
                              stageId: stage.id,
                            })
                          }
                          style={styles.stageActionBtn}
                          accessibilityLabel="Configure reminders"
                        >
                          <Bell size={16} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleMoveStage(index, -1)}
                          disabled={index === 0}
                          style={[
                            styles.stageActionBtn,
                            index === 0 && styles.disabledBtn,
                          ]}
                          accessibilityLabel="Move stage up"
                        >
                          <ArrowUp size={16} color={colors.textPrimary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleMoveStage(index, 1)}
                          disabled={index === stages.length - 1}
                          style={[
                            styles.stageActionBtn,
                            index === stages.length - 1 && styles.disabledBtn,
                          ]}
                          accessibilityLabel="Move stage down"
                        >
                          <ArrowDown size={16} color={colors.textPrimary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setStageToDelete(stage)}
                          style={[
                            styles.stageActionBtn,
                            styles.dangerActionBtn,
                          ]}
                          accessibilityLabel="Delete stage"
                        >
                          <Trash2 size={16} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    }
                  />
                ))
              )}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmationDialog
        visible={deleteTplVisible}
        title="Delete Template?"
        message="Existing patient cases created from this template will remain unchanged. Future cases will no longer see this template."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteTemplate}
        onCancel={() => setDeleteTplVisible(false)}
      />

      <ConfirmationDialog
        visible={Boolean(stageToDelete)}
        title="Delete Stage?"
        message={
          stageToDelete
            ? `Remove "${stageToDelete.name}" from this template?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDeleteStage}
        onCancel={() => setStageToDelete(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  deleteHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    marginBottom: spacing.xl,
  },
  lastInput: {
    marginBottom: spacing.lg,
  },
  saveRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  saveBtn: {
    flex: 1,
  },
  stagesSection: {
    marginTop: spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading,
  },
  sectionSubtitle: {
    ...typography.caption,
    marginTop: 2,
  },
  stageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stageActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerActionBtn: {
    backgroundColor: colors.dangerLight,
  },
  disabledBtn: {
    opacity: 0.35,
  },
});
