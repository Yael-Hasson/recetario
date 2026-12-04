import { describe, expect, it } from 'vitest';
import { splitHighlights } from './highlight';

describe('splitHighlights', () => {
  it('resalta tiempos, gramos y temperaturas', () => {
    const parts = splitHighlights('Hornear a 200 °C unos 20 min con 50 g de queso.');
    expect(parts.filter((p) => p.strong).map((p) => p.text)).toEqual(['200 °C', '20 min', '50 g']);
    expect(parts.map((p) => p.text).join('')).toBe('Hornear a 200 °C unos 20 min con 50 g de queso.');
  });
  it('no resalta palabras que empiezan como una unidad', () => {
    expect(splitHighlights('Añadir 2 huevos').some((p) => p.strong)).toBe(false);
  });
  it('admite rangos', () => {
    expect(splitHighlights('cocinar 8-10 min').find((p) => p.strong)?.text).toBe('8-10 min');
  });
});
