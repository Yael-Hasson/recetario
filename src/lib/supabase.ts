import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

/** Pura y testeable: ¿hay configuración utilizable? */
export function hasSupabaseConfig(u: string | undefined, key: string | undefined): boolean {
  return /^https?:\/\/\S+$/.test(u?.trim() ?? '') && (key?.trim().length ?? 0) > 20;
}

/** Sin variables la app sigue en modo local. */
export const isSupabaseConfigured = hasSupabaseConfig(url, anonKey);

let client: SupabaseClient | null = null;

/** Cliente con la anon key pública (la seguridad real es RLS). Lanza si no hay configuración. */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error('supabase_not_configured');
  client ??= createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  });
  return client;
}
