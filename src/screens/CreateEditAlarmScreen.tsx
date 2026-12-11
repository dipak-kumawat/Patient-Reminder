import DateTimePicker, {
  DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BellRing,
  Calendar,
  ChevronRight,
  Clock,
  Volume2,
  X,
} from 'lucide-react-native';
import { SnoozeSelector } from '../components/SnoozeSelector';
import { SoundSelectorModal } from '../components/SoundSelectorModal';
import { WeekdaySelector } from '../components/WeekdaySelector';
import { ALARM_SOUNDS } from '../constants/alarm';
import { useAlarmManager } from '../hooks/useAlarmManager';
import { RootStackParamList } from '../navigation/navigationRef';
import { SnoozeDuration } from '../types/alarm';
import {
  formatAlarmTime,
  parseLocalDateString,
  toLocalDateString,
} from '../utils/alarmTime';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateEditAlarm'>;

export default function CreateEditAlarmScreen({ navigation, route }: Props) {
  const alarmId = route.params?.alarmId;
  const { alarms, use24Hour, addAlarm, updateAlarm } = useAlarmManager();

  const existingAlarm = useMemo(
    () => alarms.find(item => item.id === alarmId),
    [alarms, alarmId],
  );

  const initialTime = useMemo(() => {
    const base = new Date();
    if (existingAlarm) {
      base.setHours(existingAlarm.hour, existingAlarm.minute, 0, 0);
    } else {
      base.setMinutes(base.getMinutes() + 1, 0, 0);
    }
    return base;
  }, [existingAlarm]);

  const initialDate = useMemo(() => {
    const parsed = parseLocalDateString(existingAlarm?.date);
    if (parsed) {
      return new Date(parsed.year, parsed.month, parsed.day);
    }
    return new Date();
  }, [existingAlarm]);

  const [hour, setHour] = useState<number>(initialTime.getHours());
  const [minute, setMinute] = useState<number>(initialTime.getMinutes());
  const [title, setTitle] = useState<string>(existingAlarm?.title ?? '');
  const [description, setDescription] = useState<string>(
    existingAlarm?.description ?? '',
  );
  const [repeatDays, setRepeatDays] = useState<number[]>(
    existingAlarm?.repeatDays ?? [],
  );
  const [hasCustomDate, setHasCustomDate] = useState<boolean>(
    Boolean(existingAlarm?.date && (existingAlarm?.repeatDays.length ?? 0) === 0),
  );
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  const [sound, setSound] = useState<string>(existingAlarm?.sound ?? 'default');
  const [vibration, setVibration] = useState<boolean>(
    existingAlarm?.vibration ?? true,
  );
  const [snoozeDuration, setSnoozeDuration] = useState<SnoozeDuration>(
    (existingAlarm?.snoozeDuration as SnoozeDuration) || 5,
  );

  const [showTimePicker, setShowTimePicker] = useState<boolean>(
    Platform.OS === 'ios',
  );
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [showSoundModal, setShowSoundModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const pickerTimeValue = useMemo(() => {
    const dt = new Date();
    dt.setHours(hour, minute, 0, 0);
    return dt;
  }, [hour, minute]);

  const { timeText, period } = formatAlarmTime(hour, minute, use24Hour);
  const selectedSoundLabel =
    ALARM_SOUNDS.find(item => item.id === sound)?.label ?? 'System Alarm';

  const handleTimeChange = (_event: DateTimePickerChangeEvent, date: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }
    setHour(date.getHours());
    setMinute(date.getMinutes());
  };

  const handleDateChange = (_event: DateTimePickerChangeEvent, date: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    setSelectedDate(date);
    setHasCustomDate(true);
    setRepeatDays([]);
  };

  const handleRepeatDaysChange = (days: number[]) => {
    setRepeatDays(days);
    if (days.length > 0) {
      setHasCustomDate(false);
    }
  };

  const handleClearDate = () => {
    setHasCustomDate(false);
    setShowDatePicker(false);
  };

  const handleSave = async () => {
    if (isSaving) {
      return;
    }

    const cleanTitle = title.trim() || 'Alarm';
    const cleanDescription = description.trim() || undefined;
    const dateString =
      repeatDays.length === 0 && hasCustomDate
        ? toLocalDateString(selectedDate)
        : undefined;

    if (dateString) {
      const target = new Date(
        selectedDate.getFullYear(),
        selectedDate.getMonth(),
        selectedDate.getDate(),
        hour,
        minute,
        0,
        0,
      );
      if (target.getTime() <= Date.now()) {
        Alert.alert(
          'Invalid Date & Time',
          'Please select a future date and time for a dated one-time alarm, or clear the specific date.',
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        title: cleanTitle,
        description: cleanDescription,
        hour,
        minute,
        date: dateString,
        repeatDays,
        enabled: true,
        sound,
        vibration,
        snoozeDuration,
      };

      if (existingAlarm) {
        await updateAlarm(existingAlarm.id, payload);
      } else {
        await addAlarm(payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Could Not Save Alarm',
        err instanceof Error ? err.message : 'Please check permissions and retry.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {/* Time Picker Section */}
        <View style={styles.timeCard}>
          <Pressable
            onPress={() => setShowTimePicker(true)}
            style={styles.timeDisplayRow}
            accessibilityRole="button"
            accessibilityLabel="Select alarm time">
            <View style={styles.timeLeft}>
              <Clock size={22} color="#2563EB" />
              <Text style={styles.timeValue}>{timeText}</Text>
              {period ? <Text style={styles.timePeriod}>{period}</Text> : null}
            </View>
            {Platform.OS === 'android' ? (
              <Text style={styles.changeText}>Change</Text>
            ) : null}
          </Pressable>

          {showTimePicker ? (
            <DateTimePicker
              value={pickerTimeValue}
              mode="time"
              is24Hour={use24Hour}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onValueChange={handleTimeChange}
              onDismiss={() => setShowTimePicker(false)}
            />
          ) : null}
        </View>

        {/* Title & Description */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Label</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Alarm title (e.g., Morning Workout)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
            maxLength={60}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Optional reminder notes"
            placeholderTextColor="#94A3B8"
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={3}
            maxLength={200}
          />
        </View>

        {/* Repeat Weekdays */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Repeat</Text>
          <WeekdaySelector
            selectedDays={repeatDays}
            onChange={handleRepeatDaysChange}
          />
        </View>

        {/* Specific Date (One-time alarms) */}
        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <View style={styles.rowLeft}>
              <Calendar size={18} color="#2563EB" />
              <View>
                <Text style={styles.rowTitle}>Specific Date</Text>
                <Text style={styles.rowSubtitle}>
                  {repeatDays.length > 0
                    ? 'Cleared when repeating weekdays are active'
                    : hasCustomDate
                      ? selectedDate.toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : 'Next occurrence (Today / Tomorrow)'}
                </Text>
              </View>
            </View>

            <View style={styles.dateActions}>
              {hasCustomDate ? (
                <Pressable
                  onPress={handleClearDate}
                  hitSlop={8}
                  style={styles.clearDateBtn}>
                  <X size={16} color="#64748B" />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setShowDatePicker(prev => !prev)}
                style={styles.selectDateBtn}>
                <Text style={styles.selectDateText}>
                  {hasCustomDate ? 'Change' : 'Pick Date'}
                </Text>
              </Pressable>
            </View>
          </View>

          {showDatePicker ? (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              minimumDate={new Date()}
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              onValueChange={handleDateChange}
              onDismiss={() => setShowDatePicker(false)}
            />
          ) : null}
        </View>

        {/* Sound & Vibration */}
        <View style={styles.sectionCard}>
          <Pressable
            onPress={() => setShowSoundModal(true)}
            style={styles.rowBetween}>
            <View style={styles.rowLeft}>
              <Volume2 size={18} color="#2563EB" />
              <View>
                <Text style={styles.rowTitle}>Alarm Sound</Text>
                <Text style={styles.rowSubtitle}>{selectedSoundLabel}</Text>
              </View>
            </View>
            <ChevronRight size={18} color="#94A3B8" />
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.rowTitle}>Vibration</Text>
              <Text style={styles.rowSubtitle}>
                Vibrate device when alarm rings
              </Text>
            </View>
            <Switch
              value={vibration}
              onValueChange={setVibration}
              trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
              thumbColor={vibration ? '#2563EB' : '#F8FAFC'}
            />
          </View>
        </View>

        {/* Snooze Duration */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Snooze Duration</Text>
          <SnoozeSelector
            value={snoozeDuration}
            onChange={setSnoozeDuration}
          />
        </View>

        {existingAlarm ? (
          <Pressable
            onPress={() =>
              navigation.navigate('AlarmRinging', { alarmId: existingAlarm.id })
            }
            style={styles.previewBtn}>
            <BellRing size={16} color="#1D4ED8" />
            <Text style={styles.previewBtnText}>Test Ringing Screen</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Save / Cancel Footer */}
      <View style={styles.footer}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.footerBtn, styles.cancelBtn]}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[
            styles.footerBtn,
            styles.saveBtn,
            isSaving && styles.saveBtnDisabled,
          ]}>
          <Text style={styles.saveText}>
            {isSaving ? 'Saving...' : 'Save Alarm'}
          </Text>
        </Pressable>
      </View>

      <SoundSelectorModal
        visible={showSoundModal}
        selectedSound={sound}
        onSelect={setSound}
        onClose={() => setShowSoundModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  timeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timeDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  timeValue: {
    fontSize: 38,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  timePeriod: {
    fontSize: 16,
    fontWeight: '700',
    color: '#475569',
  },
  changeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563EB',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#0F172A',
  },
  textArea: {
    marginTop: 10,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  rowSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  dateActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearDateBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  selectDateBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  selectDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2563EB',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#DBEAFE',
    marginBottom: 8,
  },
  previewBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  saveBtn: {
    backgroundColor: '#2563EB',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
