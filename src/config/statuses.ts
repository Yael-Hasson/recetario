export const STATUSES = ['own', 'completed', 'draft', 'ai_draft', 'web'] as const;
export type RecipeStatus = (typeof STATUSES)[number];

export function isStatus(value: unknown): value is RecipeStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}

export function isDraftStatus(status: RecipeStatus): boolean {
  return status === 'draft' || status === 'ai_draft';
}
