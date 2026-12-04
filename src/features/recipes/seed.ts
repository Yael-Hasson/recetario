import { isMealType } from '@/config/mealTypes';
import { isStatus } from '@/config/statuses';
import { isTag } from '@/config/tags';
import type { Ingredient, Recipe, Step } from './types';

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const pick = (o: Raw, ...keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};

const byPosition = (a: unknown, b: unknown): number =>
  (isObj(a) && typeof a.position === 'number' ? a.position : 0) -
  (isObj(b) && typeof b.position === 'number' ? b.position : 0);

function toIngredient(v: unknown): Ingredient | null {
  if (typeof v === 'string') return v.trim() ? { raw: v, name: v } : null;
  if (!isObj(v)) return null;
  const raw = str(pick(v, 'raw', 'text'));
  const name = str(v.name) || raw;
  if (!raw && !name) return null;
  const groupName = str(pick(v, 'group_name', 'groupName'));
  return {
    raw: raw || name,
    name,
    ...(groupName ? { groupName } : {}),
    optional: pick(v, 'optional') === true,
    addedByAi: pick(v, 'added_by_ai', 'addedByAi') === true,
  };
}

function toStep(v: unknown): Step | null {
  if (typeof v === 'string') return v.trim() ? { text: v } : null;
  if (!isObj(v)) return null;
  const text = str(v.text);
  return text ? { text, addedByAi: pick(v, 'added_by_ai', 'addedByAi') === true } : null;
}

function toNumberOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Convierte un JSON semilla (array o `{ recipes: [...] }`, claves snake_case o
 * camelCase, como en el modelo de datos de la arquitectura) en recetas de la app.
 * Descarta entradas sin título y valores desconocidos.
 */
export function normalizeSeed(input: unknown): Recipe[] {
  const list = Array.isArray(input) ? input : isObj(input) && Array.isArray(input.recipes) ? input.recipes : [];
  const now = new Date().toISOString();
  const out: Recipe[] = [];
  list.forEach((item: unknown, index: number) => {
    if (!isObj(item)) return;
    const title = str(item.title).trim();
    if (!title) return;
    const seedNo = toNumberOrNull(pick(item, 'seed_no', 'seedNo'));
    const statusRaw = item.status;
    out.push({
      id: str(item.id) || `seed-${seedNo ?? index + 1}`,
      title,
      status: isStatus(statusRaw) ? statusRaw : 'own',
      mealTypes: ((pick(item, 'meal_types', 'mealTypes') as unknown[] | undefined) ?? []).filter(isMealType),
      tags: ((item.tags as unknown[] | undefined) ?? []).filter(isTag),
      timeMinutes: toNumberOrNull(pick(item, 'time_minutes', 'timeMinutes')),
      timeNote: str(pick(item, 'time_note', 'timeNote')),
      servings: str(item.servings),
      sourceUrl: str(pick(item, 'source_url', 'sourceUrl')),
      summary: str(item.summary),
      notes: str(item.notes),
      openQuestion: str(pick(item, 'open_question', 'openQuestion')),
      usesRecipeIds: [
        ...((pick(item, 'uses_recipe_ids', 'usesRecipeIds') as unknown[] | undefined) ?? []).filter(
          (x): x is string => typeof x === 'string',
        ),
        // El semilla referencia otras recetas por nº de recetario
        ...((pick(item, 'uses_seed_nos', 'usesSeedNos') as unknown[] | undefined) ?? [])
          .filter((x): x is number => typeof x === 'number')
          .map((n) => `seed-${n}`),
      ],
      seedNo,
      favorite: item.favorite === true,
      ingredients: [...((item.ingredients as unknown[] | undefined) ?? [])]
        .sort(byPosition)
        .map(toIngredient)
        .filter((x): x is Ingredient => x !== null),
      steps: [...((item.steps as unknown[] | undefined) ?? [])]
        .sort(byPosition)
        .map(toStep)
        .filter((x): x is Step => x !== null),
      createdAt: now,
      updatedAt: now,
    });
  });
  return out;
}
