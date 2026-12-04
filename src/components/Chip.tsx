import { Pressable, StyleSheet, View } from 'react-native';
import { TAG_COLORS, TAG_EMOJI, type Tag } from '@/config/tags';
import { tDynamic } from '@/i18n';
import { radius, useColors, useIsDark } from '@/theme';
import { AppText } from './AppText';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  emoji?: string;
  /** Muestra una "x" (filtro activo que se puede quitar). */
  removable?: boolean;
  accessibilityLabel?: string;
};

/** Chip táctil de filtro / selección (alto 44). */
export function Chip({ label, selected, onPress, emoji, removable, accessibilityLabel }: ChipProps) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      aria-pressed={!!selected}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? c.primary : c.surface2,
          borderColor: selected ? c.primary : c.border,
        },
      ]}
    >
      {emoji ? (
        <AppText aria-hidden importantForAccessibility="no" style={styles.emoji}>
          {emoji}
        </AppText>
      ) : null}
      <AppText variant="secondary" color={selected ? c.onPrimary : c.text} style={styles.chipText}>
        {label}
        {removable ? '  ✕' : ''}
      </AppText>
    </Pressable>
  );
}

/** Chip informativo pequeño con emoji + texto de una etiqueta del recetario. */
export function TagChip({ tag }: { tag: Tag }) {
  const dark = useIsDark();
  const c = useColors();
  const bg = dark ? TAG_COLORS[tag].dark : TAG_COLORS[tag].light;
  const label = tDynamic(`tag.${tag}`);
  return (
    <View style={[styles.small, { backgroundColor: bg }]} accessible accessibilityLabel={label}>
      <AppText aria-hidden importantForAccessibility="no" style={styles.smallEmoji}>
        {TAG_EMOJI[tag]}
      </AppText>
      <AppText variant="secondary" color={c.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 16, marginRight: 6 },
  chipText: { fontWeight: '600' },
  small: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
  },
  smallEmoji: { fontSize: 13, marginRight: 4 },
});
