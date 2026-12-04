import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  Screen,
  Segmented,
  SkeletonList,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import { ProposalCard } from '@/features/recommend/ProposalCard';
import { recommend, type Proposal, type RecommendContext } from '@/features/recommend/recommend';
import type { MealSlot } from '@/config/mealTypes';
import { SCORING } from '@/config/scoring';
import { isoWeekday } from '@/lib/dates';
import { t } from '@/i18n';
import { space } from '@/theme';

function defaultSlot(): MealSlot {
  return new Date().getHours() < 16 ? 'lunch' : 'dinner';
}

function todayLabel(trainingDays: number[]): string {
  const now = new Date();
  const text = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const cap = text.charAt(0).toUpperCase() + text.slice(1);
  return trainingDays.includes(isoWeekday(now)) ? `${cap} · ${t('today.trainingDay')}` : cap;
}

export default function TodayScreen() {
  const router = useRouter();
  const { status, reload, recipes, cookLog, profile } = useData();
  const [slot, setSlot] = useState<MealSlot>(defaultSlot);
  const [quick, setQuick] = useState(false);
  const [sick, setSick] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [exhausted, setExhausted] = useState(false);

  const buildContext = useCallback(
    (over: Partial<RecommendContext>): RecommendContext => ({
      now: new Date(),
      mealType: slot,
      goals: profile.goals,
      trainingDays: profile.trainingDays,
      allergies: profile.allergies,
      maxMinutes: quick ? SCORING.quickMinutes : null,
      sick,
      cookLog,
      ...over,
    }),
    [slot, quick, sick, profile, cookLog],
  );

  // Regenera las propuestas cuando cambian los datos o el contexto (patrón de
  // "ajustar estado durante el render", sin efectos).
  const deps = [status, recipes, buildContext, profile.proposalCount];
  const [lastDeps, setLastDeps] = useState<unknown[] | null>(null);
  if (status === 'ready' && (lastDeps === null || deps.some((d, i) => d !== lastDeps[i]))) {
    const next = recommend(recipes, buildContext({ count: profile.proposalCount }));
    setLastDeps(deps);
    setProposals(next);
    setSeen(next.map((p) => p.recipe.id));
    setExhausted(false);
  }

  const replaceAt = (index: number) => {
    const [fresh] = recommend(recipes, buildContext({ count: 1, excludeIds: seen }));
    if (!fresh) {
      setExhausted(true);
      return;
    }
    setProposals((prev) => prev.map((p, i) => (i === index ? fresh : p)));
    setSeen((prev) => [...prev, fresh.recipe.id]);
  };

  const relax = () => {
    setQuick(false);
    setSick(false);
  };

  const header = (
    <View style={styles.header}>
      <AppText variant="title" accessibilityRole="header">
        {t(slot === 'lunch' ? 'today.titleLunch' : 'today.titleDinner')}
      </AppText>
      <AppText muted>{todayLabel(profile.trainingDays)}</AppText>
      <Segmented
        value={slot}
        onChange={setSlot}
        options={[
          { value: 'lunch', label: t('slot.lunch') },
          { value: 'dinner', label: t('slot.dinner') },
        ]}
      />
      <View style={styles.chips}>
        <Chip
          emoji="⚡"
          label={t('today.quickFilter')}
          selected={quick}
          removable={quick}
          onPress={() => setQuick((v) => !v)}
        />
        <Chip
          emoji="🤒"
          label={t('today.sickFilter')}
          selected={sick}
          removable={sick}
          onPress={() => setSick((v) => !v)}
        />
      </View>
    </View>
  );

  let body;
  if (status === 'loading') {
    body = <SkeletonList count={3} height={220} />;
  } else if (status === 'error') {
    body = <ErrorBanner message={t('error.load')} onRetry={reload} />;
  } else if (recipes.length === 0) {
    body = (
      <EmptyState
        title={t('today.emptyLibrary')}
        actionLabel={t('today.addFirst')}
        onAction={() => router.push('/recipe/edit')}
      />
    );
  } else if (proposals.length === 0) {
    body = (
      <EmptyState
        icon="search-outline"
        title={sick ? t('today.noSick') : t('today.noMatches')}
        message={sick ? undefined : t('today.noMatchesHint')}
        actionLabel={quick || sick ? t('today.relax') : t('today.seeAll')}
        onAction={quick || sick ? relax : () => router.push('/recetas')}
      />
    );
  } else {
    body = (
      <>
        {profile.allergies.length > 0 ? (
          <AppText variant="secondary" muted style={styles.note}>
            {t('today.excluded', { list: profile.allergies.join(', ') })}
          </AppText>
        ) : null}
        {profile.goals.length === 0 ? (
          <View style={styles.note}>
            <Button
              label={t('today.refine')}
              variant="secondary"
              height={48}
              onPress={() => router.push('/perfil')}
            />
          </View>
        ) : null}
        <View accessibilityLiveRegion="polite">
          {proposals.map((p, i) => (
            <ProposalCard
              key={p.recipe.id}
              proposal={p}
              onCook={() => router.push({ pathname: '/cook/[id]', params: { id: p.recipe.id } })}
              onView={() => router.push({ pathname: '/recipe/[id]', params: { id: p.recipe.id } })}
              onSwap={() => replaceAt(i)}
            />
          ))}
        </View>
        {exhausted ? (
          <EmptyState
            icon="checkmark-done-outline"
            title={t('today.exhausted')}
            actionLabel={quick || sick ? t('today.relax') : t('today.seeAll')}
            onAction={quick || sick ? relax : () => router.push('/recetas')}
          />
        ) : null}
      </>
    );
  }

  const canAnother = status === 'ready' && proposals.length > 0 && !exhausted;

  return (
    <Screen
      header={header}
      footer={
        canAnother ? (
          <Button
            label={t('today.another')}
            variant="secondary"
            onPress={() => replaceAt(proposals.length - 1)}
          />
        ) : undefined
      }
    >
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm, paddingTop: space.md, paddingBottom: space.sm },
  chips: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  note: { marginBottom: space.md },
});
