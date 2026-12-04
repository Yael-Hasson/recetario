import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  Screen,
  SkeletonList,
  formatMinutes,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import { SlotSheet, type SlotTarget } from '@/features/menu/SlotSheet';
import { fillWeek, findEntry } from '@/features/menu/week';
import { MEAL_SLOTS, type MealSlot } from '@/config/mealTypes';
import { addDays, isoWeekday, startOfWeek, toISODate, weekDates } from '@/lib/dates';
import { t } from '@/i18n';
import { radius, space, useColors } from '@/theme';

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function weekTitle(start: Date): string {
  const end = addDays(start, 6);
  const fmt = (d: Date) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  return t('menu.weekOf', { from: fmt(start), to: fmt(end) });
}

export default function MenuScreen() {
  const router = useRouter();
  const c = useColors();
  const { status, reload, recipes, menu, cookLog, profile, getRecipe, addMenuEntries } = useData();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [target, setTarget] = useState<SlotTarget | null>(null);
  const [fillError, setFillError] = useState(false);

  const days = useMemo(() => weekDates(weekStart), [weekStart]);
  const todayIso = toISODate(new Date());
  const isCurrentWeek = toISODate(weekStart) === toISODate(startOfWeek(new Date()));

  const filled = days.reduce(
    (n, d) => n + MEAL_SLOTS.filter((s) => findEntry(menu, toISODate(d), s) && getRecipe(findEntry(menu, toISODate(d), s)?.recipeId ?? '')).length,
    0,
  );
  const hasEmpty = filled < days.length * MEAL_SLOTS.length;

  const fill = async () => {
    setFillError(false);
    // Los huecos con una receta borrada cuentan como vacíos
    const valid = menu.filter((e) => getRecipe(e.recipeId));
    const added = fillWeek(recipes, valid, days, {
      goals: profile.goals,
      trainingDays: profile.trainingDays,
      allergies: profile.allergies,
      cookLog,
    });
    try {
      await addMenuEntries(added);
    } catch {
      setFillError(true);
    }
  };

  const renderRow = (day: Date, slot: MealSlot) => {
    const iso = toISODate(day);
    const entry = findEntry(menu, iso, slot);
    const recipe = entry ? getRecipe(entry.recipeId) : undefined;
    const slotLabel = t(slot === 'lunch' ? 'slot.lunch' : 'slot.dinner');
    if (recipe) {
      return (
        <Pressable
          key={slot}
          accessibilityRole="button"
          accessibilityLabel={`${slotLabel}: ${recipe.title}`}
          onPress={() => setTarget({ day, slot, mode: 'menu' })}
          style={[styles.row, { borderTopColor: c.border }]}
        >
          <AppText variant="secondary" muted style={styles.slotLabel}>
            {slotLabel}
          </AppText>
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {recipe.title}
            </AppText>
            {recipe.timeMinutes !== null ? (
              <AppText variant="secondary" muted>
                {formatMinutes(recipe.timeMinutes)}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      );
    }
    return (
      <View key={slot} style={[styles.row, { borderTopColor: c.border }]}>
        <AppText variant="secondary" muted style={styles.slotLabel}>
          {slotLabel}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('menu.addTo', { slot: slotLabel })}
          onPress={() => setTarget({ day, slot, mode: 'menu' })}
          style={styles.flex}
        >
          <AppText muted>{t('menu.add')}</AppText>
        </Pressable>
        <Button
          label={t('menu.suggest')}
          variant="secondary"
          height={48}
          accessibilityLabel={t('menu.suggestFor', { slot: slotLabel })}
          onPress={() => setTarget({ day, slot, mode: 'suggest' })}
        />
      </View>
    );
  };

  let body;
  if (status === 'loading') body = <SkeletonList count={4} height={140} />;
  else if (status === 'error') body = <ErrorBanner message={t('error.load')} onRetry={reload} />;
  else if (recipes.length === 0)
    body = (
      <EmptyState
        title={t('menu.noRecipes')}
        actionLabel={t('recipes.add')}
        onAction={() => router.push('/recipe/edit')}
      />
    );
  else
    body = (
      <>
        {filled === 0 ? (
          <AppText muted style={styles.hint}>
            {t('menu.emptyWeek')}
          </AppText>
        ) : null}
        {fillError ? <ErrorBanner message={t('error.generic')} /> : null}
        {days.map((day) => {
          const iso = toISODate(day);
          const isToday = iso === todayIso;
          const training = profile.trainingDays.includes(isoWeekday(day));
          return (
            <View
              key={iso}
              style={[
                styles.card,
                { backgroundColor: c.surface, borderColor: isToday ? c.primary : c.border },
                isToday && styles.today,
              ]}
            >
              <View style={styles.dayHead}>
                <AppText variant="bodyStrong" accessibilityRole="header">
                  {cap(day.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' }))}
                  {isToday ? `  ·  ${t('menu.today')}` : ''}
                </AppText>
                {training ? (
                  <AppText variant="secondary" muted>
                    {`💪 ${t('menu.trainingDay')}`}
                  </AppText>
                ) : null}
              </View>
              {MEAL_SLOTS.map((slot) => renderRow(day, slot))}
            </View>
          );
        })}
      </>
    );

  return (
    <Screen
      header={
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header">
            {t('menu.title')}
          </AppText>
          <View style={styles.weekNav}>
            <IconButton icon="chevron-back" label={t('menu.prevWeek')} onPress={() => setWeekStart(addDays(weekStart, -7))} />
            <AppText variant="bodyStrong" style={styles.weekTitle} accessibilityLiveRegion="polite">
              {weekTitle(weekStart)}
            </AppText>
            <IconButton icon="chevron-forward" label={t('menu.nextWeek')} onPress={() => setWeekStart(addDays(weekStart, 7))} />
          </View>
          {!isCurrentWeek ? (
            <Button
              label={t('menu.thisWeek')}
              variant="text"
              height={48}
              onPress={() => setWeekStart(startOfWeek(new Date()))}
            />
          ) : null}
        </View>
      }
      footer={
        status === 'ready' && recipes.length > 0 && hasEmpty ? (
          <Button label={t('menu.fillWeek')} onPress={() => void fill()} />
        ) : undefined
      }
    >
      {body}
      <SlotSheet
        target={target}
        onClose={() => setTarget(null)}
        onViewRecipe={(id) => router.push({ pathname: '/recipe/[id]', params: { id } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingTop: space.md, paddingBottom: space.sm },
  weekNav: { flexDirection: 'row', alignItems: 'center' },
  weekTitle: { flex: 1, textAlign: 'center' },
  hint: { marginBottom: space.md },
  card: { borderWidth: 1, borderRadius: radius.card, marginBottom: space.md, overflow: 'hidden' },
  today: { borderWidth: 2 },
  dayHead: { padding: space.md, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderTopWidth: 1,
    gap: space.md,
  },
  slotLabel: { width: 64 },
});
