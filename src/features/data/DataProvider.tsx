import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MealSlot } from '@/config/mealTypes';
import { toISODate } from '@/lib/dates';
import {
  EMPTY_PROFILE,
  type CookLogEntry,
  type MenuEntry,
  type Profile,
  type Recipe,
  type RecipeInput,
} from '@/features/recipes/types';
import { repositories } from './repositories';

type Status = 'loading' | 'ready' | 'error';

type DataContextValue = {
  status: Status;
  reload: () => Promise<void>;
  recipes: Recipe[];
  cookLog: CookLogEntry[];
  menu: MenuEntry[];
  profile: Profile;
  getRecipe: (id: string) => Recipe | undefined;
  saveRecipe: (input: RecipeInput) => Promise<Recipe>;
  removeRecipe: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  addCookLog: (recipeId: string, rating?: number | null) => Promise<void>;
  setMenuEntry: (day: string, slot: MealSlot, recipeId: string | null) => Promise<void>;
  addMenuEntries: (entries: MenuEntry[]) => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  resetToSeed: () => Promise<void>;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [cookLog, setCookLog] = useState<CookLogEntry[]>([]);
  const [menu, setMenu] = useState<MenuEntry[]>([]);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);

  const load = useCallback(async () => {
    try {
      const [r, c, m, p] = await Promise.all([
        repositories.recipes.list(),
        repositories.cookLog.list(),
        repositories.menu.list(),
        repositories.profile.get(),
      ]);
      setRecipes(r);
      setCookLog(c);
      setMenu(m);
      setProfile(p);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  const reload = useCallback(async () => {
    setStatus('loading');
    await load();
  }, [load]);

  useEffect(() => {
    // Carga inicial desde el repositorio (sistema externo); los setState ocurren tras el await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const value = useMemo<DataContextValue>(
    () => ({
      status,
      reload,
      recipes,
      cookLog,
      menu,
      profile,
      getRecipe: (id) => recipes.find((r) => r.id === id),
      async saveRecipe(input) {
        const saved = await repositories.recipes.save(input);
        setRecipes((prev) =>
          prev.some((r) => r.id === saved.id) ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev],
        );
        return saved;
      },
      async removeRecipe(id) {
        await repositories.recipes.remove(id);
        setRecipes((prev) => prev.filter((r) => r.id !== id));
        setMenu((prev) => prev.filter((e) => e.recipeId !== id));
      },
      async toggleFavorite(id) {
        const current = recipes.find((r) => r.id === id);
        if (!current) return;
        const favorite = !current.favorite;
        setRecipes((prev) => prev.map((r) => (r.id === id ? { ...r, favorite } : r)));
        try {
          await repositories.recipes.setFavorite(id, favorite);
        } catch {
          setRecipes((prev) => prev.map((r) => (r.id === id ? { ...r, favorite: !favorite } : r)));
        }
      },
      async addCookLog(recipeId, rating) {
        const entry = await repositories.cookLog.add(recipeId, toISODate(new Date()), rating);
        setCookLog((prev) => [...prev, entry]);
      },
      async setMenuEntry(day, slot, recipeId) {
        await repositories.menu.set(day, slot, recipeId);
        setMenu((prev) => {
          const rest = prev.filter((e) => !(e.day === day && e.slot === slot));
          return recipeId ? [...rest, { day, slot, recipeId }] : rest;
        });
      },
      async addMenuEntries(entries) {
        for (const e of entries) await repositories.menu.set(e.day, e.slot, e.recipeId);
        setMenu((prev) => [
          ...prev.filter((p) => !entries.some((e) => e.day === p.day && e.slot === p.slot)),
          ...entries,
        ]);
      },
      async saveProfile(next) {
        const previous = profile;
        setProfile(next);
        try {
          await repositories.profile.save(next);
        } catch (e) {
          setProfile(previous);
          throw e;
        }
      },
      async resetToSeed() {
        setRecipes(await repositories.recipes.resetToSeed());
      },
    }),
    [status, reload, recipes, cookLog, menu, profile],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>');
  return ctx;
}
