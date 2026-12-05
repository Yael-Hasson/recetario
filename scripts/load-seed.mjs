#!/usr/bin/env node
// Carga data/recetas-semilla.json en Supabase vía PostgREST con la service role key (solo local).
// Variables de entorno (NUNCA en el repo; ver scripts/.env.example):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_USER_ID (uuid del usuario creado en el panel)
// Uso: node --env-file=scripts/.env scripts/load-seed.mjs [--dry-run] [--force]
//   Por defecto se omiten recetas ya cargadas (user_id + seed_no) para no pisar tus ediciones.
//   --force reemplaza receta, ingredientes y pasos de las ya existentes.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dry = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SEED_USER_ID } = process.env;

const data = JSON.parse(readFileSync(resolve(root, 'data/recetas-semilla.json'), 'utf8'));
console.log(`Semilla: ${data.recipes.length} recetas`);
if (dry) { console.log('--dry-run: no se escribe nada.'); process.exit(0); }

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SEED_USER_ID) {
  console.error('Faltan SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o SEED_USER_ID en el entorno.');
  process.exit(1);
}
if (!/^[0-9a-f-]{36}$/i.test(SEED_USER_ID)) { console.error('SEED_USER_ID no es un uuid.'); process.exit(1); }

const base = SUPABASE_URL.replace(/\/$/, '') + '/rest/v1';
const headers = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
};
async function api(path, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(base + path, {
    method, headers: { ...headers, ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const existing = await api(`/recipes?select=id,seed_no&user_id=eq.${SEED_USER_ID}&seed_no=not.is.null`);
const idBySeed = new Map(existing.map((r) => [r.seed_no, r.id]));
const touched = new Set();

for (const r of data.recipes) {
  const had = idBySeed.has(r.seed_no);
  if (had && !force) { console.log(`= #${r.seed_label} ${r.title} (ya existe, omitida)`); continue; }
  const row = {
    user_id: SEED_USER_ID, seed_no: r.seed_no, title: r.title, status: r.status,
    meal_types: r.meal_types, tags: r.tags, time_minutes: r.time_minutes, time_note: r.time_note,
    servings: r.servings, source_url: r.source_url, summary: r.summary, notes: r.notes,
    open_question: r.open_question,
  };
  let id;
  if (had) {
    id = idBySeed.get(r.seed_no);
    await api(`/recipes?id=eq.${id}&user_id=eq.${SEED_USER_ID}`, { method: 'PATCH', body: row });
    await api(`/recipe_ingredients?recipe_id=eq.${id}`, { method: 'DELETE' });
    await api(`/recipe_steps?recipe_id=eq.${id}`, { method: 'DELETE' });
  } else {
    [{ id }] = await api('/recipes', { method: 'POST', body: row, prefer: 'return=representation' });
    idBySeed.set(r.seed_no, id);
  }
  touched.add(r.seed_no);
  if (r.ingredients.length) {
    await api('/recipe_ingredients', { method: 'POST', body: r.ingredients.map((i) => ({ ...i, recipe_id: id, user_id: SEED_USER_ID })) });
  }
  if (r.steps.length) {
    await api('/recipe_steps', { method: 'POST', body: r.steps.map((s) => ({ ...s, recipe_id: id, user_id: SEED_USER_ID })) });
  }
  console.log(`${had ? '~' : '+'} #${r.seed_label} ${r.title}`);
}

// Segunda pasada: relaciones "usa la receta X" (salmón -> limón encurtido)
for (const r of data.recipes) {
  if (!touched.has(r.seed_no) || !r.uses_seed_nos.length) continue;
  const uses = r.uses_seed_nos.map((n) => idBySeed.get(n)).filter(Boolean);
  await api(`/recipes?id=eq.${idBySeed.get(r.seed_no)}&user_id=eq.${SEED_USER_ID}`, { method: 'PATCH', body: { uses_recipe_ids: uses } });
}
console.log('Carga terminada.');
