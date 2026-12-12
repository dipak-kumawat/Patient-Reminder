import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AlarmClock, Bell, Plus, Trash2 } from 'lucide-react-native';
import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  LoadingState,
} from '../../components';
import { stageRepository } from '../../database/repositories/stageRepository';
import { RootStackParamList } from '../../navigation/navigationTypes';
import { useTemplateStore } from '../../store/templateStore';
import { colors, radii, spacing, typography } from '../../theme';
import { ReminderType } from '../../types/stage';
import { REMINDER_OFFSET_PRESETS } from '../../utils/constants';
import { formatOffsetLabel } from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'ReminderConfig'>;

interface DraftReminder {
  offsetMinutes: number;
  reminderType: ReminderType;
}

export const ReminderConfigScreen: React.FC<Props> = ({
  navigation,
  route,
}) => {
  const { templateId, stageId } = route.params;
  const { replaceStageReminders } = useTemplateStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stageName, setStageName] = useState('');
  const [reminders, setReminders] = useState<DraftReminder[]>([]);
  const [customMinutes, setCustomMinutes] = useState('');
  const [customType, setCustomType] = useState<ReminderType>('ALARM');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stage = await stageRepository.getStageById(stageId);
        if (!active) {
          return;
        }
        if (!stage) {
          Alert.alert('Not Found', 'Stage no longer exists.');
          navigation.goBack();
          return;
        }
        setStageName(stage.name);
        setReminders(
          stage.reminders.map((r) => ({
            offsetMinutes: r.offsetMinutes,
            reminderType: r.reminderType,
          })),
        );
      } catch {
        if (active) {
          Alert.alert('Error', 'Could not load stage reminders.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [navigation, stageId]);

  const addOrToggle = (offsetMinutes: number, reminderType: ReminderType) => {
    const exists = reminders.some(
      (r) =>
        r.offsetMinutes === offsetMinutes && r.reminderType === reminderType,
    );
    if (exists) {
      setReminders((prev) =>
        prev.filter(
          (r) =>
            !(
              r.offsetMinutes === offsetMinutes &&
              r.reminderType === reminderType
            ),
        ),
      );
      return;
    }
    setReminders((prev) => [...prev, { offsetMinutes, reminderType }]);
  };

  const handleAddCustom = () => {
    const mins = parseInt(customMinutes, 10);
    if (Number.isNaN(mins) || mins < 0 || mins > 10080) {
      Alert.alert(
        'Invalid Offset',
        'Enter minutes before due time between 0 and 10080 (7 days).',
      );
      return;
    }
    const exists = reminders.some(
      (r) => r.offsetMinutes === mins && r.reminderType === customType,
    );
    if (!exists) {
      setReminders((prev) => [
        ...prev,
        { offsetMinutes: mins, reminderType: customType },
      ]);
    }
    setCustomMinutes('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await replaceStageReminders(templateId, stageId, reminders);
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save reminders.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <AppHeader
          title="Configure Reminders"
          onBack={() => navigation.goBack()}
        />
        <LoadingState message="Loading reminders..." />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Configure Reminders"
        subtitle={stageName}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Standard Presets</Text>
        <AppCard style={styles.card}>
          {REMINDER_OFFSET_PRESETS.map((preset) => {
            const alarmActive = reminders.some(
              (r) =>
                r.offsetMinutes === preset.minutes &&
                r.reminderType === 'ALARM',
            );
            const notifActive = reminders.some(
              (r) =>
                r.offsetMinutes === preset.minutes &&
                r.reminderType === 'NOTIFICATION',
            );

            return (
              <View key={preset.minutes} style={styles.presetRow}>
                <Text style={styles.presetLabel}>{preset.label}</Text>
                <View style={styles.toggleGroup}>
                  <TouchableOpacity
                    onPress={() => addOrToggle(preset.minutes, 'ALARM')}
                    style={[
                      styles.chip,
                      alarmActive && styles.alarmActive,
                    ]}
                  >
                    <AlarmClock
                      size={14}
                      color={alarmActive ? colors.white : colors.warning}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        alarmActive && styles.chipTextActive,
                      ]}
                    >
                      Alarm
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => addOrToggle(preset.minutes, 'NOTIFICATION')}
                    style={[
                      styles.chip,
                      notifActive && styles.notifActive,
                    ]}
                  >
                    <Bell
                      size={14}
                      color={notifActive ? colors.white : colors.primary}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        notifActive && styles.chipTextActive,
                      ]}
                    >
                      Notif
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </AppCard>

        <Text style={styles.sectionTitle}>Add Custom Offset</Text>
        <AppCard style={styles.card}>
          <AppInput
            label="Minutes Before Due Time"
            keyboardType="numeric"
            placeholder="e.g., 180 for 3 hours before"
            value={customMinutes}
            onChangeText={setCustomMinutes}
          />
          <View style={styles.customTypeRow}>
            <TouchableOpacity
              onPress={() => setCustomType('ALARM')}
              style={[
                styles.typeSelector,
                customType === 'ALARM' && styles.alarmActive,
              ]}
            >
              <AlarmClock
                size={16}
                color={customType === 'ALARM' ? colors.white : colors.warning}
              />
              <Text
                style={[
                  styles.typeSelectorText,
                  customType === 'ALARM' && styles.chipTextActive,
                ]}
              >
                Alarm (Rings)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setCustomType('NOTIFICATION')}
              style={[
                styles.typeSelector,
                customType === 'NOTIFICATION' && styles.notifActive,
              ]}
            >
              <Bell
                size={16}
                color={
                  customType === 'NOTIFICATION' ? colors.white : colors.primary
                }
              />
              <Text
                style={[
                  styles.typeSelectorText,
                  customType === 'NOTIFICATION' && styles.chipTextActive,
                ]}
              >
                Notification (Silent)
              </Text>
            </TouchableOpacity>
          </View>
          <AppButton
            label="Add Custom Reminder"
            variant="secondary"
            icon={<Plus size={16} color={colors.primaryDark} />}
            onPress={handleAddCustom}
            style={styles.customAddBtn}
          />
        </AppCard>

        <Text style={styles.sectionTitle}>
          Configured Reminders ({reminders.length})
        </Text>
        <AppCard style={styles.card}>
          {reminders.length === 0 ? (
            <Text style={styles.emptyText}>
              No reminders selected for this stage.
            </Text>
          ) : (
            reminders.map((rem, idx) => (
              <View
                key={`${rem.offsetMinutes}_${rem.reminderType}_${idx}`}
                style={styles.configuredRow}
              >
                <View style={styles.configuredInfo}>
                  {rem.reminderType === 'ALARM' ? (
                    <AlarmClock size={18} color={colors.warning} />
                  ) : (
                    <Bell size={18} color={colors.primary} />
                  )}
                  <Text style={styles.configuredLabel}>
                    {formatOffsetLabel(rem.offsetMinutes)} •{' '}
                    {rem.reminderType === 'ALARM' ? 'Alarm' : 'Notification'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    setReminders((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <Trash2 size={17} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </AppCard>

        <AppButton
          label="Save Reminder Configuration"
          loading={saving}
          onPress={handleSave}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  sectionTitle: { ...typography.heading, marginBottom: spacing.sm },
  card: { marginBottom: spacing.lg },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  presetLabel: { ...typography.bodyMedium, flex: 1 },
  toggleGroup: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alarmActive: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  notifActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { ...typography.captionBold, fontSize: 12 },
  chipTextActive: { color: colors.white },
  customTypeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  typeSelector: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeSelectorText: { ...typography.captionBold },
  customAddBtn: { marginTop: spacing.xs },
  emptyText: { ...typography.caption, textAlign: 'center' },
  configuredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  configuredInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  configuredLabel: { ...typography.bodyMedium },
});
