import { describe, expect, it } from 'vitest';
import { filterRecipes, NO_FILTERS, matchingIngredient } from './filter';
import { emptyRecipeInput, type Recipe } from './types';

const base = (over: Partial<Recipe>): Recipe => ({
  ...emptyRecipeInput(),
  id: over.title ?? 'x',
  title: 'x',
  favorite: false,
  createdAt: '',
  updatedAt: '',
  ...over,
});

const recipes = [
  base({ title: 'Salmón', tags: ['quick', 'diet'], timeMinutes: 25, mealTypes: ['dinner'], ingredients: [{ raw: 'salmón', name: 'salmón' }] }),
  base({ title: 'Cocido', tags: ['batch'], timeMinutes: 180, mealTypes: ['lunch'], status: 'draft', ingredients: [{ raw: '400 g garbanzos', name: 'garbanzos' }] }),
  base({ title: 'Tarta web', status: 'web', mealTypes: ['dessert'], timeMinutes: null }),
];

describe('filterRecipes', () => {
  it('sin filtros devuelve todo ordenado', () => {
    expect(filterRecipes(recipes, NO_FILTERS).map((r) => r.title)).toEqual(['Cocido', 'Salmón', 'Tarta web']);
  });
  it('busca sin tildes ni mayúsculas en título e ingredientes', () => {
    expect(filterRecipes(recipes, { ...NO_FILTERS, query: 'SALMON' })).toHaveLength(1);
    expect(filterRecipes(recipes, { ...NO_FILTERS, query: 'garbanzo' })[0]?.title).toBe('Cocido');
    expect(matchingIngredient(recipes[1] as Recipe, 'garbanzo')).toBe('garbanzos');
  });
  it('etiquetas exigen todas', () => {
    expect(filterRecipes(recipes, { ...NO_FILTERS, tags: ['quick', 'diet'] })).toHaveLength(1);
    expect(filterRecipes(recipes, { ...NO_FILTERS, tags: ['quick', 'batch'] })).toHaveLength(0);
  });
  it('tiempo, momento y estado', () => {
    expect(filterRecipes(recipes, { ...NO_FILTERS, maxMinutes: 30 }).map((r) => r.title)).toEqual(['Salmón']);
    expect(filterRecipes(recipes, { ...NO_FILTERS, mealType: 'lunch' }).map((r) => r.title)).toEqual(['Cocido']);
    expect(filterRecipes(recipes, { ...NO_FILTERS, status: 'incomplete' }).map((r) => r.title)).toEqual(['Cocido']);
    expect(filterRecipes(recipes, { ...NO_FILTERS, status: 'web' }).map((r) => r.title)).toEqual(['Tarta web']);
  });
});
