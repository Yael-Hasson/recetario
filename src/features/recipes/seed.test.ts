import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import minimal from './seed-minimo.json';
import { normalizeSeed } from './seed';

describe('normalizeSeed', () => {
  it('acepta el fichero mínimo (array) y rellena valores por defecto', () => {
    const recipes = normalizeSeed(minimal);
    expect(recipes).toHaveLength(3);
    expect(recipes[0]?.id).toBe('seed-1');
    expect(recipes[2]?.status).toBe('draft');
    expect(recipes[1]?.steps[0]?.addedByAi).toBe(true);
  });

  it('acepta { recipes } con nulos, posiciones y uses_seed_nos', () => {
    const [r] = normalizeSeed({
      recipes: [
        {
          seed_no: 3,
          title: 'Salmón',
          status: 'raro',
          meal_types: ['dinner', 'nada'],
          tags: ['quick', 'otra'],
          time_note: null,
          uses_seed_nos: [23],
          ingredients: [
            { position: 1, raw: 'b', name: 'b', group_name: null },
            { position: 0, raw: 'a', name: 'a', group_name: 'Relleno' },
          ],
          steps: [
            { position: 1, text: 'dos' },
            { position: 0, text: 'uno' },
          ],
        },
      ],
    });
    expect(r?.status).toBe('own');
    expect(r?.mealTypes).toEqual(['dinner']);
    expect(r?.tags).toEqual(['quick']);
    expect(r?.timeNote).toBe('');
    expect(r?.usesRecipeIds).toEqual(['seed-23']);
    expect(r?.ingredients.map((i) => i.raw)).toEqual(['a', 'b']);
    expect(r?.ingredients[0]?.groupName).toBe('Relleno');
    expect(r?.steps.map((s) => s.text)).toEqual(['uno', 'dos']);
  });

  it('descarta entradas sin título o inválidas', () => {
    expect(normalizeSeed([{ title: '  ' }, null, 'x'])).toEqual([]);
    expect(normalizeSeed(undefined)).toEqual([]);
  });
});

describe('semilla completa (si existe data/recetas-semilla.json)', () => {
  const file = resolve(process.cwd(), 'data/recetas-semilla.json');
  it.skipIf(!existsSync(file))('se normaliza sin perder recetas y enlaza "usa"', () => {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { recipes: unknown[] };
    const recipes = normalizeSeed(raw);
    expect(recipes).toHaveLength(raw.recipes.length);
    const ids = new Set(recipes.map((r) => r.id));
    expect(ids.size).toBe(recipes.length);
    recipes.flatMap((r) => r.usesRecipeIds).forEach((id) => expect(ids.has(id)).toBe(true));
    expect(recipes.every((r) => r.title.length > 0)).toBe(true);
  });
});
