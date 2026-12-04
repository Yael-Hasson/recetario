import es from './es.json';

export type TKey = keyof typeof es;
type Params = Record<string, string | number>;

const dictionary: Record<string, string> = es;

/** Traduce una clave. Los marcadores {nombre} se sustituyen con `params`. */
export function t(key: TKey, params?: Params): string {
  const raw = dictionary[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

/** Para claves construidas dinámicamente (tag.training, meal.lunch...). */
export function tDynamic(key: string, params?: Params): string {
  return t(key as TKey, params);
}
