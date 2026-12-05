import { isGoal } from '@/config/goals';
import { isMealType, type MealType } from '@/config/mealTypes';
import { isStatus } from '@/config/statuses';
import { TAGS, type Tag } from '@/config/tags';
import { parseISODate, startOfWeek, toISODate } from '@/lib/dates';
import type { Ingredient, Profile, Recipe, RecipeInput, Step } from '@/features/recipes/types';

type Row = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const pos = (r: Row): number => (typeof r.position === 'number' ? r.position : 0);

/** Fila de `recipes` con `recipe_ingredients` y `recipe_steps` anidados -> Recipe. */
export function rowToRecipe(row: Row): Recipe {
  const ingredients = (Array.isArray(row.recipe_ingredients) ? (row.recipe_ingredients as Row[]) : [])
    .slice()
    .sort((a, b) => pos(a) - pos(b))
    .map((i): Ingredient => {
      const ing: Ingredient = { raw: str(i.raw), name: str(i.name) || str(i.raw) };
      if (i.group_name) ing.groupName = str(i.group_name);
      if (i.optional === true) ing.optional = true;
      if (i.added_by_ai === true) ing.addedByAi = true;
      return ing;
    });
  const steps = (Array.isArray(row.recipe_steps) ? (row.recipe_steps as Row[]) : [])
    .slice()
    .sort((a, b) => pos(a) - pos(b))
    .map((s): Step => (s.added_by_ai === true ? { text: str(s.text), addedByAi: true } : { text: str(s.text) }));
  const status = row.status;
  return {
    id: str(row.id),
    title: str(row.title),
    status: isStatus(status) ? status : 'own',
    mealTypes: strArr(row.meal_types).filter(isMealType) as MealType[],
    tags: strArr(row.tags).filter((t): t is Tag => (TAGS as readonly string[]).includes(t)),
    timeMinutes: typeof row.time_minutes === 'number' ? row.time_minutes : null,
    timeNote: str(row.time_note),
    servings: str(row.servings),
    sourceUrl: str(row.source_url),
    summary: str(row.summary),
    notes: str(row.notes),
    openQuestion: str(row.open_question),
    usesRecipeIds: strArr(row.uses_recipe_ids),
    seedNo: typeof row.seed_no === 'number' ? row.seed_no : null,
    favorite: row.favorite === true,
    ingredients,
    steps,
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
  };
}

/** RecipeInput -> argumento jsonb de la RPC `save_recipe`. */
export function recipeToRpc(input: RecipeInput): Record<string, unknown> {
  return {
    ...(input.id ? { id: input.id } : {}),
    title: input.title,
    status: input.status,
    meal_types: input.mealTypes,
    tags: input.tags,
    time_minutes: input.timeMinutes,
    time_note: input.timeNote,
    servings: input.servings,
    source_url: input.sourceUrl,
    summary: input.summary,
    notes: input.notes,
    open_question: input.openQuestion,
    uses_recipe_ids: input.usesRecipeIds,
    ...(input.favorite === undefined ? {} : { favorite: input.favorite }),
    ingredients: input.ingredients.map((i) => ({
      group_name: i.groupName ?? null,
      raw: i.raw,
      name: i.name || i.raw,
      optional: i.optional ?? false,
      added_by_ai: i.addedByAi ?? false,
    })),
    steps: input.steps.map((s) => ({ text: s.text, added_by_ai: s.addedByAi ?? false })),
  };
}

/** Lunes (YYYY-MM-DD) de la semana de un día YYYY-MM-DD. */
export function weekStartOf(day: string): string {
  return toISODate(startOfWeek(parseISODate(day)));
}

export function rowToProfile(row: Row | null, base: Profile): Profile {
  if (!row) return base;
  return {
    ...base,
    goals: strArr(row.active_goals).filter(isGoal),
    trainingDays: (Array.isArray(row.training_days) ? (row.training_days as unknown[]) : []).filter(
      (n): n is number => typeof n === 'number',
    ),
    allergies: strArr(row.allergies),
  };
}
