import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorBanner,
  RecipeCard,
  Screen,
  SkeletonList,
} from '@/components';
import { useData } from '@/features/data/DataProvider';
import {
  NO_FILTERS,
  activeFilterCount,
  filterRecipes,
  matchingIngredient,
  type RecipeFilters,
} from '@/features/recipes/filter';
import { FiltersSheet } from '@/features/recipes/FiltersSheet';
import { isDraftStatus } from '@/config/statuses';
import { TAG_EMOJI } from '@/config/tags';
import { t, tDynamic } from '@/i18n';
import { radius, space, useColors } from '@/theme';

export default function RecipesScreen() {
  const router = useRouter();
  const c = useColors();
  const { status, reload, recipes, toggleFavorite } = useData();
  const [filters, setFilters] = useState<RecipeFilters>(NO_FILTERS);
  const [sheet, setSheet] = useState(false);

  const results = useMemo(() => filterRecipes(recipes, filters), [recipes, filters]);
  const drafts = useMemo(() => recipes.filter((r) => isDraftStatus(r.status)).length, [recipes]);
  const count = activeFilterCount(filters);

  const chips = (
    <View style={styles.activeChips}>
      {filters.tags.map((tag) => (
        <Chip
          key={tag}
          emoji={TAG_EMOJI[tag]}
          label={tDynamic(`tag.${tag}`)}
          selected
          removable
          accessibilityLabel={t('filters.removeFilter', { name: tDynamic(`tag.${tag}`) })}
          onPress={() => setFilters({ ...filters, tags: filters.tags.filter((x) => x !== tag) })}
        />
      ))}
      {filters.maxMinutes ? (
        <Chip
          label={`≤ ${filters.maxMinutes}`}
          selected
          removable
          onPress={() => setFilters({ ...filters, maxMinutes: null })}
        />
      ) : null}
      {filters.mealType ? (
        <Chip
          label={tDynamic(`meal.${filters.mealType}`)}
          selected
          removable
          onPress={() => setFilters({ ...filters, mealType: null })}
        />
      ) : null}
      {filters.status !== 'all' ? (
        <Chip
          label={tDynamic(`filters.status.${filters.status}`)}
          selected
          removable
          onPress={() => setFilters({ ...filters, status: 'all' })}
        />
      ) : null}
    </View>
  );

  let body;
  if (status === 'loading') body = <SkeletonList count={5} height={112} />;
  else if (status === 'error') body = <ErrorBanner message={t('error.load')} onRetry={reload} />;
  else if (recipes.length === 0)
    body = (
      <EmptyState
        title={t('recipes.empty')}
        actionLabel={t('recipes.add')}
        onAction={() => router.push('/recipe/edit')}
      />
    );
  else if (results.length === 0)
    body = (
      <EmptyState
        icon="search-outline"
        title={filters.query ? t('recipes.noResultsFor', { q: filters.query }) : t('recipes.noResults')}
        actionLabel={t('recipes.clearFilters')}
        onAction={() => setFilters(NO_FILTERS)}
      />
    );
  else
    body = (
      <>
        {drafts > 0 && filters.status !== 'incomplete' ? (
          <Pressable
            onPress={() => setFilters({ ...filters, status: 'incomplete' })}
            accessibilityRole="button"
            style={[styles.draftCard, { backgroundColor: c.warningBg, borderColor: c.warning }]}
          >
            <AppText variant="bodyStrong" color={c.warning}>
              {t('recipes.draftsCard', { n: drafts })}
            </AppText>
          </Pressable>
        ) : null}
        {results.map((r) => (
          <RecipeCard
            key={r.id}
            recipe={r}
            matchedIngredient={matchingIngredient(r, filters.query)}
            onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.id } })}
            onToggleFavorite={() => void toggleFavorite(r.id)}
          />
        ))}
      </>
    );

  return (
    <Screen
      header={
        <View style={styles.header}>
          <AppText variant="title" accessibilityRole="header">
            {t('recipes.title')}
          </AppText>
          <AppText muted>{t('recipes.count', { n: recipes.length })}</AppText>
          {count > 0 ? chips : null}
        </View>
      }
      footer={
        <View style={styles.searchBar}>
          <TextInput
            value={filters.query}
            onChangeText={(query) => setFilters({ ...filters, query })}
            placeholder={t('recipes.search')}
            placeholderTextColor={c.textMuted}
            accessibilityLabel={t('recipes.search')}
            returnKeyType="search"
            style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.borderStrong }]}
          />
          <Button
            label={count > 0 ? t('filters.withCount', { n: count }) : t('filters.button')}
            variant="secondary"
            height={48}
            onPress={() => setSheet(true)}
          />
        </View>
      }
    >
      {body}
      <FiltersSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        filters={filters}
        onChange={setFilters}
        resultCount={results.length}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: space.md, paddingBottom: space.sm, gap: 2 },
  activeChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  draftCard: { borderWidth: 1, borderRadius: radius.card, padding: space.md, marginBottom: space.md, minHeight: 56, justifyContent: 'center' },
  searchBar: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    fontSize: 17,
  },
});
