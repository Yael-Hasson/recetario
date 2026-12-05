import Constants from 'expo-constants';

/** Subruta de publicación (p. ej. "/recetario") o "" en la raíz. Sin barra final. */
export function getBaseUrl(): string {
  const raw = (Constants.expoConfig?.experiments as { baseUrl?: string } | undefined)?.baseUrl ?? '';
  return raw.replace(/\/+$/, '');
}

/** Ruta absoluta de un activo público respetando la subruta. */
export function publicAsset(path: string): string {
  return `${getBaseUrl()}/${path.replace(/^\/+/, '')}`;
}
