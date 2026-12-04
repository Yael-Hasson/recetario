import { localRepository } from '@/features/recipes/localRepository';
import type { Repositories } from '@/features/recipes/repository';

/**
 * Punto único donde se elige el adaptador de datos. Cuando exista el adaptador
 * Supabase (misma interfaz `Repositories`), se cambia aquí; el resto de la app no
 * se entera. Sin claves en el cliente salvo la anon key pública de Supabase.
 */
export const repositories: Repositories = localRepository;
