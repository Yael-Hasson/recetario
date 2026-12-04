import { describe, expect, it } from 'vitest';
import { emptyRecipeInput, type CookLogEntry, type Recipe } from '@/features/recipes/types';
import { passesFilters, recommend, scoreRecipe, type RecommendContext } from './recommend';

let n = 0;
function recipe(over: Partial<Recipe> = {}): Recipe {
  n += 1;
  return {
    ...emptyRecipeInput(),
    id: `r${n}`,
    title: `Receta ${n}`,
    mealTypes: ['dinner'],
    favorite: false,
    createdAt: '',
    updatedAt: '',
    ...over,
  };
}

// 2026-12-02 es miércoles (entre semana)
const WED = new Date(2026, 11, 2, 20, 0);
const SAT = new Date(2026, 11, 5, 20, 0);

function ctx(over: Partial<RecommendContext> = {}): RecommendContext {
  return { now: WED, mealType: 'dinner', goals: [], trainingDays: [], cookLog: [], rng: () => 0.5, ...over };
}

describe('filtros duros', () => {
  it('respeta el momento (cena incluye brunch, excluye postres)', () => {
    expect(passesFilters(recipe({ mealTypes: ['brunch'] }), ctx())).toBe(true);
    expect(passesFilters(recipe({ mealTypes: ['dessert'] }), ctx())).toBe(false);
    expect(passesFilters(recipe({ mealTypes: ['lunch'] }), ctx())).toBe(false);
    expect(passesFilters(recipe({ mealTypes: ['lunch'] }), ctx({ mealType: 'lunch' }))).toBe(true);
  });

  it('excluye ids, tiempo máximo, enferma y alergias', () => {
    const r = recipe({ timeMinutes: 40, tags: ['sick'], ingredients: [{ raw: '200 g gambas', name: 'gambas' }] });
    expect(passesFilters(r, ctx({ excludeIds: [r.id] }))).toBe(false);
    expect(passesFilters(r, ctx({ maxMinutes: 30 }))).toBe(false);
    expect(passesFilters(r, ctx({ maxMinutes: 45 }))).toBe(true);
    expect(passesFilters(recipe(), ctx({ sick: true }))).toBe(false);
    expect(passesFilters(r, ctx({ sick: true }))).toBe(true);
    expect(passesFilters(r, ctx({ allergies: ['Gambas'] }))).toBe(false);
  });

  it('descarta esperas largas salvo batch', () => {
    expect(passesFilters(recipe({ timeNote: '+ 1 día escurrir' }), ctx())).toBe(false);
    expect(passesFilters(recipe({ timeNote: '+ 1 día escurrir', tags: ['batch'] }), ctx())).toBe(true);
    expect(passesFilters(recipe({ timeNote: 'con levado' }), ctx())).toBe(true);
  });
});

describe('puntuación', () => {
  it('suma objetivos y rápida entre semana', () => {
    const r = recipe({ tags: ['training', 'quick'] });
    expect(scoreRecipe(r, ctx({ goals: ['training'] })).score).toBe(3 + 2 + 1);
    expect(scoreRecipe(r, ctx({ goals: ['training'], now: SAT })).score).toBe(3 + 1);
  });

  it('half_marathon: entreno en día de entreno, dieta en descanso', () => {
    const t = recipe({ tags: ['training'] });
    const d = recipe({ tags: ['diet'] });
    const base = { goals: ['half_marathon' as const], trainingDays: [3] };
    expect(scoreRecipe(t, ctx(base)).reasons.map((x) => x.key)).toContain('trainingDay');
    expect(scoreRecipe(d, ctx(base)).reasons.map((x) => x.key)).not.toContain('restDayLight');
    expect(scoreRecipe(d, ctx({ ...base, trainingDays: [1] })).reasons.map((x) => x.key)).toContain('restDayLight');
  });

  it('penaliza lo cocinado hace poco, borradores, y premia favoritas', () => {
    const r = recipe();
    const log = (days: number): CookLogEntry[] => [
      { id: 'l', recipeId: r.id, cookedOn: `2026-11-${String(32 - days).padStart(2, '0')}` },
    ];
    // 2026-12-02 menos 3 días = 2026-11-29
    expect(scoreRecipe(r, ctx({ cookLog: log(3) })).score).toBe(-4);
    expect(scoreRecipe(r, ctx({ cookLog: [] })).score).toBe(1);
    expect(scoreRecipe(recipe({ status: 'draft' }), ctx()).score).toBe(1 - 2);
    expect(scoreRecipe(recipe({ favorite: true }), ctx()).score).toBe(1 + 2);
  });
});

describe('recommend', () => {
  const pool = Array.from({ length: 8 }, () => recipe({ tags: ['quick'] }));

  it('devuelve el número pedido sin repetir', () => {
    const out = recommend(pool, ctx({ count: 3 }));
    expect(out).toHaveLength(3);
    expect(new Set(out.map((p) => p.recipe.id)).size).toBe(3);
  });

  it('nunca repite lo excluido ("otra propuesta")', () => {
    const first = recommend(pool, ctx({ count: 3 }));
    const exclude = first.map((p) => p.recipe.id);
    const next = recommend(pool, ctx({ count: 3, excludeIds: exclude }));
    next.forEach((p) => expect(exclude).not.toContain(p.recipe.id));
  });

  it('devuelve lista vacía si se agotan', () => {
    expect(recommend(pool, ctx({ excludeIds: pool.map((p) => p.id) }))).toEqual([]);
  });

  it('con rng bajo prioriza las mejor puntuadas', () => {
    const best = recipe({ tags: ['quick', 'diet'], favorite: true });
    const out = recommend([...pool, best], ctx({ count: 1, rng: () => 0 }));
    expect(out[0]?.recipe.id).toBe(best.id);
  });
});
