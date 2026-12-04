import { MEAL_SLOTS, type MealSlot } from '@/config/mealTypes';
import { toISODate } from '@/lib/dates';
import { recommend, type RecommendContext } from '@/features/recommend/recommend';
import type { MenuEntry, Recipe } from '@/features/recipes/types';

export function findEntry(entries: MenuEntry[], day: string, slot: MealSlot): MenuEntry | undefined {
  return entries.find((e) => e.day === day && e.slot === slot);
}

type BaseCtx = Omit<RecommendContext, 'now' | 'mealType' | 'excludeIds' | 'count'>;

/** Sugiere una receta para un hueco concreto, evitando repetir las ya planificadas. */
export function suggestForSlot(
  recipes: Recipe[],
  entries: MenuEntry[],
  day: Date,
  slot: MealSlot,
  base: BaseCtx,
  extraExclude: string[] = [],
) {
  const planned = entries.map((e) => e.recipeId);
  return recommend(recipes, {
    ...base,
    now: day,
    mealType: slot,
    excludeIds: [...planned, ...extraExclude],
    count: 1,
  })[0];
}

/** Rellena solo los huecos vacíos de la semana. Devuelve las entradas nuevas. */
export function fillWeek(recipes: Recipe[], entries: MenuEntry[], days: Date[], base: BaseCtx): MenuEntry[] {
  const added: MenuEntry[] = [];
  for (const day of days) {
    const iso = toISODate(day);
    for (const slot of MEAL_SLOTS) {
      if (findEntry([...entries, ...added], iso, slot)) continue;
      const pick = suggestForSlot(recipes, [...entries, ...added], day, slot, base);
      if (pick) added.push({ day: iso, slot, recipeId: pick.recipe.id });
    }
  }
  return added;
}
