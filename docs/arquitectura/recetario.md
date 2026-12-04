# Arquitectura: Recetario personal

Fecha: 2026-11-30 · Estado: diseño (sin código) · Uso: personal, UI en español, sin monetización.

## 1. Decisiones y supuestos

| Tema | Decisión | Motivo |
|---|---|---|
| Plataforma | Expo (React Native) + Expo Router + TypeScript, **web-first** exportada como PWA instalable | Stack por defecto; deja la puerta abierta a app nativa + RevenueCat sin reescribir. Uso real: móvil en la cocina vía "Añadir a pantalla de inicio". |
| Backend | Supabase (Postgres + Auth + Edge Functions) | Gestionado, plan gratis suficiente, RLS desde el día 1. |
| Sincronización | Cuenta única (email + magic link, registro público desactivado) | Sync móvil/PC casi gratis con Supabase; evita la complejidad de datos solo locales. |
| Offline | Caché de lectura en cliente (React Query + persistencia en localStorage/IndexedDB) y service worker simple para el shell | En la cocina puede fallar la wifi; solo se necesita **leer** recetas offline. Escrituras requieren red (MVP). |
| Recomendación | Reglas sobre etiquetas + objetivos + historial, **en el cliente** (función pura, testeable) | Gratis, instantáneo, sin macros. Sin IA en el bucle de "¿Qué ceno hoy?". |
| IA | Edge Function `ai-inspire`; Claude con clave solo en secretos de Supabase | Regla del equipo. Modelo configurable por variable de entorno (`AI_MODEL`), por defecto el modelo pequeño/barato. |
| Pagos / analítica | Ninguno ahora. Sentry opcional (plan gratis) | Uso personal. |
| i18n | Cadenas de UI en `src/i18n/es.json` (hay que usar `t('clave')`, nada hardcodeado); etiquetas y objetivos son **claves** | Monetizar luego = añadir `en.json`. |

Desviación del stack por defecto: ninguna. Nota: Expo web no trae service worker/offline; se añade uno mínimo a mano (ver riesgos). Alternativa de fallback si molesta: Vite + React PWA con `vite-plugin-pwa` (la lógica de `src/features` y `src/lib` es reutilizable).

## 2. Diagrama de componentes y flujo de datos

```
 Móvil (PWA instalada) / Navegador PC
 ┌──────────────────────────────────────────────┐
 │ Expo Router (pantallas)                      │
 │  Recetas · Detalle/Editar · ¿Qué ceno? ·     │
 │  Menú semanal · Inspiración IA · Perfil      │
 │ ─────────────────────────────────────────    │
 │ features/recommend (reglas puras)            │
 │ React Query (+ caché persistente offline)    │
 │ supabase-js (solo anon key + sesión usuario) │
 └───────────────┬──────────────────────────────┘
                 │ HTTPS (JWT del usuario)
   ┌─────────────┴───────────────┐
   │ Supabase                    │
   │  Auth (magic link, 1 usuario)│
   │  Postgres + RLS             │──► tablas: recipes, menu_*, ai_usage...
   │  Edge Function ai-inspire ──┼──► (1) JSON-LD de la URL  (gratis)
   │   (Deno, secretos)          │──► (2) API de Claude (clave solo aquí)
   └─────────────────────────────┘
```

Flujos:
- **Lectura**: cliente -> PostgREST (RLS) -> caché local. Recomendar y buscar se hacen sobre la caché (22-500 recetas caben de sobra en memoria).
- **Captura / inspiración**: cliente -> `ai-inspire` -> (límite diario, caché, extracción, Claude) -> devuelve borrador JSON validado -> el cliente lo muestra en el formulario de edición -> el usuario lo guarda como receta `status='draft'`. **La función nunca escribe recetas**: la IA no toca datos sin revisión humana.
- **Exportar**: botón "Exportar JSON" (todas las recetas) = copia de seguridad.

## 3. Modelo de datos

Principios: `user_id` en todas las tablas (monetización/multiusuario sin migración dolorosa); claves de etiqueta en inglés estables; texto visible vía i18n; contenido del usuario tal cual.

### 3.1 Claves (en código, `src/config/`, no en BD)
- **Etiquetas** (`tags`): `training`, `diet`, `sick`, `quick`, `batch`, `freezer`. Visibles: Entreno, Dieta, Enferma, Rápida, Batch, Congela (+ emoji) en `i18n/es.json`. Añadir una etiqueta = añadir clave + traducción, sin migración (columna `text[]`; validación con CHECK contra lista, ampliable).
- **Momento** (`meal_types`): `lunch`, `dinner`, `brunch`, `snack`, `side`, `dessert`, `pantry`.
- **Estado** (`status`): `own` (Tuya), `completed` (Completada), `draft` (Borrador), `web` (Web), `ai_draft` (Borrador IA, pendiente de revisar).
- **Objetivos**: `training` (entreno), `lose_fat`, `half_marathon` (ver sección 4).

### 3.2 Tablas (SQL conceptual)

```sql
profiles (
  user_id uuid pk references auth.users,
  locale text default 'es',
  active_goals text[] default '{}',          -- ['lose_fat','half_marathon']
  training_days int[] default '{}',          -- 1=lunes..7=domingo
  allergies text[] default '{}',             -- palabras a excluir (ej. 'marisco')
  created_at timestamptz default now()
)

recipes (
  id uuid pk default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  title text not null,
  status text not null default 'own',
  meal_types text[] not null default '{}',
  tags text[] not null default '{}',         -- claves
  time_minutes int,                          -- tiempo "de reloj" activo+cocción
  time_note text,                            -- "+ 1 día escurrir", "con levado"
  servings text,                             -- "8 uds", "8-10 raciones"
  source_url text,
  summary text,                              -- para recetas 'web' (resumen)
  notes text,
  open_question text,                        -- "Pregunta abierta" del recetario
  uses_recipe_ids uuid[] default '{}',       -- ej. salmón -> limón encurtido
  seed_no int,                               -- nº del recetario v1 (idempotencia import)
  favorite boolean default false,
  search tsvector generated always as (
     to_tsvector('spanish', coalesce(title,'')||' '||coalesce(notes,''))) stored,
  created_at timestamptz default now(), updated_at timestamptz default now()
)
-- índices: GIN(tags), GIN(meal_types), GIN(search), (user_id, seed_no) unique

recipe_ingredients (
  id uuid pk, recipe_id uuid references recipes on delete cascade,
  user_id uuid not null default auth.uid(),
  position int not null,
  group_name text,                           -- 'Relleno', 'Rebozado'
  raw text not null,                         -- "400 g garbanzos cocidos (reservar líquido)"
  name text not null,                        -- "garbanzos" (para filtrar por disponibles)
  quantity numeric, unit text,               -- opcionales (lista de la compra)
  optional boolean default false,
  added_by_ai boolean default false          -- "(añadido)" del recetario
)
-- índice: (user_id, name)

recipe_steps (
  id uuid pk, recipe_id uuid references recipes on delete cascade,
  user_id uuid not null default auth.uid(),
  position int not null, text text not null,
  added_by_ai boolean default false
)

cook_log (                                   -- historial para variar y recomendar
  id uuid pk, user_id uuid default auth.uid(),
  recipe_id uuid references recipes on delete cascade,
  cooked_on date not null default current_date, rating smallint  -- opcional 1-5
)

menu_plans ( id uuid pk, user_id uuid default auth.uid(), week_start date not null,
             unique(user_id, week_start) )
menu_entries ( id uuid pk, plan_id uuid references menu_plans on delete cascade,
               user_id uuid default auth.uid(),
               day date not null, slot text check (slot in ('lunch','dinner')),
               recipe_id uuid references recipes on delete set null,
               unique(plan_id, day, slot) )
-- Lista de la compra: NO se persiste en MVP; se calcula uniendo ingredientes de
-- menu_entries (agrupar por name, sumar quantity+unit si coinciden, resto como lista).
-- Checks marcados se guardan en localStorage.

ai_usage ( user_id uuid, day date, calls int default 0, input_tokens int default 0,
           output_tokens int default 0, primary key (user_id, day) )
ai_cache ( key text primary key,             -- hash(modo + entrada normalizada + locale)
           user_id uuid, response jsonb, created_at timestamptz default now() )
```

Decisión: ingredientes y pasos en tablas hijas (no jsonb) porque filtrar "tengo pollo y garbanzos" y la lista de la compra necesitan consultas por ingrediente; es poca complejidad adicional. La edición guarda receta + hijos con una función RPC `save_recipe(recipe jsonb)` (transacción única; reemplaza hijos).

### 3.3 Reglas de acceso (RLS)
Todas las tablas: `ENABLE ROW LEVEL SECURITY` y una política por operación:
```sql
using (user_id = auth.uid()) with check (user_id = auth.uid())
```
- `profiles`: igual con `user_id`. Se crea fila con trigger al registrarse.
- `ai_usage`, `ai_cache`: **sin política para el rol `authenticated`** (solo `service_role` desde la Edge Function). El cliente no puede subirse su propio contador.
- Auth: registro público desactivado en Supabase (`Allow new users to sign up = off`); el único usuario se crea desde el panel. Cierra la superficie de ataque y los costes de IA.
- La `anon key` es pública por diseño; con RLS no da acceso a nada sin sesión.
- Para monetizar: ya está listo (todo es por `user_id`); basta abrir el registro y añadir límites por plan.

## 4. Reglas de recomendación ("¿Qué ceno hoy?")

Función pura `recommend(recipes, context) -> Recipe[]` en `src/features/recommend/`, con tests unitarios. Pipeline: **filtros duros -> puntuación -> selección con algo de azar**.

Contexto: `{ now, mealType='dinner', goals, trainingDays, maxMinutes?, sick?, availableIngredients?, excludeIds, cookLog }`.

**Filtros duros** (descartan):
1. `meal_types` contiene el momento pedido (cena: `dinner`, `brunch`; comida: `lunch`). Se excluyen siempre `dessert`, `side`, `pantry`, `snack` (salvo cena "picoteo" si el usuario lo activa).
2. `id` en `excludeIds` (ya propuestas en esta sesión: así "otra" nunca repite).
3. `maxMinutes`: `time_minutes <= max`. Si `time_note` indica espera larga ("+ 1 día", "1 mes", reposo) y no es `batch`: descartar para hoy.
4. Modo enferma: requiere tag `sick`.
5. Alergias del perfil: ningún `ingredients.name` coincide.
6. Ingredientes disponibles (si se indican): al menos 60 % de ingredientes **no básicos** cubiertos (sal, aceite, pimienta, agua se ignoran, lista en `config/pantry-staples.ts`).

**Puntuación** (suma; pesos en `src/config/scoring.ts`, fáciles de ajustar):

| Señal | Puntos |
|---|---|
| Objetivo `training`: tag `training` | +3 |
| Objetivo `lose_fat`: tag `diet` | +3 ; tag `batch` sin `diet` no suma; tiempo > 60 min: -1 |
| Objetivo `half_marathon`: día de entreno (`trainingDays`) y tag `training`: +3; día de descanso y tag `diet`: +2 | |
| Día de entreno y noche anterior a tirada larga (opcional, flag en perfil `long_run_day`): prefiere `training` (carbohidrato) | +2 |
| Tag `quick` | +2 entre semana (lun-vie), +0 fin de semana |
| Hecha en los últimos 7 días (`cook_log`) | -4 (en 8-14 días: -2) |
| Nunca cocinada | +1 (descubrir) |
| `favorite` o rating >= 4 | +2 |
| Estado `draft`/`ai_draft` | -2 (receta incompleta) |
| Ingredientes disponibles: fracción cubierta | +0..+3 |
| Tiempo > 90 min entre semana, sin `batch` | -2 |

Conflicto de objetivos: se suman (p. ej. `lose_fat` + `half_marathon` en día de descanso favorece `diet`; en día de entreno `training`+`diet` ganan, como el salmón).

**Selección**: ordenar por puntuación, tomar el top 6 y sacar 1-3 (por defecto 3) con muestreo ponderado por `score` (mínimo 0) para que no salga siempre lo mismo. "Otra": añade el id a `excludeIds` y repite; si se agota, avisa y relaja el filtro 6 y luego el 3. Cada propuesta muestra **por qué** ("Entreno · 25 min · no la haces desde hace 12 días"), construido con las mismas señales.

Aceptar una propuesta ("La cocino") inserta en `cook_log`. Macros fuera del MVP; el modelo permite añadir `nutrition jsonb` en recipes después.

## 5. Endpoint de IA: `ai-inspire`

`POST /functions/v1/ai-inspire` (Supabase Edge Function, Deno). Un único endpoint con `mode`.

Petición (validada con zod):
```json
{ "mode": "inspire | import_text | import_url",
  "prompt": "string <= 500 chars (inspire)",
  "text": "string <= 8000 chars (import_text)",
  "url": "https://... (import_url)",
  "constraints": { "tags": ["quick"], "maxMinutes": 30, "available": ["pollo"] } }
```
Respuesta 200: `{ "recipe": <RecipeDraft>, "usage": { "remaining_today": 7 }, "cached": false }`. `RecipeDraft` = título, meal_types, tags (solo claves válidas), time_minutes, ingredientes (raw, name, quantity, unit), pasos, notes, source_url. Siempre `status='ai_draft'`.
Errores: 401 sin sesión, 400 entrada inválida, 429 límite diario/mensual (`{error:'daily_limit', resets_at}`), 422 si la página no contiene receta, 502 fallo del modelo.

Orden de ejecución (el más barato primero):
1. **Auth**: verificar JWT; si no hay usuario, 401. CORS restringido al dominio de la app.
2. **Validar** entrada y tamaños.
3. **Caché**: `key = sha256(mode + entrada normalizada + locale)`; si existe en `ai_cache` (TTL 30 días) devolver sin gastar cuota.
4. **Límite** con función SQL atómica `consume_ai_quota(user, day, daily_max)` (UPDATE ... WHERE calls < max RETURNING). Por defecto **10 llamadas/día** por usuario y **tope global mensual** (p. ej. 200 llamadas, variable `AI_MONTHLY_MAX`) como cortafuegos de coste. Si el modelo falla, se devuelve la cuota.
5. **`import_url`**: 
   - Seguridad SSRF: solo `https`, resolver DNS y rechazar IPs privadas/loopback/link-local, máx. 3 redirecciones revalidadas, timeout 8 s, tope 1 MB, solo `text/html`.
   - Extraer primero `<script type="application/ld+json">` con `@type: Recipe` (la mayoría de webs de recetas lo traen): se mapea a `RecipeDraft` **sin llamar a Claude** (coste 0, y no descuenta cuota). Solo si no hay JSON-LD se pasa el texto limpio (sin scripts/estilos, máx. ~8000 chars) a Claude.
6. **Claude** (API Messages, `max_tokens` ~1500, temperatura baja en import, media en inspire): se fuerza **salida estructurada por tool use** con el esquema de `RecipeDraft`. Prompt de sistema: genera en el idioma `profile.locale`, usa solo claves de etiqueta permitidas, no inventes datos en import (campo vacío antes que inventar), adapta a objetivos del perfil si es `inspire`. El contenido de la web/pegado va delimitado y marcado como **datos no confiables** (anti prompt injection; además el modelo solo puede devolver la tool, sin acciones).
7. **Validar la salida** con zod (claves de etiquetas, longitudes, números); si falla, un reintento y luego 502.
8. Guardar en `ai_cache` y actualizar `ai_usage` (tokens). Registrar en logs solo metadatos, nunca el texto del usuario.

Secretos (`supabase secrets set`): `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_MAX`, `AI_MONTHLY_MAX`. Nada de esto en el repo ni en variables `EXPO_PUBLIC_*`. El cliente solo conoce `SUPABASE_URL` y la anon key.

Coste esperado: una llamada ~2k tokens entrada + ~1k salida con un modelo pequeño = del orden de céntimos; con 10/día máximo, el techo está por debajo de unos pocos USD/mes aunque se use a tope (el tope mensual lo garantiza).

## 6. Estructura de carpetas (`recetario-app/`, esqueleto ya creado)

```
recetario-app/
  app/                      # Expo Router: rutas = pantallas
    (tabs)/                 # index (Recetas), cena, menu, inspiracion, perfil
    recipe/[id].tsx         # detalle (modo cocina: pantalla encendida, texto grande)
    recipe/edit.tsx
    _layout.tsx, login.tsx
  src/
    components/             # UI reutilizable (sin lógica de negocio)
    features/
      recipes/              # queries, formulario, búsqueda, filtros
      recommend/            # recommend.ts (puro) + recommend.test.ts
      goals/                # definición de objetivos y pesos
      menu/                 # plan semanal + shopping.ts (lista de la compra)
      ai/                   # cliente de ai-inspire, pantalla de revisión de borrador
    lib/                    # supabase.ts, queryClient, utils de fecha
    i18n/                   # es.json, t()
    config/                 # tags.ts, mealTypes.ts, scoring.ts, pantry-staples.ts
  supabase/
    migrations/             # SQL versionado (tablas, RLS, RPC, triggers)
    functions/ai-inspire/   # index.ts, extract-jsonld.ts, claude.ts, ssrf.ts
  scripts/                  # import-recetario.ts (parsea el .md a JSON/SQL)
  data/                     # recetario-v1.json generado (semilla)
  public/                   # manifest.webmanifest, iconos, sw.js
```

Convenciones: TypeScript estricto; zod para todo dato externo; nada de texto de UI literal (usar `t()`); claves de dominio en `config/` como `as const` + tipos derivados; feature-first (cada carpeta de `features` exporta hooks y componentes propios); un archivo de migración por cambio; tests solo donde hay lógica (recommend, shopping, parser del importador, extractor JSON-LD).

## 7. Importar el recetario

`scripts/import-recetario.ts` (se ejecuta una vez en local con service role o desde la app con sesión): parsea `docs/recetario/recetario-v1.md` (cabecera `### N. Título`, línea de estado/momento/tags/tiempo, `Ingredientes:`, pasos numerados, "Pregunta abierta"), mapea emoji -> claves (💪 training, 🥗 diet, 🤒 sick, ⚡ quick, 🍱 batch, ❄️ freezer; ✅ own, 🟡 completed, 📝 draft, 🔗 web), "(añadido)" -> `added_by_ai=true`, "Se usa en" -> `uses_recipe_ids`. Idempotente por `(user_id, seed_no)`. Las 22 recetas + la básica B se generan primero a `data/recetario-v1.json` para revisarlas a ojo antes de cargarlas. Los ingredientes se parten en `raw`/`name`; cantidades solo donde son evidentes (el resto queda en `raw`).

## 8. Riesgos técnicos

| Riesgo | Mitigación |
|---|---|
| PWA en Expo web: offline/instalación menos pulidos (iOS Safari, notificaciones, caché) | Service worker mínimo (shell + `GET` de recetas cacheado por React Query). Probar en iPhone/Android desde la semana 1. Plan B: Vite PWA. |
| Parseo del markdown frágil (ingredientes en texto libre) | Importar a JSON revisable primero; `raw` siempre conservado; `name` editable. |
| Supabase gratis pausa proyectos tras 7 días sin actividad | Uso diario normal lo evita; si se pausa, reactivar desde el panel. Exportación JSON mensual como respaldo. |
| Coste/abuso de IA | Cuota atómica diaria + tope mensual global + caché + registro público apagado + JSON-LD primero. |
| SSRF y prompt injection por URL/texto pegado | Reglas de la sección 5 (IP privadas, límites, salida solo por tool y validada, borrador siempre revisable). |
| Datos incompletos (11 recetas borrador) empeoran las recomendaciones | Penalización de `draft` y pantalla "Por completar" para ir rellenándolas. |
| Pérdida de datos por borrado accidental | Exportación JSON; copias diarias solo en planes de pago de Supabase, así que el export manual es la defensa. |
| Alcance (menú + compra) | Lista de la compra calculada, no persistida; recortar semana 4 si hace falta. |
| Monetización posterior exige inglés/EE. UU. y GO de mercado | i18n y claves ya preparadas; GO obligatorio antes de abrir registro. |

## 9. Coste mensual estimado

| Concepto | Coste |
|---|---|
| Supabase plan Free (BD < 500 MB, 1 usuario, Edge Functions) | 0 USD |
| Hosting web estático (Cloudflare Pages / Netlify / Vercel gratis) | 0 USD |
| Dominio propio (opcional) | ~1 USD/mes |
| API de Claude (techo ~300 llamadas/mes con tope mensual) | ~0,5-3 USD |
| Sentry (gratis) | 0 USD |
| **Total** | **~1-4 USD/mes** (0 USD sin IA ni dominio) |

Si se monetiza: Supabase Pro 25 USD/mes cuando haga falta (copias, sin pausas), RevenueCat gratis hasta 2,5k USD de ingresos/mes.

## 10. Plan de construcción por semanas (tareas pequeñas, en orden)

**Semana 1: base, datos y recetas**
1. Crear proyecto Expo (TypeScript, Expo Router) en `recetario-app/`, configurar web export y `manifest`; ESLint/Prettier.
2. Proyecto Supabase, desactivar registro público, crear usuario; `.env.local` con URL y anon key.
3. Migración 1: tablas `profiles`, `recipes`, `recipe_ingredients`, `recipe_steps`, `cook_log` + índices + RLS + trigger de perfil.
4. `i18n/es.json`, `config/tags.ts`, `mealTypes.ts`; login por magic link.
5. `scripts/import-recetario.ts` -> `data/recetario-v1.json` -> revisar -> cargar en BD.
6. Lista de recetas con búsqueda (tsvector + ingredientes) y filtros por etiqueta/tiempo/estado.
7. Detalle de receta (modo cocina) y formulario crear/editar vía RPC `save_recipe`; borrar.
8. Exportar JSON. Despliegue de la PWA a hosting y prueba de instalación en el móvil.

**Semana 2: objetivos y "¿Qué ceno hoy?"**
1. `config/scoring.ts`, `goals/` y pantalla Perfil (objetivos activos, días de entreno, alergias).
2. `recommend.ts` con tests unitarios (filtros, puntuación, exclusión, relajación).
3. Pantalla "¿Qué ceno hoy?": 1-3 tarjetas con motivo, filtros (tiempo, enferma, ingredientes disponibles), botón "otra", "La cocino" -> `cook_log`.
4. Caché offline de lectura + service worker mínimo; pantalla "Por completar" (borradores).

**Semana 3: IA y captura**
1. Migración 2: `ai_usage`, `ai_cache`, función `consume_ai_quota`.
2. Edge Function `ai-inspire`: auth, validación, caché, cuota; secretos.
3. `import_url` con SSRF-guard y extractor JSON-LD (+ tests con 3-4 webs reales).
4. Llamada a Claude con tool use y validación zod; modos `inspire` e `import_text`.
5. Cliente: pantalla Inspiración / Pegar texto o URL -> borrador en formulario de edición -> guardar `ai_draft`; mostrar cupo restante y errores 429.

**Semana 4 (si cabe): menú semanal y compra**
1. Migración 3: `menu_plans`, `menu_entries` + RLS.
2. Vista semanal (7 días x comida/cena), asignar receta a mano o con "sugerir" reutilizando `recommend`.
3. `shopping.ts` (agrupar por `name`, sumar cantidades compatibles) + pantalla lista con checks locales.
4. Marcar batch/congela como apoyo (aviso "cocina doble y congela").
5. Pasada de pruebas en móvil, revisión de RLS y de secretos (qa-security), copia de seguridad.

**Criterio de listo del MVP**: las 22 recetas importadas y editables; "¿Qué ceno hoy?" devuelve propuestas coherentes con el objetivo; IA con cupo funcionando; instalada y usable en el móvil.
