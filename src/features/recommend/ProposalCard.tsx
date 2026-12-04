import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Button, StatusBadge, TagChip, formatMinutes } from '@/components';
import { t, tDynamic } from '@/i18n';
import { radius, space, useColors } from '@/theme';
import type { Proposal, Reason } from './recommend';

export function reasonText(r: Reason): string {
  return tDynamic(`reason.${r.key}`, r.params);
}

/** Las señales más relevantes (con peso) en una línea. */
export function summarizeReasons(reasons: Reason[], max = 3): string {
  const relevant = reasons
    .filter((r) => r.points !== 0 || r.key === 'notCookedFor')
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const chosen = relevant.slice(0, max);
  if (chosen.length === 0) {
    const minutes = reasons.find((r) => r.key === 'minutes');
    return minutes ? reasonText(minutes) : t('reason.varied');
  }
  return chosen.map(reasonText).join(' · ');
}

type Props = {
  proposal: Proposal;
  onCook: () => void;
  onView: () => void;
  onSwap: () => void;
};

/** Tarjeta de propuesta de Hoy: título, tiempo, etiquetas, "por qué" y acciones. */
export function ProposalCard({ proposal, onCook, onView, onSwap }: Props) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const { recipe } = proposal;
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.head}>
        <View style={styles.titleWrap}>
          <AppText variant="cardTitle" numberOfLines={2} accessibilityRole="header">
            {recipe.title}
          </AppText>
          {recipe.timeMinutes !== null ? (
            <AppText muted variant="secondary">
              {formatMinutes(recipe.timeMinutes)}
            </AppText>
          ) : null}
        </View>
        <Pressable
          onPress={onSwap}
          accessibilityRole="button"
          accessibilityLabel={t('today.swap', { title: recipe.title })}
          style={styles.swap}
        >
          <Ionicons name="refresh" size={24} color={c.textMuted} />
        </Pressable>
      </View>
      <View style={styles.chips}>
        {recipe.tags.map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
        <StatusBadge status={recipe.status} />
      </View>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t('today.why')}: ${summarizeReasons(proposal.reasons)}`}
        style={styles.why}
      >
        <Ionicons name="bulb-outline" size={20} color={c.textMuted} style={styles.whyIcon} />
        <View style={styles.flex}>
          <AppText variant="secondary" muted numberOfLines={open ? undefined : 2}>
            {summarizeReasons(proposal.reasons)}
          </AppText>
          {open
            ? proposal.reasons.map((r, i) => (
                <AppText key={`${r.key}-${i}`} variant="secondary" style={styles.reasonLine}>
                  {`${r.points > 0 ? '+' : ''}${r.points}  ${reasonText(r)}`}
                </AppText>
              ))
            : null}
        </View>
      </Pressable>
      <Button label={t('today.cook')} onPress={onCook} />
      <Button label={t('today.view')} variant="text" height={48} onPress={onView} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, marginBottom: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  titleWrap: { flex: 1, gap: 2 },
  swap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -8, marginTop: -8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  why: { flexDirection: 'row', minHeight: 48, alignItems: 'flex-start', paddingVertical: space.xs },
  whyIcon: { marginRight: space.sm, marginTop: 1 },
  flex: { flex: 1 },
  reasonLine: { marginTop: 2 },
});
