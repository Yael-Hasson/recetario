import { describe, expect, it, vi } from 'vitest';
import { hasSupabaseConfig } from './supabase';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));


describe('hasSupabaseConfig', () => {
  it('exige URL y clave', () => {
    expect(hasSupabaseConfig(undefined, undefined)).toBe(false);
    expect(hasSupabaseConfig('', 'k'.repeat(40))).toBe(false);
    expect(hasSupabaseConfig('https://x.supabase.co', 'corta')).toBe(false);
    expect(hasSupabaseConfig('https://x.supabase.co', 'k'.repeat(40))).toBe(true);
  });
});
