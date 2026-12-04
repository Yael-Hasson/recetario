import { describe, expect, it } from 'vitest';
import { guessIngredientName, splitLines } from './ingredients';

describe('guessIngredientName', () => {
  it('quita cantidad, unidad y "de"', () => {
    expect(guessIngredientName('400 g garbanzos cocidos (reservar líquido)')).toBe('garbanzos cocidos');
    expect(guessIngredientName('2 cucharadas de tahini')).toBe('tahini');
    expect(guessIngredientName('50 g de queso rallado')).toBe('queso rallado');
    expect(guessIngredientName('sal')).toBe('sal');
    expect(guessIngredientName('2 calabacines')).toBe('calabacines');
  });
});

describe('splitLines', () => {
  it('separa líneas y quita viñetas', () => {
    expect(splitLines('- 2 huevos\n\n* sal\n3) harina')).toEqual(['2 huevos', 'sal', 'harina']);
  });
});
