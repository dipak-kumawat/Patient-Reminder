import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Phone, User } from 'lucide-react-native';
import { Patient } from '../types/patient';
import { colors, radii, spacing, typography } from '../theme';

interface PatientCardProps {
  patient: Patient;
  onPress: () => void;
  rightElement?: React.ReactNode;
}

export const PatientCard: React.FC<PatientCardProps> = ({
  patient,
  onPress,
  rightElement,
}) => {
  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={styles.card}>
      <View style={styles.avatar}>
        <User size={20} color={colors.primary} />
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {patient.name}
        </Text>
        {patient.phone ? (
          <View style={styles.phoneRow}>
            <Phone size={13} color={colors.textSecondary} />
            <Text style={styles.phoneText} numberOfLines={1}>
              {patient.phone}
            </Text>
          </View>
        ) : null}
        {patient.note ? (
          <Text style={styles.note} numberOfLines={2}>
            {patient.note}
          </Text>
        ) : null}
      </View>
      {rightElement ?? <ChevronRight size={20} color={colors.textMuted} />}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  info: {
    flex: 1,
    marginRight: spacing.sm,
  },
  name: {
    ...typography.subheading,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    gap: 5,
  },
  phoneText: {
    ...typography.caption,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 4,
  },
});
