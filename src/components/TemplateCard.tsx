import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight, ClipboardList, Layers } from 'lucide-react-native';
import { Template } from '../types/template';
import { colors, radii, spacing, typography } from '../theme';
import { formatDisplayDate } from '../utils/dateUtils';

interface TemplateCardProps {
  template: Template;
  onPress: () => void;
  rightElement?: React.ReactNode;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  onPress,
  rightElement,
}) => {
  const stageCount = template.stageCount ?? 0;

  return (
    <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={styles.card}>
      <View style={styles.iconBox}>
        <ClipboardList size={20} color={colors.primary} />
      </View>
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {template.name}
        </Text>
        {template.description ? (
          <Text style={styles.description} numberOfLines={1}>
            {template.description}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          <View style={styles.badge}>
            <Layers size={12} color={colors.primaryDark} />
            <Text style={styles.badgeText}>
              {stageCount} {stageCount === 1 ? 'Stage' : 'Stages'}
            </Text>
          </View>
          <Text style={styles.dateText}>
            Created {formatDisplayDate(template.createdAt)}
          </Text>
        </View>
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
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  content: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    ...typography.subheading,
  },
  description: {
    ...typography.caption,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    gap: 4,
  },
  badgeText: {
    ...typography.captionBold,
    fontSize: 12,
    color: colors.primaryDark,
  },
  dateText: {
    ...typography.caption,
    fontSize: 12,
  },
});
