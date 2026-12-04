import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { radius, space, useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

type EmptyProps = {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon = 'book-outline', title, message, actionLabel, onAction }: EmptyProps) {
  const c = useColors();
  return (
    <View style={styles.center} accessibilityRole="summary">
      <Ionicons name={icon} size={48} color={c.textMuted} />
      <AppText variant="cardTitle" style={styles.centerText}>
        {title}
      </AppText>
      {message ? (
        <AppText muted style={styles.centerText}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

/** Banner de error inline con "Reintentar" (nunca alerta modal). */
export function ErrorBanner({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const c = useColors();
  return (
    <View
      style={[styles.banner, { borderColor: c.danger, backgroundColor: c.surface }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.bannerRow}>
        <Ionicons name="alert-circle" size={22} color={c.danger} />
        <AppText style={styles.bannerText}>{message ?? t('error.generic')}</AppText>
      </View>
      {onRetry ? <Button label={t('common.retry')} variant="secondary" height={48} onPress={onRetry} /> : null}
    </View>
  );
}

/** Banner informativo (ámbar). */
export function InfoBanner({ message, icon = 'information-circle' }: { message: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const c = useColors();
  return (
    <View style={[styles.banner, styles.bannerRow, { backgroundColor: c.warningBg, borderColor: c.warning }]}>
      <Ionicons name={icon} size={22} color={c.warning} />
      <AppText style={styles.bannerText}>{message}</AppText>
    </View>
  );
}

/** Esqueleto con la forma de una tarjeta; sin animación si se reduce el movimiento. */
export function SkeletonCard({ height = 96 }: { height?: number }) {
  const c = useColors();
  const [opacity] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);
  return (
    <Animated.View
      accessibilityLabel={t('common.loading')}
      style={[styles.skeleton, { height, backgroundColor: c.surface2, opacity }]}
    />
  );
}

export function SkeletonList({ count = 3, height }: { count?: number; height?: number }) {
  return (
    <View accessibilityLiveRegion="polite" accessibilityLabel={t('common.loading')}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.lg, gap: space.md },
  centerText: { textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: space.sm },
  banner: { borderWidth: 1, borderRadius: radius.card, padding: space.md, gap: space.md, marginBottom: space.md },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bannerText: { flex: 1 },
  skeleton: { borderRadius: radius.card, marginBottom: space.md },
});
