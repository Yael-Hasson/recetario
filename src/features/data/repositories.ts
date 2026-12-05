import { localRepository } from '@/features/recipes/localRepository';
import type { Repositories } from '@/features/recipes/repository';
import { createSupabaseRepositories } from '@/features/supabase/repositories';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Punto único donde se elige el adaptador de datos. Con las variables
 * EXPO_PUBLIC_SUPABASE_* la app exige sesión y usa Supabase (RLS por usuario);
 * sin ellas sigue en modo local. Solo se usa la anon key pública.
 */
export const repositories: Repositories = isSupabaseConfigured ? createSupabaseRepositories() : localRepository;

/** true cuando los datos viven en Supabase (hay cuenta). */
export const isRemote = isSupabaseConfigured;
