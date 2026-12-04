import type { Goal } from '@/config/goals';
import type { MealSlot, MealType } from '@/config/mealTypes';
import type { RecipeStatus } from '@/config/statuses';
import type { Tag } from '@/config/tags';

export type Ingredient = {
  raw: string;
  name: string;
  groupName?: string;
  optional?: boolean;
  addedByAi?: boolean;
};

export type Step = {
  text: string;
  addedByAi?: boolean;
};

export type Recipe = {
  id: string;
  title: string;
  status: RecipeStatus;
  mealTypes: MealType[];
  tags: Tag[];
  timeMinutes: number | null;
  timeNote: string;
  servings: string;
  sourceUrl: string;
  summary: string;
  notes: string;
  openQuestion: string;
  usesRecipeIds: string[];
  seedNo: number | null;
  favorite: boolean;
  ingredients: Ingredient[];
  steps: Step[];
  createdAt: string;
  updatedAt: string;
};

/** Datos editables de una receta (sin campos gestionados por el repositorio). */
export type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'favorite'> & {
  id?: string;
  favorite?: boolean;
};

export type CookLogEntry = {
  id: string;
  recipeId: string;
  /** YYYY-MM-DD */
  cookedOn: string;
  rating?: number | null;
};

export type MenuEntry = {
  /** YYYY-MM-DD */
  day: string;
  slot: MealSlot;
  recipeId: string;
};

export type Profile = {
  goals: Goal[];
  /** 1 = lunes ... 7 = domingo */
  trainingDays: number[];
  allergies: string[];
  proposalCount: 1 | 2 | 3;
};

export const EMPTY_PROFILE: Profile = {
  goals: [],
  trainingDays: [],
  allergies: [],
  proposalCount: 3,
};

export function emptyRecipeInput(): RecipeInput {
  return {
    title: '',
    status: 'own',
    mealTypes: [],
    tags: [],
    timeMinutes: null,
    timeNote: '',
    servings: '',
    sourceUrl: '',
    summary: '',
    notes: '',
    openQuestion: '',
    usesRecipeIds: [],
    seedNo: null,
    ingredients: [],
    steps: [],
  };
}
