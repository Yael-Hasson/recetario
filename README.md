# Recetario

App personal (Expo + Expo Router + TypeScript, web/PWA primero). UI en español (`src/i18n/es.json`, `t()`).
Arquitectura: `docs/arquitectura/recetario.md` · Diseño: `docs/diseno/recetario.md`.

## Ejecutar

```
npm install
npm run web          # servidor de desarrollo (web)
npm run export:web   # build estático en dist/
npm run typecheck && npm run lint && npm test
```

`npm run seed:sync` (se lanza solo antes de start/web/export) copia `data/recetas-semilla.json` a `public/`.
Si no existe, la app usa `src/features/recipes/seed-minimo.json` (3 recetas de ejemplo).

Datos: interfaz `Repositories` en `src/features/recipes/repository.ts`; hoy solo el adaptador local
(AsyncStorage / localStorage) en `src/features/recipes/localRepository.ts`. El adaptador Supabase se
enchufa en `src/features/data/repositories.ts`.

Secretos solo en `supabase secrets` y `.env.local` (no versionado). Sin claves en el cliente.
