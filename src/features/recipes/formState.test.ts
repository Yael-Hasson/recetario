import { describe, expect, it } from 'vitest';
import { emptyForm, formFromRecipe, formToInput, missingParts, setRaw } from './formState';
import { emptyRecipeInput, type Recipe } from './types';

const recipe = (over: Partial<Recipe> = {}): Recipe => ({
  ...emptyRecipeInput(),
  id: 'a',
  title: 'T',
  favorite: true,
  createdAt: '',
  updatedAt: '',
  ...over,
});

describe('formState', () => {
  it('detecta lo que falta', () => {
    expect(missingParts(emptyForm())).toEqual(['ingredients', 'steps', 'time']);
  });

  it('nueva receta completa -> own, incompleta -> draft', () => {
    expect(formToInput({ ...emptyForm(), title: 'x' }).status).toBe('own');
    expect(formToInput({ ...emptyForm(), title: 'x', complete: false }).status).toBe('draft');
  });

  it('al completar un borrador pasa a completed y conserva favorito/id', () => {
    const r = recipe({ status: 'draft' });
    const input = formToInput({ ...formFromRecipe(r), complete: true }, r);
    expect(input.status).toBe('completed');
    expect(input.id).toBe('a');
    expect(input.favorite).toBe(true);
  });

  it('sin cambiar el interruptor mantiene el estado (web)', () => {
    const r = recipe({ status: 'web' });
    expect(formToInput(formFromRecipe(r), r).status).toBe('web');
  });

  it('sugiere el nombre del ingrediente mientras no se edite a mano', () => {
    const row = setRaw({ raw: '', name: '', groupName: '', optional: false, addedByAi: false }, '400 g garbanzos');
    expect(row.name).toBe('garbanzos');
    expect(setRaw({ ...row, name: 'legumbre' }, '300 g garbanzos').name).toBe('legumbre');
  });

  it('descarta filas vacías al guardar', () => {
    const f = { ...emptyForm(), title: 'x', ingredients: [{ raw: ' ', name: '', groupName: '', optional: false, addedByAi: false }] };
    expect(formToInput(f).ingredients).toEqual([]);
  });
});
