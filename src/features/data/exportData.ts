import { Platform, Share } from 'react-native';
import type { Recipe } from '@/features/recipes/types';
import { toISODate } from '@/lib/dates';

/** Copia de seguridad: descarga (web) o compartir (nativo) de todas las recetas en JSON. */
export async function exportRecipes(recipes: Recipe[]): Promise<void> {
  const json = JSON.stringify({ exportedAt: new Date().toISOString(), recipes }, null, 2);
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recetario-${toISODate(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ message: json });
}
