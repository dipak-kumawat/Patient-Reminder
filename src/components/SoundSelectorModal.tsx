import React, { useEffect } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Check, Volume2, X } from 'lucide-react-native';
import { ALARM_SOUNDS } from '../constants/alarm';
import { alarmSoundService } from '../services/alarmSoundService';
import { AlarmSoundOption } from '../types/alarm';

interface SoundSelectorModalProps {
  visible: boolean;
  selectedSound: string;
  onSelect: (soundId: string) => void;
  onClose: () => void;
}

export function SoundSelectorModal({
  visible,
  selectedSound,
  onSelect,
  onClose,
}: SoundSelectorModalProps) {
  useEffect(() => {
    if (!visible) {
      alarmSoundService.stopAlarm().catch(() => {});
    }
    return () => {
      alarmSoundService.stopAlarm().catch(() => {});
    };
  }, [visible]);

  const handleSelectItem = (item: AlarmSoundOption) => {
    onSelect(item.id);
    alarmSoundService.previewSound(item.id).catch(() => {});
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Alarm Sound</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close sound selector">
              <X size={20} color="#475569" />
            </Pressable>
          </View>

          <FlatList
            data={ALARM_SOUNDS}
            keyExtractor={item => item.id}
            renderItem={({ item }) => {
              const isSelected = item.id === selectedSound;
              return (
                <Pressable
                  onPress={() => handleSelectItem(item)}
                  style={[styles.row, isSelected && styles.rowSelected]}>
                  <View style={styles.rowLeft}>
                    <Volume2
                      size={18}
                      color={isSelected ? '#2563EB' : '#64748B'}
                    />
                    <View>
                      <Text
                        style={[
                          styles.soundLabel,
                          isSelected && styles.soundLabelSelected,
                        ]}>
                        {item.label}
                      </Text>
                      <Text style={styles.soundDesc}>{item.description}</Text>
                    </View>
                  </View>
                  {isSelected ? <Check size={18} color="#2563EB" /> : null}
                </Pressable>
              );
            }}
          />

          <Pressable onPress={onClose} style={styles.doneBtn}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '72%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  rowSelected: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  soundLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  soundLabelSelected: {
    color: '#1D4ED8',
  },
  soundDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  doneBtn: {
    marginTop: 10,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
