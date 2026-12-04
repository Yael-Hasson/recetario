import { describe, expect, it } from 'vitest';
import { emptyRecipeInput, type MenuEntry, type Recipe } from '@/features/recipes/types';
import { fillWeek } from './week';
import { startOfWeek, weekDates, toISODate } from '@/lib/dates';

const mk = (id: string): Recipe => ({
  ...emptyRecipeInput(),
  id,
  title: id,
  mealTypes: ['lunch', 'dinner'],
  favorite: false,
  createdAt: '',
  updatedAt: '',
});

describe('fillWeek', () => {
  const days = weekDates(startOfWeek(new Date(2026, 11, 2)));
  const base = { goals: [], trainingDays: [], cookLog: [], rng: () => 0.3 };

  it('no sobrescribe huecos ocupados y no repite recetas', () => {
    const recipes = Array.from({ length: 20 }, (_, i) => mk(`r${i}`));
    const existing: MenuEntry[] = [{ day: toISODate(days[0] as Date), slot: 'lunch', recipeId: 'r0' }];
    const added = fillWeek(recipes, existing, days, base);
    expect(added).toHaveLength(13);
    expect(added.some((e) => e.day === existing[0]?.day && e.slot === 'lunch')).toBe(false);
    expect(new Set([...added, ...existing].map((e) => e.recipeId)).size).toBe(14);
  });

  it('rellena lo posible si hay pocas recetas', () => {
    const added = fillWeek([mk('a'), mk('b')], [], days, base);
    expect(added).toHaveLength(2);
  });
});
