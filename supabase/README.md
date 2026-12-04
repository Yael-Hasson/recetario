# Supabase: recetario

## 1. Crear el proyecto y aplicar migraciones
1. Crea un proyecto en https://supabase.com (plan Free). Guarda la contraseña de la BD en un gestor de contraseñas.
2. Aplica las migraciones, en orden (`supabase/migrations/`):
   - Opción CLI: `supabase link --project-ref <ref>` y `supabase db push`.
   - Opción panel: SQL Editor, pega y ejecuta cada archivo por orden (`...001_core.sql`, `...002_ai.sql`, `...003_menu.sql`).
3. En Project Settings > API copia `Project URL` y la `anon key` (pública, para el cliente). La `service_role key` es secreta: nunca en el cliente ni en el repo.

## 2. Desactivar el registro público (obligatorio)
Panel: Authentication > Sign In / Providers (o Settings) > desactiva **"Allow new users to sign up"**.
Con esto nadie puede crearse cuenta (ni gastar cuota de IA). Mantén activado el proveedor **Email** (magic link).
Luego crea tu usuario: Authentication > Users > **Add user > Create new user** (email + "Auto Confirm User").
Un trigger crea su fila en `profiles`. Copia el `User UID`: es el `SEED_USER_ID` de la carga.
Auth > URL Configuration: pon `Site URL` y los Redirect URLs con el dominio de la PWA (y `http://localhost:8081` en desarrollo).
`supabase/config.toml` solo afecta al entorno local (`enable_signup = false`).

## 3. Cargar las recetas semilla
```
node scripts/parse-recetario.mjs          # docs/recetario/recetario-v1.md -> data/recetas-semilla.json (revísalo a ojo)
cp scripts/.env.example scripts/.env      # rellena SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_USER_ID
node --env-file=scripts/.env scripts/load-seed.mjs --dry-run
node --env-file=scripts/.env scripts/load-seed.mjs
```
Es idempotente por `(user_id, seed_no)`: omite las ya cargadas (no pisa tus ediciones); `--force` las reemplaza.
`scripts/.env` está cubierto por `.gitignore` (`.env*`). Requiere Node 20+. La B (limón encurtido) es `seed_no = 23`.

## 4. Edge Function `ai-inspire`
Estado: esqueleto (auth, validación, caché, cuota, errores). `claude.ts` aún no llama a la API; `import_url` devuelve 501.
Sin `ANTHROPIC_API_KEY` responde 503 `ai_not_configured` sin gastar cuota.

Secretos (solo en Supabase, nunca en el repo ni en `EXPO_PUBLIC_*`):
```
supabase secrets set ANTHROPIC_API_KEY=... AI_MODEL=<modelo-pequeño> AI_DAILY_MAX=10 AI_MONTHLY_MAX=200 ALLOWED_ORIGIN=https://tu-dominio
supabase functions deploy ai-inspire
```
`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta Supabase automáticamente.
`ALLOWED_ORIGIN` es el origen exacto de la PWA (CORS); si falta, ningún navegador podrá llamar.

### Endpoint `POST /functions/v1/ai-inspire`
Cabecera `Authorization: Bearer <JWT del usuario>`.

Entrada (JSON):
| mode | campos |
|---|---|
| `inspire` | `prompt` (3-500), `constraints?` `{tags[], maxMinutes, available[]}` |
| `import_text` | `text` (20-8000) |
| `import_url` | `url` (https, <= 2000) |

Salida 200: `{ recipe: RecipeDraft, usage: { remaining_today } | null, cached: bool }` (`status` siempre `ai_draft`; la función nunca escribe recetas).

Errores: 400 `invalid_json` / `invalid_input`; 401 `unauthorized`; 405; 429 `daily_limit` / `monthly_limit` (+ `resets_at`);
422 sin receta en la página (pendiente); 501 `import_url` no implementado; 502 `model_failed` (la cuota se devuelve); 503 `ai_not_configured`.

## 5. Seguridad (resumen)
- RLS en todas las tablas con `user_id = auth.uid()`; las tablas hijas además exigen que la receta/plan referenciado sea del mismo usuario.
- `ai_usage` y `ai_cache`: RLS sin políticas y `revoke` a `anon`/`authenticated`; las funciones de cuota solo ejecutables por `service_role`.
- `save_recipe(recipe jsonb)` es SECURITY INVOKER (respeta RLS).
- Las etiquetas, momentos y estados se validan con CHECK; añadir una etiqueta nueva requiere una migración que amplíe la lista.
