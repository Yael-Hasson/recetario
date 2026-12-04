-- Migración 1: núcleo (profiles, recipes, ingredientes, pasos, cook_log) + RLS + RPC save_recipe
-- Todo por user_id. Claves de etiqueta/momento/estado en inglés (ver docs/arquitectura/recetario.md).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- utilidades
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ------------------------------------------------------------------ profiles
create table public.profiles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  locale         text not null default 'es',
  active_goals   text[] not null default '{}',   -- training, lose_fat, half_marathon
  training_days  int[]  not null default '{}',   -- 1=lunes..7=domingo
  allergies      text[] not null default '{}',   -- palabras a excluir
  long_run_day   int check (long_run_day between 1 and 7),
  created_at     timestamptz not null default now(),
  constraint profiles_goals_valid check (active_goals <@ array['training','lose_fat','half_marathon']::text[]),
  constraint profiles_days_valid  check (training_days <@ array[1,2,3,4,5,6,7]::int[])
);

-- Perfil automático al crear usuario (desde el panel de Supabase)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------- recipes
create table public.recipes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title            text not null check (char_length(btrim(title)) between 1 and 200),
  status           text not null default 'own'
                     check (status in ('own','completed','draft','web','ai_draft')),
  meal_types       text[] not null default '{}',
  tags             text[] not null default '{}',   -- claves: training, diet, sick, quick, batch, freezer
  time_minutes     int check (time_minutes is null or time_minutes between 0 and 10080),
  time_note        text check (char_length(time_note) <= 200),
  servings         text check (char_length(servings) <= 100),
  source_url       text check (source_url is null or source_url ~* '^https?://'),
  summary          text check (char_length(summary) <= 4000),
  notes            text check (char_length(notes) <= 8000),
  open_question    text check (char_length(open_question) <= 1000),
  uses_recipe_ids  uuid[] not null default '{}',
  seed_no          int,                              -- nº del recetario v1 (idempotencia de la carga)
  favorite         boolean not null default false,
  search           tsvector generated always as (
                     to_tsvector('spanish', coalesce(title, '') || ' ' || coalesce(notes, ''))
                   ) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint recipes_tags_valid
    check (tags <@ array['training','diet','sick','quick','batch','freezer']::text[]),
  constraint recipes_meal_types_valid
    check (meal_types <@ array['lunch','dinner','brunch','snack','side','dessert','pantry']::text[]),
  constraint recipes_user_seed_unique unique (user_id, seed_no)
);

create index recipes_tags_gin       on public.recipes using gin (tags);
create index recipes_meal_types_gin on public.recipes using gin (meal_types);
create index recipes_search_gin     on public.recipes using gin (search);
create index recipes_user_idx       on public.recipes (user_id, updated_at desc);

create trigger recipes_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------- recipe_ingredients
create table public.recipe_ingredients (
  id           uuid primary key default gen_random_uuid(),
  recipe_id    uuid not null references public.recipes (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position     int not null,
  group_name   text check (char_length(group_name) <= 100),
  raw          text not null check (char_length(raw) between 1 and 300),
  name         text not null check (char_length(name) between 1 and 200),
  quantity     numeric,
  unit         text check (char_length(unit) <= 30),
  optional     boolean not null default false,
  added_by_ai  boolean not null default false
);
create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, position);
create index recipe_ingredients_name_idx   on public.recipe_ingredients (user_id, name);

-- --------------------------------------------------------------- recipe_steps
create table public.recipe_steps (
  id           uuid primary key default gen_random_uuid(),
  recipe_id    uuid not null references public.recipes (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position     int not null,
  text         text not null check (char_length(text) between 1 and 2000),
  added_by_ai  boolean not null default false
);
create index recipe_steps_recipe_idx on public.recipe_steps (recipe_id, position);

-- ------------------------------------------------------------------ cook_log
create table public.cook_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  cooked_on  date not null default current_date,
  rating     smallint check (rating between 1 and 5)
);
create index cook_log_user_date_idx on public.cook_log (user_id, cooked_on desc);
create index cook_log_recipe_idx    on public.cook_log (recipe_id);

-- ----------------------------------------------------------------------- RLS
alter table public.profiles           enable row level security;
alter table public.recipes            enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps       enable row level security;
alter table public.cook_log           enable row level security;

-- profiles
create policy profiles_select on public.profiles for select to authenticated using (user_id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_delete on public.profiles for delete to authenticated using (user_id = auth.uid());

-- recipes
create policy recipes_select on public.recipes for select to authenticated using (user_id = auth.uid());
create policy recipes_insert on public.recipes for insert to authenticated with check (user_id = auth.uid());
create policy recipes_update on public.recipes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recipes_delete on public.recipes for delete to authenticated using (user_id = auth.uid());

-- Tablas hijas: además de user_id, la receta referenciada debe ser del mismo usuario.
create policy ingredients_select on public.recipe_ingredients for select to authenticated using (user_id = auth.uid());
create policy ingredients_insert on public.recipe_ingredients for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy ingredients_update on public.recipe_ingredients for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy ingredients_delete on public.recipe_ingredients for delete to authenticated using (user_id = auth.uid());

create policy steps_select on public.recipe_steps for select to authenticated using (user_id = auth.uid());
create policy steps_insert on public.recipe_steps for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy steps_update on public.recipe_steps for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy steps_delete on public.recipe_steps for delete to authenticated using (user_id = auth.uid());

create policy cook_log_select on public.cook_log for select to authenticated using (user_id = auth.uid());
create policy cook_log_insert on public.cook_log for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy cook_log_update on public.cook_log for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid()));
create policy cook_log_delete on public.cook_log for delete to authenticated using (user_id = auth.uid());

-- Sin acceso para anon
revoke all on public.profiles, public.recipes, public.recipe_ingredients,
              public.recipe_steps, public.cook_log from anon;
grant select, insert, update, delete on public.profiles, public.recipes, public.recipe_ingredients,
              public.recipe_steps, public.cook_log to authenticated;

-- ------------------------------------------------------------ RPC save_recipe
-- Guarda receta + hijos en una transacción (SECURITY INVOKER: respeta RLS).
-- Entrada (jsonb): { id?, title, status?, meal_types[], tags[], time_minutes?, time_note?, servings?,
--   source_url?, summary?, notes?, open_question?, uses_recipe_ids[], favorite?,
--   ingredients: [{group_name?, raw, name, quantity?, unit?, optional?, added_by_ai?}],
--   steps: [{text, added_by_ai?}] }
-- Devuelve el id (uuid). Errores: 28000 sin sesión, P0002 receta inexistente, 22023 entrada inválida.
create or replace function public.save_recipe(recipe jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_id    uuid;
  v_title text := nullif(btrim(recipe->>'title'), '');
  v_ing   jsonb := coalesce(recipe->'ingredients', '[]'::jsonb);
  v_steps jsonb := coalesce(recipe->'steps', '[]'::jsonb);
  v_meal  text[] := coalesce(array(select jsonb_array_elements_text(coalesce(recipe->'meal_types', '[]'::jsonb))), '{}');
  v_tags  text[] := coalesce(array(select jsonb_array_elements_text(coalesce(recipe->'tags', '[]'::jsonb))), '{}');
  v_uses  uuid[] := coalesce(array(select jsonb_array_elements_text(coalesce(recipe->'uses_recipe_ids', '[]'::jsonb))::uuid), '{}');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if v_title is null then
    raise exception 'title required' using errcode = '22023';
  end if;
  if jsonb_typeof(v_ing) <> 'array' or jsonb_typeof(v_steps) <> 'array' then
    raise exception 'ingredients and steps must be arrays' using errcode = '22023';
  end if;
  if jsonb_array_length(v_ing) > 100 or jsonb_array_length(v_steps) > 100 then
    raise exception 'too many ingredients or steps' using errcode = '22023';
  end if;

  if nullif(recipe->>'id', '') is not null then
    v_id := (recipe->>'id')::uuid;
    update public.recipes set
      title = v_title,
      status = coalesce(nullif(recipe->>'status', ''), status),
      meal_types = v_meal,
      tags = v_tags,
      time_minutes = nullif(recipe->>'time_minutes', '')::int,
      time_note = nullif(recipe->>'time_note', ''),
      servings = nullif(recipe->>'servings', ''),
      source_url = nullif(recipe->>'source_url', ''),
      summary = nullif(recipe->>'summary', ''),
      notes = nullif(recipe->>'notes', ''),
      open_question = nullif(recipe->>'open_question', ''),
      uses_recipe_ids = v_uses,
      favorite = coalesce((recipe->>'favorite')::boolean, favorite)
    where id = v_id and user_id = v_uid;
    if not found then
      raise exception 'recipe not found' using errcode = 'P0002';
    end if;
    delete from public.recipe_ingredients where recipe_id = v_id and user_id = v_uid;
    delete from public.recipe_steps       where recipe_id = v_id and user_id = v_uid;
  else
    insert into public.recipes (
      user_id, title, status, meal_types, tags, time_minutes, time_note, servings,
      source_url, summary, notes, open_question, uses_recipe_ids, favorite)
    values (
      v_uid, v_title, coalesce(nullif(recipe->>'status', ''), 'own'), v_meal, v_tags,
      nullif(recipe->>'time_minutes', '')::int, nullif(recipe->>'time_note', ''),
      nullif(recipe->>'servings', ''), nullif(recipe->>'source_url', ''),
      nullif(recipe->>'summary', ''), nullif(recipe->>'notes', ''),
      nullif(recipe->>'open_question', ''), v_uses,
      coalesce((recipe->>'favorite')::boolean, false))
    returning id into v_id;
  end if;

  insert into public.recipe_ingredients
    (recipe_id, user_id, position, group_name, raw, name, quantity, unit, optional, added_by_ai)
  select v_id, v_uid, (t.ord - 1)::int,
         nullif(t.e->>'group_name', ''),
         t.e->>'raw',
         coalesce(nullif(t.e->>'name', ''), t.e->>'raw'),
         nullif(t.e->>'quantity', '')::numeric,
         nullif(t.e->>'unit', ''),
         coalesce((t.e->>'optional')::boolean, false),
         coalesce((t.e->>'added_by_ai')::boolean, false)
  from jsonb_array_elements(v_ing) with ordinality as t(e, ord);

  insert into public.recipe_steps (recipe_id, user_id, position, text, added_by_ai)
  select v_id, v_uid, (t.ord - 1)::int, t.e->>'text',
         coalesce((t.e->>'added_by_ai')::boolean, false)
  from jsonb_array_elements(v_steps) with ordinality as t(e, ord);

  return v_id;
end $$;

revoke all on function public.save_recipe(jsonb) from public, anon;
grant execute on function public.save_recipe(jsonb) to authenticated;
