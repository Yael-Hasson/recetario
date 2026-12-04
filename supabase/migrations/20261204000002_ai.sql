-- Migración 2: IA (ai_usage, ai_cache, cuota atómica). Solo accesible con service_role.

create table public.ai_usage (
  user_id        uuid not null references auth.users (id) on delete cascade,
  day            date not null,
  calls          int not null default 0 check (calls >= 0),
  input_tokens   int not null default 0,
  output_tokens  int not null default 0,
  cost_usd       numeric(10, 6) not null default 0,   -- registro de coste estimado
  primary key (user_id, day)
);

create table public.ai_cache (
  key         text primary key,   -- sha256(modo + entrada normalizada + locale)
  user_id     uuid not null references auth.users (id) on delete cascade,
  response    jsonb not null,
  created_at  timestamptz not null default now()
);
create index ai_cache_created_idx on public.ai_cache (created_at);
create index ai_cache_user_idx    on public.ai_cache (user_id);

-- RLS activo SIN políticas: ni anon ni authenticated pueden leer/escribir.
alter table public.ai_usage enable row level security;
alter table public.ai_cache enable row level security;
revoke all on public.ai_usage, public.ai_cache from anon, authenticated;

-- Consume 1 llamada de forma atómica. Devuelve {allowed, reason, remaining}.
-- reason: null | 'daily_limit' | 'monthly_limit'
create or replace function public.consume_ai_quota(
  p_user uuid, p_day date, p_daily_max int, p_monthly_max int
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_calls int;
  v_month_total int;
begin
  -- Serializa el chequeo del tope global mensual
  perform pg_advisory_xact_lock(hashtext('ai_quota_monthly'));

  select coalesce(sum(calls), 0) into v_month_total
  from public.ai_usage
  where day >= date_trunc('month', p_day)::date
    and day <  (date_trunc('month', p_day) + interval '1 month')::date;

  if v_month_total >= p_monthly_max then
    return jsonb_build_object('allowed', false, 'reason', 'monthly_limit', 'remaining', 0);
  end if;

  insert into public.ai_usage (user_id, day, calls) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set calls = public.ai_usage.calls + 1
    where public.ai_usage.calls < p_daily_max
  returning calls into v_calls;

  if v_calls is null then
    return jsonb_build_object('allowed', false, 'reason', 'daily_limit', 'remaining', 0);
  end if;
  return jsonb_build_object('allowed', true, 'reason', null, 'remaining', p_daily_max - v_calls);
end $$;

-- Devuelve la cuota si el modelo falla
create or replace function public.refund_ai_quota(p_user uuid, p_day date)
returns void language sql security definer set search_path = public as $$
  update public.ai_usage set calls = greatest(calls - 1, 0)
  where user_id = p_user and day = p_day;
$$;

-- Registra tokens y coste de una llamada completada
create or replace function public.record_ai_usage(
  p_user uuid, p_day date, p_input int, p_output int, p_cost numeric
) returns void language sql security definer set search_path = public as $$
  update public.ai_usage set
    input_tokens = input_tokens + greatest(p_input, 0),
    output_tokens = output_tokens + greatest(p_output, 0),
    cost_usd = cost_usd + greatest(p_cost, 0)
  where user_id = p_user and day = p_day;
$$;

revoke all on function public.consume_ai_quota(uuid, date, int, int) from public, anon, authenticated;
revoke all on function public.refund_ai_quota(uuid, date)            from public, anon, authenticated;
revoke all on function public.record_ai_usage(uuid, date, int, int, numeric) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, date, int, int) to service_role;
grant execute on function public.refund_ai_quota(uuid, date)            to service_role;
grant execute on function public.record_ai_usage(uuid, date, int, int, numeric) to service_role;
