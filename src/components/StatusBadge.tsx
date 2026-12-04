import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import type { RecipeStatus } from '@/config/statuses';
import { radius, useColors } from '@/theme';
import { AppText } from './AppText';

/** Insignia de estado: ámbar "Por completar" / "Revisar (IA)"; gris "Completada"; "Web". */
export function StatusBadge({ status, showCompleted }: { status: RecipeStatus; showCompleted?: boolean }) {
  const c = useColors();
  let label: string | null = null;
  let icon: keyof typeof Ionicons.glyphMap = 'pencil';
  let amber = false;
  if (status === 'draft') {
    label = t('status.draft');
    amber = true;
  } else if (status === 'ai_draft') {
    label = t('status.aiDraft');
    icon = 'sparkles';
    amber = true;
  } else if (status === 'web') {
    label = t('status.web');
    icon = 'link';
  } else if (status === 'completed' && showCompleted) {
    label = t('status.completed');
    icon = 'checkmark-circle-outline';
  }
  if (!label) return null;
  const fg = amber ? c.warning : c.textMuted;
  return (
    <View
      style={[styles.badge, { backgroundColor: amber ? c.warningBg : c.surface2 }]}
      accessible
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={14} color={fg} style={styles.icon} />
      <AppText variant="secondary" color={fg}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  icon: { marginRight: 4 },
});
