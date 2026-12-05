import { describe, expect, it } from 'vitest';
import { EMPTY_PROFILE, emptyRecipeInput } from '@/features/recipes/types';
import { recipeToRpc, rowToProfile, rowToRecipe, weekStartOf } from './mappers';

describe('mappers Supabase', () => {
  it('rowToRecipe ordena hijos y filtra claves desconocidas', () => {
    const r = rowToRecipe({
      id: 'u1',
      title: 'Salmón',
      status: 'raro',
      meal_types: ['dinner', 'nada'],
      tags: ['quick', 'otra'],
      time_minutes: 20,
      time_note: null,
      seed_no: 5,
      favorite: true,
      recipe_ingredients: [
        { position: 1, raw: 'b', name: 'b', optional: true },
        { position: 0, raw: 'a', name: '', group_name: 'Relleno' },
      ],
      recipe_steps: [
        { position: 1, text: 'dos', added_by_ai: true },
        { position: 0, text: 'uno' },
      ],
    });
    expect(r.status).toBe('own');
    expect(r.mealTypes).toEqual(['dinner']);
    expect(r.tags).toEqual(['quick']);
    expect(r.timeNote).toBe('');
    expect(r.ingredients.map((i) => i.raw)).toEqual(['a', 'b']);
    expect(r.ingredients[0]).toMatchObject({ name: 'a', groupName: 'Relleno' });
    expect(r.steps).toEqual([{ text: 'uno' }, { text: 'dos', addedByAi: true }]);
    expect(r.favorite).toBe(true);
  });

  it('recipeToRpc usa claves snake_case y omite id al crear', () => {
    const input = { ...emptyRecipeInput(), title: 'X', ingredients: [{ raw: '1 limón', name: '' }], steps: [{ text: 'p' }] };
    const rpc = recipeToRpc(input);
    expect('id' in rpc).toBe(false);
    expect('favorite' in rpc).toBe(false);
    expect(rpc.meal_types).toEqual([]);
    expect(rpc.ingredients).toEqual([
      { group_name: null, raw: '1 limón', name: '1 limón', optional: false, added_by_ai: false },
    ]);
    expect(recipeToRpc({ ...input, id: 'abc', favorite: true })).toMatchObject({ id: 'abc', favorite: true });
  });

  it('weekStartOf devuelve el lunes', () => {
    expect(weekStartOf('2026-12-06')).toBe('2026-11-30'); // domingo
    expect(weekStartOf('2026-12-07')).toBe('2026-12-07'); // lunes
  });

  it('rowToProfile mapea y respeta la base', () => {
    expect(rowToProfile(null, EMPTY_PROFILE)).toBe(EMPTY_PROFILE);
    expect(rowToProfile({ active_goals: ['training', 'x'], training_days: [1, 3], allergies: ['gluten'] }, EMPTY_PROFILE)).toEqual({
      ...EMPTY_PROFILE,
      goals: ['training'],
      trainingDays: [1, 3],
      allergies: ['gluten'],
    });
  });
});
