-- Migración 3: menú semanal (fecha + comida/cena -> receta) con RLS por user_id

create table public.menu_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start  date not null,    -- lunes de la semana
  created_at  timestamptz not null default now(),
  constraint menu_plans_user_week_unique unique (user_id, week_start),
  constraint menu_plans_monday check (extract(isodow from week_start) = 1)
);

create table public.menu_entries (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null references public.menu_plans (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  slot        text not null check (slot in ('lunch', 'dinner')),
  recipe_id   uuid references public.recipes (id) on delete set null,
  constraint menu_entries_unique unique (plan_id, day, slot)
);
create index menu_entries_plan_idx   on public.menu_entries (plan_id);
create index menu_entries_recipe_idx on public.menu_entries (recipe_id);

alter table public.menu_plans   enable row level security;
alter table public.menu_entries enable row level security;

create policy menu_plans_select on public.menu_plans for select to authenticated using (user_id = auth.uid());
create policy menu_plans_insert on public.menu_plans for insert to authenticated with check (user_id = auth.uid());
create policy menu_plans_update on public.menu_plans for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy menu_plans_delete on public.menu_plans for delete to authenticated using (user_id = auth.uid());

-- Entradas: el plan y la receta deben pertenecer al mismo usuario
create policy menu_entries_select on public.menu_entries for select to authenticated using (user_id = auth.uid());
create policy menu_entries_insert on public.menu_entries for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.menu_plans p where p.id = plan_id and p.user_id = auth.uid())
    and (recipe_id is null or exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())));
create policy menu_entries_update on public.menu_entries for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.menu_plans p where p.id = plan_id and p.user_id = auth.uid())
    and (recipe_id is null or exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = auth.uid())));
create policy menu_entries_delete on public.menu_entries for delete to authenticated using (user_id = auth.uid());

revoke all on public.menu_plans, public.menu_entries from anon;
grant select, insert, update, delete on public.menu_plans, public.menu_entries to authenticated;
