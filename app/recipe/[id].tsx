import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  BottomSheet,
  Button,
  EmptyState,
  ErrorBanner,
  IconButton,
  InfoBanner,
  Screen,
  ScreenHeader,
  SkeletonList,
  StatusBadge,
  TagChip,
  formatMinutes,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import type { Ingredient } from '@/features/recipes/types';
import { isDraftStatus } from '@/config/statuses';
import { daysBetween, parseISODate } from '@/lib/dates';
import { t, tDynamic } from '@/i18n';
import { radius, space, useColors } from '@/theme';

function groupIngredients(items: Ingredient[]): { name: string; items: { ing: Ingredient; index: number }[] }[] {
  const groups: { name: string; items: { ing: Ingredient; index: number }[] }[] = [];
  items.forEach((ing, index) => {
    const name = ing.groupName ?? '';
    let g = groups.find((x) => x.name === name);
    if (!g) {
      g = { name, items: [] };
      groups.push(g);
    }
    g.items.push({ ing, index });
  });
  return groups;
}

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useColors();
  const { status, reload, getRecipe, recipes, cookLog, toggleFavorite, removeRecipe } = useData();
  const recipe = getRecipe(id);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const history = useMemo(() => {
    const entries = cookLog.filter((e) => e.recipeId === id);
    if (entries.length === 0) return null;
    const last = entries.map((e) => e.cookedOn).sort().at(-1) as string;
    return { count: entries.length, days: daysBetween(parseISODate(last), new Date()) };
  }, [cookLog, id]);

  if (status === 'loading') {
    return (
      <Screen header={<ScreenHeader />}>
        <SkeletonList count={3} height={120} />
      </Screen>
    );
  }
  if (status === 'error') {
    return (
      <Screen header={<ScreenHeader />}>
        <ErrorBanner message={t('error.load')} onRetry={reload} />
      </Screen>
    );
  }
  if (!recipe) {
    return (
      <Screen header={<ScreenHeader />}>
        <EmptyState
          icon="help-circle-outline"
          title={t('recipe.notFound')}
          actionLabel={t('common.back')}
          onAction={() => router.replace('/recetas')}
        />
      </Screen>
    );
  }

  const groups = groupIngredients(recipe.ingredients);
  const uses = recipe.usesRecipeIds
    .map((rid) => recipes.find((r) => r.id === rid))
    .filter((r): r is NonNullable<typeof r> => !!r);
  const meal = recipe.mealTypes.map((m) => tDynamic(`meal.${m}`)).join(' / ');
  const toggle = (index: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const doDelete = async () => {
    setDeleting(true);
    setDeleteError(false);
    try {
      await removeRecipe(recipe.id);
      setConfirmDelete(false);
      router.replace('/recetas');
    } catch {
      setDeleteError(true);
      setDeleting(false);
    }
  };

  return (
    <Screen
      header={
        <ScreenHeader
          right={
            <>
              <IconButton
                icon={recipe.favorite ? 'star' : 'star-outline'}
                label={recipe.favorite ? t('recipe.unfavorite') : t('recipe.favorite')}
                selected={recipe.favorite}
                color={recipe.favorite ? c.primary : c.text}
                onPress={() => void toggleFavorite(recipe.id)}
              />
              <IconButton
                icon="create-outline"
                label={t('recipe.edit')}
                onPress={() => router.push({ pathname: '/recipe/edit', params: { id: recipe.id } })}
              />
              <IconButton icon="trash-outline" label={t('recipe.delete')} onPress={() => setConfirmDelete(true)} />
            </>
          }
        />
      }
      footer={
        <Button
          label={t('recipe.cook')}
          onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id } })}
        />
      }
    >
      <AppText variant="title" accessibilityRole="header">
        {recipe.title}
      </AppText>
      <View style={styles.chips}>
        <StatusBadge status={recipe.status} showCompleted />
        {recipe.tags.map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
      </View>
      <View style={styles.facts}>
        {recipe.timeMinutes !== null ? (
          <Fact icon="time-outline" text={formatMinutes(recipe.timeMinutes)} />
        ) : null}
        {recipe.servings ? <Fact icon="people-outline" text={recipe.servings} /> : null}
        {meal ? <Fact icon="restaurant-outline" text={meal} /> : null}
      </View>
      {recipe.timeNote ? (
        <View style={styles.block}>
          <InfoBanner icon="hourglass-outline" message={recipe.timeNote} />
        </View>
      ) : null}
      {isDraftStatus(recipe.status) ? (
        <View style={styles.block}>
          <InfoBanner icon="pencil" message={t('recipe.draftBanner')} />
          <Button
            label={t('recipe.complete')}
            variant="secondary"
            height={48}
            onPress={() => router.push({ pathname: '/recipe/edit', params: { id: recipe.id } })}
          />
        </View>
      ) : null}
      {recipe.openQuestion ? (
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <AppText variant="secondary" muted>
            {t('recipe.openQuestion')}
          </AppText>
          <AppText variant="bodyStrong">{recipe.openQuestion}</AppText>
          <Button
            label={t('recipe.answer')}
            variant="text"
            height={48}
            onPress={() => router.push({ pathname: '/recipe/edit', params: { id: recipe.id } })}
          />
        </View>
      ) : null}
      {recipe.summary ? (
        <View style={styles.block}>
          <AppText>{recipe.summary}</AppText>
        </View>
      ) : null}

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('recipe.ingredients')}
      </AppText>
      {recipe.ingredients.length === 0 ? (
        <AppText muted>{t('recipe.noIngredients')}</AppText>
      ) : (
        groups.map((g) => (
          <View key={g.name || '_'}>
            {g.name ? (
              <AppText variant="bodyStrong" muted style={styles.group}>
                {g.name}
              </AppText>
            ) : null}
            {g.items.map(({ ing, index }) => {
              const on = checked.has(index);
              return (
                <Pressable
                  key={index}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={ing.raw}
                  onPress={() => toggle(index)}
                  style={styles.ingRow}
                >
                  <Ionicons
                    name={on ? 'checkbox' : 'square-outline'}
                    size={28}
                    color={on ? c.success : c.textMuted}
                  />
                  <AppText style={[styles.ingText, on && styles.struck]} muted={on}>
                    {ing.raw}
                    {ing.addedByAi ? `  (${t('recipe.added')})` : ''}
                    {ing.optional ? `  (${t('recipe.optional')})` : ''}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ))
      )}

      <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
        {t('recipe.steps')}
      </AppText>
      {recipe.steps.length === 0 ? (
        <AppText muted>{t('recipe.noSteps')}</AppText>
      ) : (
        recipe.steps.map((s, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={[styles.stepNum, { backgroundColor: c.primary }]}>
              <AppText variant="bodyStrong" color={c.onPrimary}>
                {i + 1}
              </AppText>
            </View>
            <AppText style={styles.ingText}>
              {s.text}
              {s.addedByAi ? `  (${t('recipe.added')})` : ''}
            </AppText>
          </View>
        ))
      )}

      {recipe.notes ? (
        <>
          <AppText variant="cardTitle" accessibilityRole="header" style={styles.section}>
            {t('recipe.notes')}
          </AppText>
          <AppText>{recipe.notes}</AppText>
        </>
      ) : null}
      {recipe.sourceUrl ? (
        <Button
          label={t('recipe.openOriginal')}
          variant="secondary"
          height={48}
          style={styles.block}
          onPress={() => void Linking.openURL(recipe.sourceUrl)}
        />
      ) : null}
      {uses.length > 0 ? (
        <View style={styles.block}>
          <AppText variant="secondary" muted>
            {t('recipe.uses')}
          </AppText>
          {uses.map((u) => (
            <Button
              key={u.id}
              label={u.title}
              variant="text"
              height={48}
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: u.id } })}
            />
          ))}
        </View>
      ) : null}
      {history ? (
        <AppText variant="secondary" muted style={styles.block}>
          {t('recipe.history', { n: history.count, days: history.days })}
        </AppText>
      ) : null}

      <BottomSheet
        visible={confirmDelete}
        onClose={() => {
          setConfirmDelete(false);
          setDeleteError(false);
        }}
        title={t('recipe.deleteTitle')}
        closeLabel={t('common.cancel')}
      >
        <AppText style={styles.block}>{t('recipe.deleteBody', { title: recipe.title })}</AppText>
        {deleteError ? <ErrorBanner message={t('error.generic')} /> : null}
        <Button label={t('recipe.deleteConfirm')} variant="danger" loading={deleting} onPress={() => void doDelete()} />
      </BottomSheet>
    </Screen>
  );
}

function Fact({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const c = useColors();
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={20} color={c.textMuted} />
      <AppText variant="secondary" muted>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  block: { marginTop: space.md },
  card: { borderWidth: 1, borderRadius: radius.card, padding: space.md, marginTop: space.md, gap: 4 },
  section: { marginTop: space.xl, marginBottom: space.sm },
  group: { marginTop: space.sm },
  ingRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: space.md },
  ingText: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
  stepRow: { flexDirection: 'row', gap: space.md, marginBottom: space.lg, alignItems: 'flex-start' },
  stepNum: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
