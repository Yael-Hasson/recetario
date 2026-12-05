import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MealSlot } from '@/config/mealTypes';
import { getSupabase } from '@/lib/supabase';
import type {
  CookLogRepository,
  MenuRepository,
  ProfileRepository,
  RecipeRepository,
  Repositories,
} from '@/features/recipes/repository';
import {
  EMPTY_PROFILE,
  type CookLogEntry,
  type MenuEntry,
  type Profile,
  type Recipe,
  type RecipeInput,
} from '@/features/recipes/types';
import { rowToProfile, rowToRecipe, recipeToRpc, weekStartOf } from './mappers';

const RECIPE_SELECT = '*, recipe_ingredients(*), recipe_steps(*)';

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw res.error;
  return res.data;
}

function recipesRepo(db: () => SupabaseClient): RecipeRepository {
  const get = async (id: string): Promise<Recipe | null> => {
    const data = check(await db().from('recipes').select(RECIPE_SELECT).eq('id', id).maybeSingle());
    return data ? rowToRecipe(data as Record<string, unknown>) : null;
  };
  return {
    async list() {
      const data = check(await db().from('recipes').select(RECIPE_SELECT).order('updated_at', { ascending: false }));
      return (data as Record<string, unknown>[]).map(rowToRecipe);
    },
    get,
    async save(input: RecipeInput) {
      const id = check(await db().rpc('save_recipe', { recipe: recipeToRpc(input) })) as string;
      const saved = await get(id);
      if (!saved) throw new Error('recipe_not_found');
      return saved;
    },
    async remove(id) {
      check(await db().from('recipes').delete().eq('id', id));
    },
    async setFavorite(id, favorite) {
      check(await db().from('recipes').update({ favorite }).eq('id', id));
    },
    async resetToSeed() {
      // Con cuenta, la semilla se carga con scripts/load-seed.mjs (no desde el cliente).
      throw new Error('reset_not_supported');
    },
  };
}

function cookLogRepo(db: () => SupabaseClient): CookLogRepository {
  const toEntry = (r: Record<string, unknown>): CookLogEntry => ({
    id: String(r.id),
    recipeId: String(r.recipe_id),
    cookedOn: String(r.cooked_on),
    rating: typeof r.rating === 'number' ? r.rating : null,
  });
  return {
    async list() {
      const data = check(await db().from('cook_log').select('id, recipe_id, cooked_on, rating').order('cooked_on'));
      return (data as Record<string, unknown>[]).map(toEntry);
    },
    async add(recipeId, cookedOn, rating = null) {
      const data = check(
        await db()
          .from('cook_log')
          .insert({ recipe_id: recipeId, cooked_on: cookedOn, rating })
          .select('id, recipe_id, cooked_on, rating')
          .single(),
      );
      return toEntry(data as Record<string, unknown>);
    },
  };
}

function menuRepo(db: () => SupabaseClient): MenuRepository {
  return {
    async list() {
      const data = check(await db().from('menu_entries').select('day, slot, recipe_id').not('recipe_id', 'is', null));
      return (data as Record<string, unknown>[]).map(
        (r): MenuEntry => ({ day: String(r.day), slot: r.slot as MealSlot, recipeId: String(r.recipe_id) }),
      );
    },
    async set(day: string, slot: MealSlot, recipeId: string | null) {
      const weekStart = weekStartOf(day);
      const plan = check(
        await db()
          .from('menu_plans')
          .upsert({ week_start: weekStart }, { onConflict: 'user_id,week_start' })
          .select('id')
          .single(),
      ) as { id: string };
      if (recipeId === null) {
        check(await db().from('menu_entries').delete().eq('plan_id', plan.id).eq('day', day).eq('slot', slot));
        return;
      }
      check(
        await db()
          .from('menu_entries')
          .upsert({ plan_id: plan.id, day, slot, recipe_id: recipeId }, { onConflict: 'plan_id,day,slot' }),
      );
    },
  };
}

// `proposalCount` no existe en el esquema: se guarda en el dispositivo.
const PROPOSAL_KEY = 'recetario.proposalCount.v1';

function profileRepo(db: () => SupabaseClient): ProfileRepository {
  return {
    async get(): Promise<Profile> {
      const [row, stored] = await Promise.all([
        db().from('profiles').select('active_goals, training_days, allergies').maybeSingle().then(check),
        AsyncStorage.getItem(PROPOSAL_KEY),
      ]);
      const n = Number(stored);
      const base: Profile = { ...EMPTY_PROFILE, proposalCount: n === 1 || n === 2 || n === 3 ? n : 3 };
      return rowToProfile(row as Record<string, unknown> | null, base);
    },
    async save(p: Profile) {
      await AsyncStorage.setItem(PROPOSAL_KEY, String(p.proposalCount));
      const { data: userData, error: userError } = await db().auth.getUser();
      if (userError || !userData.user) throw userError ?? new Error('not_authenticated');
      check(
        await db()
          .from('profiles')
          .upsert(
            { user_id: userData.user.id, active_goals: p.goals, training_days: p.trainingDays, allergies: p.allergies },
            { onConflict: 'user_id' },
          ),
      );
    },
  };
}

export function createSupabaseRepositories(db: () => SupabaseClient = getSupabase): Repositories {
  return { recipes: recipesRepo(db), cookLog: cookLogRepo(db), menu: menuRepo(db), profile: profileRepo(db) };
}
