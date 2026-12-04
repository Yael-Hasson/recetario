import type { Goal } from '@/config/goals';
import { SLOT_MEAL_TYPES, type MealSlot } from '@/config/mealTypes';
import { SCORING } from '@/config/scoring';
import { isDraftStatus } from '@/config/statuses';
import { daysBetween, isoWeekday, parseISODate } from '@/lib/dates';
import { normalize } from '@/lib/text';
import type { CookLogEntry, Recipe } from '@/features/recipes/types';

export type ReasonKey =
  | 'trainingDay'
  | 'training'
  | 'light'
  | 'restDayLight'
  | 'quick'
  | 'neverCooked'
  | 'cookedRecently'
  | 'notCookedFor'
  | 'favorite'
  | 'incomplete'
  | 'longTime'
  | 'minutes';

export type Reason = {
  key: ReasonKey;
  points: number;
  params?: Record<string, string | number>;
};

export type Proposal = {
  recipe: Recipe;
  score: number;
  reasons: Reason[];
};

export type RecommendContext = {
  now: Date;
  mealType: MealSlot;
  goals: Goal[];
  /** 1 = lunes ... 7 = domingo */
  trainingDays: number[];
  allergies?: string[];
  maxMinutes?: number | null;
  sick?: boolean;
  excludeIds?: string[];
  cookLog: CookLogEntry[];
  /** Cuántas propuestas devolver (por defecto 3). */
  count?: number;
  /** Fuente de azar inyectable (tests). */
  rng?: () => number;
};

const LONG_WAIT = /\b(d[ií]as?|mes(?:es)?|semanas?)\b/i;

function lastCookedDays(recipeId: string, log: CookLogEntry[], now: Date): number | null {
  let best: number | null = null;
  for (const entry of log) {
    if (entry.recipeId !== recipeId) continue;
    const days = daysBetween(parseISODate(entry.cookedOn), now);
    if (best === null || days < best) best = days;
  }
  return best;
}

function containsAllergen(recipe: Recipe, allergies: string[]): boolean {
  const terms = allergies.map(normalize).filter(Boolean);
  if (terms.length === 0) return false;
  return recipe.ingredients.some((ing) => {
    const text = normalize(`${ing.name} ${ing.raw}`);
    return terms.some((term) => text.includes(term));
  });
}

/** Filtros duros: descartan la receta para este contexto. */
export function passesFilters(recipe: Recipe, ctx: RecommendContext): boolean {
  if (!recipe.mealTypes.some((m) => SLOT_MEAL_TYPES[ctx.mealType].includes(m))) return false;
  if (ctx.excludeIds?.includes(recipe.id)) return false;
  if (ctx.maxMinutes != null && recipe.timeMinutes != null && recipe.timeMinutes > ctx.maxMinutes) return false;
  if (LONG_WAIT.test(recipe.timeNote) && !recipe.tags.includes('batch')) return false;
  if (ctx.sick && !recipe.tags.includes('sick')) return false;
  if (ctx.allergies && containsAllergen(recipe, ctx.allergies)) return false;
  return true;
}

/** Puntuación con las señales que luego se muestran como "por qué". */
export function scoreRecipe(recipe: Recipe, ctx: RecommendContext): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  const add = (key: ReasonKey, points: number, params?: Reason['params']) =>
    reasons.push({ key, points, ...(params ? { params } : {}) });

  const weekday = isoWeekday(ctx.now);
  const isTrainingDay = ctx.trainingDays.includes(weekday);
  const hasTag = (tag: Recipe['tags'][number]) => recipe.tags.includes(tag);
  const minutes = recipe.timeMinutes;

  if (ctx.goals.includes('training') && hasTag('training')) add('training', SCORING.goalTraining);
  if (ctx.goals.includes('lose_fat')) {
    if (hasTag('diet')) add('light', SCORING.goalLoseFat);
    if (minutes != null && minutes > SCORING.loseFatLongMinutes) add('longTime', SCORING.loseFatLongPenalty);
  }
  if (ctx.goals.includes('half_marathon')) {
    if (isTrainingDay && hasTag('training')) add('trainingDay', SCORING.halfMarathonTrainingDay);
    if (!isTrainingDay && hasTag('diet')) add('restDayLight', SCORING.halfMarathonRestDayLight);
  }
  if (weekday <= 5 && hasTag('quick')) add('quick', SCORING.quickWeekday);
  if (weekday <= 5 && minutes != null && minutes > SCORING.weekdayVeryLongMinutes && !hasTag('batch')) {
    add('longTime', SCORING.weekdayVeryLongPenalty);
  }

  const since = lastCookedDays(recipe.id, ctx.cookLog, ctx.now);
  if (since === null) add('neverCooked', SCORING.neverCooked);
  else if (since <= 7) add('cookedRecently', SCORING.cookedWithin7Days, { days: since });
  else if (since <= 14) add('cookedRecently', SCORING.cookedWithin14Days, { days: since });
  else add('notCookedFor', 0, { days: since });

  if (recipe.favorite) add('favorite', SCORING.favorite);
  if (isDraftStatus(recipe.status)) add('incomplete', SCORING.draft);
  if (minutes != null && reasons.every((r) => r.key !== 'quick')) add('minutes', 0, { minutes });

  return { score: reasons.reduce((sum, r) => sum + r.points, 0), reasons };
}

/** Muestreo ponderado sin reemplazo. */
function weightedSample<T>(items: { item: T; weight: number }[], n: number, rng: () => number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length > 0) {
    const total = pool.reduce((s, p) => s + p.weight, 0);
    let r = rng() * total;
    let idx = pool.findIndex((p) => {
      r -= p.weight;
      return r < 0;
    });
    if (idx < 0) idx = pool.length - 1;
    const [picked] = pool.splice(idx, 1);
    if (picked) out.push(picked.item);
  }
  return out;
}

/**
 * Recomendador puro: filtros duros -> puntuación -> sorteo ponderado entre las
 * mejores. Devuelve como máximo `count` propuestas (puede ser una lista vacía).
 */
export function recommend(recipes: Recipe[], ctx: RecommendContext): Proposal[] {
  const rng = ctx.rng ?? Math.random;
  const count = ctx.count ?? 3;
  const scored: Proposal[] = recipes
    .filter((r) => passesFilters(r, ctx))
    .map((recipe) => ({ recipe, ...scoreRecipe(recipe, ctx) }))
    .sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title));

  const pool = scored.slice(0, Math.max(SCORING.poolSize, count));
  const weighted = pool.map((p) => ({ item: p, weight: Math.max(p.score, 0) + SCORING.sampleFloor }));
  return weightedSample(weighted, count, rng);
}
