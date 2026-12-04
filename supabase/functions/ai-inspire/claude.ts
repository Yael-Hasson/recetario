// Cliente de Claude (STUB). Aún no llama a la API: lanza NotConfiguredError.
// TODO: implementar con fetch a https://api.anthropic.com/v1/messages usando tool use forzado
// (tool_choice: {type:'tool', name:'emit_recipe'}) y max_tokens ~1500; temperatura baja en import.
import { z } from 'npm:zod@3.23.8';

export class NotConfiguredError extends Error {
  constructor() { super('claude_not_implemented'); this.name = 'NotConfiguredError'; }
}

const TAGS = ['training', 'diet', 'sick', 'quick', 'batch', 'freezer'] as const;
const MEALS = ['lunch', 'dinner', 'brunch', 'snack', 'side', 'dessert', 'pantry'] as const;

// Esquema del borrador (la salida del modelo se valida SIEMPRE con esto).
export const RecipeDraft = z.object({
  title: z.string().trim().min(1).max(200),
  status: z.literal('ai_draft'),
  meal_types: z.array(z.enum(MEALS)).max(7).default([]),
  tags: z.array(z.enum(TAGS)).max(6).default([]),
  time_minutes: z.number().int().min(0).max(10080).nullable().default(null),
  ingredients: z.array(z.object({
    raw: z.string().trim().min(1).max(300),
    name: z.string().trim().min(1).max(200),
    quantity: z.number().nullable().default(null),
    unit: z.string().max(30).nullable().default(null),
  })).max(100),
  steps: z.array(z.object({ text: z.string().trim().min(1).max(2000) })).max(100),
  notes: z.string().max(8000).nullable().default(null),
  source_url: z.string().url().nullable().default(null),
});
export type RecipeDraft = z.infer<typeof RecipeDraft>;

export interface ClaudeResult { recipe: unknown; inputTokens: number; outputTokens: number; costUsd: number }

export function callClaude(_args: {
  mode: 'inspire' | 'import_text';
  input: unknown;
  profile: { locale: string; goals: string[] };
}): Promise<ClaudeResult> {
  // Secretos (solo en Supabase): ANTHROPIC_API_KEY, AI_MODEL (por defecto el modelo pequeño).
  // Prompt de sistema: idioma = profile.locale; solo claves de etiqueta permitidas; en import no inventar datos;
  // el texto del usuario/web va delimitado como DATOS NO CONFIABLES (anti prompt injection).
  return Promise.reject(new NotConfiguredError());
}
