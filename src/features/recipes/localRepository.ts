import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MealSlot } from '@/config/mealTypes';
import { uid } from '@/lib/text';
import type { Repositories } from './repository';
import { loadSeed } from './seedLoader';
import {
  EMPTY_PROFILE,
  type CookLogEntry,
  type MenuEntry,
  type Profile,
  type Recipe,
  type RecipeInput,
} from './types';

const KEYS = {
  recipes: 'recetario.recipes.v1',
  meta: 'recetario.meta.v1',
  cookLog: 'recetario.cooklog.v1',
  menu: 'recetario.menu.v1',
  profile: 'recetario.profile.v1',
} as const;

type Meta = { seedSource: 'full' | 'minimal'; dirty: boolean };

async function read<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function write(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

async function markDirty(): Promise<void> {
  const meta = await read<Meta | null>(KEYS.meta, null);
  if (meta && !meta.dirty) await write(KEYS.meta, { ...meta, dirty: true });
}

async function loadRecipes(): Promise<Recipe[]> {
  const stored = await read<Recipe[] | null>(KEYS.recipes, null);
  const meta = await read<Meta | null>(KEYS.meta, null);
  // Primera ejecución, o aún con la semilla mínima sin tocar y ya existe la completa.
  if (stored === null || (meta?.seedSource === 'minimal' && !meta.dirty)) {
    const seed = await loadSeed();
    if (stored === null || seed.source === 'full') {
      await write(KEYS.recipes, seed.recipes);
      await write(KEYS.meta, { seedSource: seed.source, dirty: false } satisfies Meta);
      return seed.recipes;
    }
  }
  return stored ?? [];
}

const recipes: Repositories['recipes'] = {
  list: loadRecipes,
  async get(id) {
    const all = await loadRecipes();
    return all.find((r) => r.id === id) ?? null;
  },
  async save(input: RecipeInput) {
    const all = await loadRecipes();
    const now = new Date().toISOString();
    const existing = input.id ? all.find((r) => r.id === input.id) : undefined;
    const saved: Recipe = {
      ...input,
      id: existing?.id ?? uid(),
      favorite: input.favorite ?? existing?.favorite ?? false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const next = existing ? all.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...all];
    await write(KEYS.recipes, next);
    await markDirty();
    return saved;
  },
  async remove(id) {
    const all = await loadRecipes();
    await write(
      KEYS.recipes,
      all.filter((r) => r.id !== id),
    );
    await markDirty();
  },
  async setFavorite(id, favorite) {
    const all = await loadRecipes();
    await write(
      KEYS.recipes,
      all.map((r) => (r.id === id ? { ...r, favorite } : r)),
    );
    await markDirty();
  },
  async resetToSeed() {
    const seed = await loadSeed();
    await write(KEYS.recipes, seed.recipes);
    await write(KEYS.meta, { seedSource: seed.source, dirty: false } satisfies Meta);
    return seed.recipes;
  },
};

const cookLog: Repositories['cookLog'] = {
  list: () => read<CookLogEntry[]>(KEYS.cookLog, []),
  async add(recipeId, cookedOn, rating = null) {
    const all = await read<CookLogEntry[]>(KEYS.cookLog, []);
    const entry: CookLogEntry = { id: uid(), recipeId, cookedOn, rating };
    await write(KEYS.cookLog, [...all, entry]);
    return entry;
  },
};

const menu: Repositories['menu'] = {
  list: () => read<MenuEntry[]>(KEYS.menu, []),
  async set(day: string, slot: MealSlot, recipeId: string | null) {
    const all = await read<MenuEntry[]>(KEYS.menu, []);
    const rest = all.filter((e) => !(e.day === day && e.slot === slot));
    await write(KEYS.menu, recipeId ? [...rest, { day, slot, recipeId }] : rest);
  },
};

const profile: Repositories['profile'] = {
  async get() {
    const stored = await read<Partial<Profile>>(KEYS.profile, {});
    return { ...EMPTY_PROFILE, ...stored };
  },
  save: (p: Profile) => write(KEYS.profile, p),
};

export const localRepository: Repositories = { recipes, cookLog, menu, profile };
