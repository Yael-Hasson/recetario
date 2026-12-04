import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Screen } from '@/components';
import { t } from '@/i18n';
import { radius, space, useColors } from '@/theme';

type CardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  onPress?: () => void;
  disabled?: boolean;
};

function ModeCard({ icon, title, body, onPress, disabled }: CardProps) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: disabled ? c.border : c.primary },
        disabled && { opacity: 0.6 },
      ]}
    >
      <Ionicons name={icon} size={32} color={disabled ? c.textMuted : c.primary} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="secondary" muted>
          {body}
        </AppText>
      </View>
    </Pressable>
  );
}

/** Pestaña Añadir. Semana 1: solo "Escribir a mano"; la IA llega en la semana 3. */
export default function AddScreen() {
  const router = useRouter();
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {t('add.title')}
      </AppText>
      <ModeCard
        icon="create-outline"
        title={t('add.manual')}
        body={t('add.manualBody')}
        onPress={() => router.push('/recipe/edit')}
      />
      <ModeCard icon="link-outline" title={t('add.paste')} body={t('add.soon')} disabled />
      <ModeCard icon="sparkles-outline" title={t('add.inspire')} body={t('add.soon')} disabled />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  title: { marginBottom: space.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    minHeight: 88,
    padding: space.lg,
    borderWidth: 2,
    borderRadius: radius.card,
    marginBottom: space.md,
  },
});
