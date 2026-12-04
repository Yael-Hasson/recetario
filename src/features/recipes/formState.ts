import type { MealType } from '@/config/mealTypes';
import { isDraftStatus } from '@/config/statuses';
import type { Tag } from '@/config/tags';
import { guessIngredientName } from './ingredients';
import type { Recipe, RecipeInput } from './types';

export type IngredientRow = {
  raw: string;
  name: string;
  groupName: string;
  optional: boolean;
  addedByAi: boolean;
};

export type StepRow = { text: string; addedByAi: boolean };

export type FormState = {
  title: string;
  mealTypes: MealType[];
  tags: Tag[];
  timeMinutes: string;
  timeNote: string;
  servings: string;
  sourceUrl: string;
  summary: string;
  notes: string;
  openQuestion: string;
  complete: boolean;
  ingredients: IngredientRow[];
  steps: StepRow[];
};

export function emptyForm(): FormState {
  return {
    title: '',
    mealTypes: [],
    tags: [],
    timeMinutes: '',
    timeNote: '',
    servings: '',
    sourceUrl: '',
    summary: '',
    notes: '',
    openQuestion: '',
    complete: true,
    ingredients: [],
    steps: [],
  };
}

export function formFromRecipe(r: Recipe): FormState {
  return {
    title: r.title,
    mealTypes: r.mealTypes,
    tags: r.tags,
    timeMinutes: r.timeMinutes === null ? '' : String(r.timeMinutes),
    timeNote: r.timeNote,
    servings: r.servings,
    sourceUrl: r.sourceUrl,
    summary: r.summary,
    notes: r.notes,
    openQuestion: r.openQuestion,
    complete: !isDraftStatus(r.status),
    ingredients: r.ingredients.map((i) => ({
      raw: i.raw,
      name: i.name,
      groupName: i.groupName ?? '',
      optional: !!i.optional,
      addedByAi: !!i.addedByAi,
    })),
    steps: r.steps.map((s) => ({ text: s.text, addedByAi: !!s.addedByAi })),
  };
}

/** Qué le falta a la receta para considerarse completa. */
export function missingParts(f: FormState): ('ingredients' | 'steps' | 'time')[] {
  const missing: ('ingredients' | 'steps' | 'time')[] = [];
  if (!f.ingredients.some((i) => i.raw.trim())) missing.push('ingredients');
  if (!f.steps.some((s) => s.text.trim())) missing.push('steps');
  if (f.timeMinutes.trim() === '') missing.push('time');
  return missing;
}

export function parseMinutes(text: string): number | null {
  const n = Number.parseInt(text, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function setRaw(row: IngredientRow, raw: string): IngredientRow {
  const followsGuess = row.name === '' || row.name === guessIngredientName(row.raw);
  return { ...row, raw, name: followsGuess ? guessIngredientName(raw) : row.name };
}

/** Convierte el formulario en datos a guardar. `original` conserva el estado `web`/`own`. */
export function formToInput(f: FormState, original?: Recipe): RecipeInput {
  let status = original?.status ?? (f.complete ? 'own' : 'draft');
  if (original) {
    const wasComplete = !isDraftStatus(original.status);
    if (f.complete !== wasComplete) status = f.complete ? 'completed' : 'draft';
  }
  return {
    ...(original ? { id: original.id, favorite: original.favorite } : {}),
    title: f.title.trim(),
    status,
    mealTypes: f.mealTypes,
    tags: f.tags,
    timeMinutes: parseMinutes(f.timeMinutes),
    timeNote: f.timeNote.trim(),
    servings: f.servings.trim(),
    sourceUrl: f.sourceUrl.trim(),
    summary: f.summary.trim(),
    notes: f.notes.trim(),
    openQuestion: f.openQuestion.trim(),
    usesRecipeIds: original?.usesRecipeIds ?? [],
    seedNo: original?.seedNo ?? null,
    ingredients: f.ingredients
      .filter((i) => i.raw.trim())
      .map((i) => ({
        raw: i.raw.trim(),
        name: i.name.trim() || guessIngredientName(i.raw),
        ...(i.groupName.trim() ? { groupName: i.groupName.trim() } : {}),
        optional: i.optional,
        addedByAi: i.addedByAi,
      })),
    steps: f.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.trim(), addedByAi: s.addedByAi })),
  };
}
