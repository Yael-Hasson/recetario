import type { MealSlot } from '@/config/mealTypes';
import type { CookLogEntry, MenuEntry, Profile, Recipe, RecipeInput } from './types';

/**
 * Contrato de acceso a datos. Hoy lo implementa `localRepository` (AsyncStorage /
 * localStorage). El adaptador Supabase implementará esta misma interfaz.
 */
export interface RecipeRepository {
  list(): Promise<Recipe[]>;
  get(id: string): Promise<Recipe | null>;
  /** Crea (sin id) o actualiza (con id). Devuelve la receta guardada. */
  save(input: RecipeInput): Promise<Recipe>;
  remove(id: string): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  /** Vuelve a cargar las recetas semilla (descarta los cambios locales). */
  resetToSeed(): Promise<Recipe[]>;
}

export interface CookLogRepository {
  list(): Promise<CookLogEntry[]>;
  add(recipeId: string, cookedOn: string, rating?: number | null): Promise<CookLogEntry>;
}

export interface MenuRepository {
  list(): Promise<MenuEntry[]>;
  /** `recipeId = null` vacía el hueco. */
  set(day: string, slot: MealSlot, recipeId: string | null): Promise<void>;
}

export interface ProfileRepository {
  get(): Promise<Profile>;
  save(profile: Profile): Promise<void>;
}

export interface Repositories {
  recipes: RecipeRepository;
  cookLog: CookLogRepository;
  menu: MenuRepository;
  profile: ProfileRepository;
}
