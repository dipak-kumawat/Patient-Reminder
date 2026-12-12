import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ClipboardList, Plus, Trash2 } from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  ConfirmationDialog,
  EmptyState,
  LoadingState,
  TemplateCard,
} from '../../components';
import { MainTabParamList, RootStackParamList } from '../../navigation/navigationTypes';
import { useTemplateStore } from '../../store/templateStore';
import { colors, spacing } from '../../theme';
import { Template } from '../../types/template';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Templates'>,
  NativeStackScreenProps<RootStackParamList>
>;

export const TemplateListScreen: React.FC<Props> = ({ navigation }) => {
  const { templates, loading, fetchTemplates, deleteTemplate } =
    useTemplateStore();
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchTemplates().catch(() => {
        Alert.alert('Database Error', 'Could not load templates.');
      });
    }, [fetchTemplates]),
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      await deleteTemplate(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      Alert.alert(
        'Delete Failed',
        err instanceof Error ? err.message : 'Unable to delete template.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderItem = ({ item }: { item: Template }) => (
    <TemplateCard
      template={item}
      onPress={() =>
        navigation.navigate('TemplateForm', { templateId: item.id })
      }
      rightElement={
        <TouchableOpacity
          onPress={() => setDeleteTarget(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.deleteBtn}
          accessibilityLabel={`Delete ${item.name}`}
        >
          <Trash2 size={18} color={colors.danger} />
        </TouchableOpacity>
      }
    />
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Workflow Templates"
        subtitle={`${templates.length} reusable ${
          templates.length === 1 ? 'template' : 'templates'
        }`}
        rightAction={
          <AppButton
            label="New"
            fullWidth={false}
            icon={<Plus size={16} color={colors.white} />}
            onPress={() => navigation.navigate('TemplateForm')}
          />
        }
      />

      {loading && templates.length === 0 ? (
        <LoadingState message="Loading templates..." />
      ) : (
        <FlatList
          data={templates}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<ClipboardList size={28} color={colors.primary} />}
              title="No templates yet"
              description="Create reusable workflow templates such as Blood Test with stages, checklists, and reminders."
              actionLabel="Create Template"
              onAction={() => navigation.navigate('TemplateForm')}
            />
          }
        />
      )}

      <ConfirmationDialog
        visible={Boolean(deleteTarget)}
        title="Delete Template?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Any existing patient cases created from this template will remain unchanged.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
