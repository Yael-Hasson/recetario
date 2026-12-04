import type { MealType } from '@/config/mealTypes';
import { isDraftStatus, type RecipeStatus } from '@/config/statuses';
import type { Tag } from '@/config/tags';
import { normalize } from '@/lib/text';
import type { Recipe } from './types';

export type StatusFilter = 'all' | 'complete' | 'incomplete' | 'web';
export type TimeFilter = 15 | 30 | 60 | null;

export type RecipeFilters = {
  query: string;
  tags: Tag[];
  maxMinutes: TimeFilter;
  mealType: MealType | null;
  status: StatusFilter;
};

export const NO_FILTERS: RecipeFilters = { query: '', tags: [], maxMinutes: null, mealType: null, status: 'all' };

export function activeFilterCount(f: RecipeFilters): number {
  return f.tags.length + (f.maxMinutes ? 1 : 0) + (f.mealType ? 1 : 0) + (f.status !== 'all' ? 1 : 0);
}

function matchesStatus(status: RecipeStatus, filter: StatusFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'complete':
      return status === 'own' || status === 'completed';
    case 'incomplete':
      return isDraftStatus(status);
    case 'web':
      return status === 'web';
  }
}

/** Ingrediente que coincide con la búsqueda (para mostrar "con garbanzos"). */
export function matchingIngredient(recipe: Recipe, query: string): string | null {
  const q = normalize(query);
  if (!q) return null;
  const hit = recipe.ingredients.find((i) => normalize(`${i.name} ${i.raw}`).includes(q));
  return hit ? hit.name : null;
}

export function filterRecipes(recipes: Recipe[], f: RecipeFilters): Recipe[] {
  const q = normalize(f.query);
  return recipes
    .filter((r) => {
      if (f.tags.some((tag) => !r.tags.includes(tag))) return false;
      if (f.maxMinutes && (r.timeMinutes === null || r.timeMinutes > f.maxMinutes)) return false;
      if (f.mealType && !r.mealTypes.includes(f.mealType)) return false;
      if (!matchesStatus(r.status, f.status)) return false;
      if (!q) return true;
      return (
        normalize(r.title).includes(q) ||
        normalize(r.notes).includes(q) ||
        r.ingredients.some((i) => normalize(`${i.name} ${i.raw}`).includes(q))
      );
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'es'));
}
