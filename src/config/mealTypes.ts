export const MEAL_TYPES = ['lunch', 'dinner', 'brunch', 'snack', 'side', 'dessert', 'pantry'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

/** Momentos que se pueden planificar en el menú. */
export const MEAL_SLOTS = ['lunch', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/** Tipos admitidos para proponer en cada momento. */
export const SLOT_MEAL_TYPES: Record<MealSlot, readonly MealType[]> = {
  lunch: ['lunch'],
  dinner: ['dinner', 'brunch'],
};

export function isMealType(value: unknown): value is MealType {
  return typeof value === 'string' && (MEAL_TYPES as readonly string[]).includes(value);
}
