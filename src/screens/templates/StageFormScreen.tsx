import React, { useEffect, useState } from 'react';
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
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, setHours, setMinutes } from 'date-fns';
import {
  AlarmClock,
  Bell,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react-native';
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
import { ReminderType, StageTimingType } from '../../types/stage';
import { REMINDER_OFFSET_PRESETS, TIMING_RULE_LABELS } from '../../utils/constants';
import { formatOffsetLabel, parseTimeOfDay } from '../../utils/dateUtils';

type Props = NativeStackScreenProps<RootStackParamList, 'StageForm'>;

interface DraftReminder {
  offsetMinutes: number;
  reminderType: ReminderType;
}

const TIMING_OPTIONS: StageTimingType[] = [
  'AT_MAIN',
  'HOURS_AFTER',
  'NEXT_DAY_TIME',
  'DAYS_AFTER_TIME',
];

export const StageFormScreen: React.FC<Props> = ({ navigation, route }) => {
  const { templateId, stageId } = route.params;
  const isEditing = Boolean(stageId);
  const { addStage, updateStage } = useTemplateStore();

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [timingType, setTimingType] = useState<StageTimingType>('AT_MAIN');
  const [hoursText, setHoursText] = useState('4');
  const [minutesText, setMinutesText] = useState('0');
  const [daysText, setDaysText] = useState('1');
  const [timeOfDay, setTimeOfDay] = useState('11:00');
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [newCheckboxText, setNewCheckboxText] = useState('');
  const [checkboxLabels, setCheckboxLabels] = useState<string[]>([]);
  const [reminders, setReminders] = useState<DraftReminder[]>([
    { offsetMinutes: 0, reminderType: 'ALARM' },
  ]);

  useEffect(() => {
    let active = true;
    if (!stageId) {
      return undefined;
    }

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
        setName(stage.name);
        setTimingType(stage.timingType);
        setHoursText(String(stage.timingConfig.hours ?? stage.timingValue ?? 0));
        setMinutesText(String(stage.timingConfig.minutes ?? 0));
        setDaysText(String(stage.timingConfig.days ?? stage.timingValue ?? 1));
        setTimeOfDay(stage.timingConfig.timeOfDay ?? '11:00');
        setCheckboxLabels(stage.checkboxes.map((cb) => cb.label));
        setReminders(
          stage.reminders.map((r) => ({
            offsetMinutes: r.offsetMinutes,
            reminderType: r.reminderType,
          })),
        );
      } catch {
        if (active) {
          Alert.alert('Error', 'Unable to load stage.');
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

  const handleAddCheckbox = () => {
    const trimmed = newCheckboxText.trim();
    if (!trimmed) {
      return;
    }
    setCheckboxLabels((prev) => [...prev, trimmed]);
    setNewCheckboxText('');
  };

  const handleRemoveCheckbox = (index: number) => {
    setCheckboxLabels((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTimePickerChange = (
    event: DateTimePickerEvent,
    selected?: Date,
  ) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }
    if (event.type === 'set' && selected) {
      setTimeOfDay(format(selected, 'HH:mm'));
    }
  };

  const togglePresetReminder = (
    offsetMinutes: number,
    reminderType: ReminderType,
  ) => {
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
    } else {
      setReminders((prev) => [...prev, { offsetMinutes, reminderType }]);
    }
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setNameError('Stage name must be at least 2 characters.');
      return;
    }
    setNameError('');

    const parsedHours = Math.max(0, parseInt(hoursText || '0', 10) || 0);
    const parsedMinutes = Math.min(
      59,
      Math.max(0, parseInt(minutesText || '0', 10) || 0),
    );
    const parsedDays = Math.max(1, parseInt(daysText || '1', 10) || 1);

    const timingValue =
      timingType === 'HOURS_AFTER'
        ? parsedHours
        : timingType === 'DAYS_AFTER_TIME'
        ? parsedDays
        : timingType === 'NEXT_DAY_TIME'
        ? 1
        : 0;

    const timingConfig =
      timingType === 'HOURS_AFTER'
        ? { hours: parsedHours, minutes: parsedMinutes }
        : timingType === 'NEXT_DAY_TIME'
        ? { timeOfDay }
        : timingType === 'DAYS_AFTER_TIME'
        ? { days: parsedDays, timeOfDay }
        : {};

    const finalCheckboxes =
      newCheckboxText.trim().length > 0
        ? [...checkboxLabels, newCheckboxText.trim()]
        : checkboxLabels;

    setSaving(true);
    try {
      if (stageId) {
        await updateStage(stageId, {
          name: trimmedName,
          timingType,
          timingValue,
          timingConfig,
          checkboxLabels: finalCheckboxes,
          reminders,
        });
      } else {
        await addStage(templateId, {
          name: trimmedName,
          timingType,
          timingValue,
          timingConfig,
          checkboxLabels: finalCheckboxes,
          reminders,
        });
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save stage.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <AppHeader title="Edit Stage" onBack={() => navigation.goBack()} />
        <LoadingState message="Loading stage..." />
      </View>
    );
  }

  const parsedTime = parseTimeOfDay(timeOfDay);
  const pickerDate = setMinutes(
    setHours(new Date(), parsedTime.hours),
    parsedTime.minutes,
  );

  return (
    <View style={styles.screen}>
      <AppHeader
        title={isEditing ? 'Edit Stage' : 'Add Stage'}
        subtitle="Define due time rule, tasks & reminders"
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
          <AppCard style={styles.card}>
            <AppInput
              label="Stage Name"
              required
              placeholder="e.g., Blood Collection, PDF to Client, Hard Copy"
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (nameError) {
                  setNameError('');
                }
              }}
              error={nameError}
              containerStyle={styles.noBottomMargin}
            />
          </AppCard>

          <Text style={styles.sectionTitle}>Stage Due Timing Rule</Text>
          <AppCard style={styles.card}>
            {TIMING_OPTIONS.map((option) => {
              const selected = timingType === option;
              return (
                <TouchableOpacity
                  key={option}
                  onPress={() => setTimingType(option)}
                  style={[
                    styles.radioRow,
                    selected && styles.radioRowSelected,
                  ]}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      selected && styles.radioCircleSelected,
                    ]}
                  >
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                  <Text
                    style={[
                      styles.radioLabel,
                      selected && styles.radioLabelSelected,
                    ]}
                  >
                    {TIMING_RULE_LABELS[option]}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {timingType === 'HOURS_AFTER' ? (
              <View style={styles.inlineInputs}>
                <View style={styles.halfInput}>
                  <AppInput
                    label="Hours After"
                    keyboardType="numeric"
                    value={hoursText}
                    onChangeText={setHoursText}
                    containerStyle={styles.noBottomMargin}
                  />
                </View>
                <View style={styles.halfInput}>
                  <AppInput
                    label="Extra Minutes"
                    keyboardType="numeric"
                    value={minutesText}
                    onChangeText={setMinutesText}
                    containerStyle={styles.noBottomMargin}
                  />
                </View>
              </View>
            ) : null}

            {timingType === 'DAYS_AFTER_TIME' ? (
              <View style={styles.daysInputWrap}>
                <AppInput
                  label="Number of Days After Main Date"
                  keyboardType="numeric"
                  value={daysText}
                  onChangeText={setDaysText}
                  containerStyle={styles.noBottomMargin}
                />
              </View>
            ) : null}

            {timingType === 'NEXT_DAY_TIME' ||
            timingType === 'DAYS_AFTER_TIME' ? (
              <TouchableOpacity
                onPress={() => setShowTimePicker(true)}
                style={styles.timeSelectBtn}
              >
                <Clock size={18} color={colors.primary} />
                <Text style={styles.timeSelectText}>
                  Due Time: {format(pickerDate, 'hh:mm a')}
                </Text>
              </TouchableOpacity>
            ) : null}

            {showTimePicker ? (
              <DateTimePicker
                value={pickerDate}
                mode="time"
                is24Hour={false}
                onChange={handleTimePickerChange}
              />
            ) : null}
          </AppCard>

          <Text style={styles.sectionTitle}>Stage Checkboxes</Text>
          <AppCard style={styles.card}>
            <View style={styles.addCheckboxRow}>
              <View style={styles.flex}>
                <AppInput
                  label="Add Checklist Item"
                  placeholder="e.g., Label sample tube"
                  value={newCheckboxText}
                  onChangeText={setNewCheckboxText}
                  onSubmitEditing={handleAddCheckbox}
                  containerStyle={styles.noBottomMargin}
                />
              </View>
              <AppButton
                label="Add"
                fullWidth={false}
                icon={<Plus size={16} color={colors.white} />}
                onPress={handleAddCheckbox}
                style={styles.addBtn}
              />
            </View>

            {checkboxLabels.length === 0 ? (
              <Text style={styles.hintText}>
                No checkboxes added yet. Add tasks that must be checked off to complete this stage.
              </Text>
            ) : (
              <View style={styles.checkboxList}>
                {checkboxLabels.map((label, idx) => (
                  <View key={`${label}_${idx}`} style={styles.checkboxChip}>
                    <Text style={styles.checkboxLabel}>
                      {idx + 1}. {label}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveCheckbox(idx)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </AppCard>

          <View style={styles.reminderHeaderRow}>
            <Text style={styles.sectionTitle}>Stage Reminders</Text>
            {stageId ? (
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('ReminderConfig', { templateId, stageId })
                }
              >
                <Text style={styles.advancedLink}>Custom & Details</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <AppCard style={styles.card}>
            <Text style={styles.hintText}>
              Select one or more reminders relative to this stage's due time:
            </Text>
            {REMINDER_OFFSET_PRESETS.slice(0, 6).map((preset) => {
              const alarmSelected = reminders.some(
                (r) =>
                  r.offsetMinutes === preset.minutes &&
                  r.reminderType === 'ALARM',
              );
              const notifSelected = reminders.some(
                (r) =>
                  r.offsetMinutes === preset.minutes &&
                  r.reminderType === 'NOTIFICATION',
              );

              return (
                <View key={preset.minutes} style={styles.presetRow}>
                  <Text style={styles.presetLabel}>{preset.label}</Text>
                  <View style={styles.presetToggles}>
                    <TouchableOpacity
                      onPress={() =>
                        togglePresetReminder(preset.minutes, 'ALARM')
                      }
                      style={[
                        styles.typeChip,
                        alarmSelected && styles.alarmChipActive,
                      ]}
                    >
                      <AlarmClock
                        size={14}
                        color={alarmSelected ? colors.white : colors.warning}
                      />
                      <Text
                        style={[
                          styles.typeChipText,
                          alarmSelected && styles.typeChipTextActive,
                        ]}
                      >
                        Alarm
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        togglePresetReminder(preset.minutes, 'NOTIFICATION')
                      }
                      style={[
                        styles.typeChip,
                        notifSelected && styles.notifChipActive,
                      ]}
                    >
                      <Bell
                        size={14}
                        color={notifSelected ? colors.white : colors.primary}
                      />
                      <Text
                        style={[
                          styles.typeChipText,
                          notifSelected && styles.typeChipTextActive,
                        ]}
                      >
                        Notif
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}

            {reminders.length > 0 ? (
              <Text style={styles.activeSummary}>
                Selected:{' '}
                {reminders
                  .map(
                    (r) =>
                      `${formatOffsetLabel(r.offsetMinutes)} (${
                        r.reminderType === 'ALARM' ? 'Alarm' : 'Notification'
                      })`,
                  )
                  .join(', ')}
              </Text>
            ) : null}
          </AppCard>

          <AppButton
            label={isEditing ? 'Update Stage' : 'Save Stage'}
            loading={saving}
            onPress={handleSave}
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: { marginBottom: spacing.lg },
  noBottomMargin: { marginBottom: 0 },
  sectionTitle: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  radioRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  radioCircleSelected: {
    borderColor: colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  radioLabel: {
    ...typography.body,
    flex: 1,
  },
  radioLabelSelected: {
    fontWeight: '600',
    color: colors.primaryDark,
  },
  inlineInputs: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  halfInput: {
    flex: 1,
  },
  daysInputWrap: {
    marginTop: spacing.sm,
  },
  timeSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primaryLight,
  },
  timeSelectText: {
    ...typography.subheading,
    color: colors.primaryDark,
  },
  addCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  addBtn: {
    marginBottom: 0,
  },
  hintText: {
    ...typography.caption,
    marginTop: spacing.sm,
  },
  checkboxList: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  checkboxChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkboxLabel: {
    ...typography.bodyMedium,
    flex: 1,
    marginRight: spacing.sm,
  },
  reminderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  advancedLink: {
    ...typography.captionBold,
    color: colors.primary,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  presetLabel: {
    ...typography.bodyMedium,
    flex: 1,
  },
  presetToggles: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  alarmChipActive: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  notifChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  typeChipText: {
    ...typography.captionBold,
    fontSize: 12,
  },
  typeChipTextActive: {
    color: colors.white,
  },
  activeSummary: {
    ...typography.caption,
    color: colors.primaryDark,
    marginTop: spacing.md,
  },
  submitBtn: {
    marginTop: spacing.sm,
  },
});
