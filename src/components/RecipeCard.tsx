import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { tDynamic, t } from '@/i18n';
import type { Recipe } from '@/features/recipes/types';
import { radius, space, useColors } from '@/theme';
import { AppText } from './AppText';
import { TagChip } from './Chip';
import { StatusBadge } from './StatusBadge';

export function formatMinutes(min: number | null): string {
  if (min === null) return '';
  if (min < 60) return t('time.minutes', { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? t('time.hours', { h }) : t('time.hoursMinutes', { h, m });
}

type Props = {
  recipe: Recipe;
  onPress: () => void;
  onToggleFavorite?: () => void;
  /** Ingrediente que coincide con la búsqueda ("con garbanzos"). */
  matchedIngredient?: string | null;
};

/** Tarjeta de lista de recetas (toda la tarjeta es táctil, alto mínimo 72). */
export function RecipeCard({ recipe, onPress, onToggleFavorite, matchedIngredient }: Props) {
  const c = useColors();
  const meal = recipe.mealTypes.map((m) => tDynamic(`meal.${m}`)).join(' / ');
  const time = formatMinutes(recipe.timeMinutes);
  const meta = [time, meal].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${recipe.title}. ${meta}`}
        onPress={onPress}
        style={styles.main}
      >
        <AppText variant="bodyStrong" numberOfLines={2}>
          {recipe.title}
        </AppText>
        {meta ? (
          <AppText variant="secondary" muted>
            {meta}
          </AppText>
        ) : null}
        {matchedIngredient ? (
          <AppText variant="secondary" muted>
            {t('recipes.withIngredient', { name: matchedIngredient })}
          </AppText>
        ) : null}
        <View style={styles.chips}>
          {recipe.tags.map((tag) => (
            <TagChip key={tag} tag={tag} />
          ))}
          <StatusBadge status={recipe.status} />
        </View>
      </Pressable>
      {onToggleFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recipe.favorite ? t('recipe.unfavorite') : t('recipe.favorite')}
          accessibilityState={{ selected: recipe.favorite }}
          onPress={onToggleFavorite}
          style={styles.star}
        >
          <Ionicons name={recipe.favorite ? 'star' : 'star-outline'} size={26} color={recipe.favorite ? c.primary : c.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: radius.card,
    marginBottom: space.md,
    minHeight: 72,
  },
  main: { flex: 1, padding: space.md, gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 4 },
  star: { width: 56, alignItems: 'center', justifyContent: 'center' },
});
