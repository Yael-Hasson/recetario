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

## Publicación (GitHub Pages)

Se publica en https://yael-hasson.github.io/recetario/ con `.github/workflows/pages.yml` en cada push a `main`
(typecheck + tests + export + deploy).

- Ajustes del repo: Settings > Pages > Source = "GitHub Actions".
- Settings > Secrets and variables > Actions > pestaña **Variables**: `EXPO_PUBLIC_SUPABASE_URL` y
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` (son públicas).
- En Supabase (Auth > URL Configuration) añade `https://yael-hasson.github.io/recetario/` a Site URL / Redirect URLs.
- `data/recetas-semilla.json` debe estar versionado si quieres la semilla completa en producción
  (`public/recetas-semilla.json` está ignorado y se regenera con `seed:sync`).
- La subruta `/recetario` solo se aplica con `EXPO_BASE_URL` (ver `app.config.js`); en local sigue en la raíz.
  Prueba local: `EXPO_BASE_URL=/recetario npm run export:web`.
- `scripts/postexport-web.js` reescribe rutas de `index.html` y crea `404.html` (copia de `index.html`) para que
  recargar rutas profundas (`/recetario/recetas`) funcione, y `.nojekyll`.
- El email de acceso trae solo enlace. El campo de código sigue en `LoginScreen.tsx` tras `SHOW_CODE_INPUT`.
