import { Platform } from 'react-native';
import minimal from './seed-minimo.json';
import { normalizeSeed } from './seed';
import { publicAsset } from '@/lib/baseUrl';
import type { Recipe } from './types';

export type SeedResult = { recipes: Recipe[]; source: 'full' | 'minimal' };

/**
 * Carga las recetas semilla. En web intenta `/recetas-semilla.json` (copia de
 * data/recetas-semilla.json mediante `npm run seed:sync`); si no existe o no es
 * válida, usa el fichero mínimo incluido en el bundle (3 recetas de ejemplo).
 */
export async function loadSeed(): Promise<SeedResult> {
  if (Platform.OS === 'web' && typeof fetch === 'function') {
    try {
      const res = await fetch(publicAsset('recetas-semilla.json'), { cache: 'no-cache' });
      if (res.ok) {
        const recipes = normalizeSeed(await res.json());
        if (recipes.length > 0) return { recipes, source: 'full' };
      }
    } catch {
      // sin semilla completa: se usa la mínima
    }
  }
  return { recipes: normalizeSeed(minimal), source: 'minimal' };
}
