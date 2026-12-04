// Edge Function ai-inspire (ESQUELETO). Ver docs/arquitectura/recetario.md sección 5.
// Orden: CORS -> auth -> validar -> caché -> clave configurada -> cuota -> (import_url | Claude) -> validar salida -> caché.
// La función NUNCA escribe en `recipes`: devuelve un borrador que el usuario revisa en el cliente.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';
import { callClaude, NotConfiguredError, RecipeDraft } from './claude.ts';

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? ''; // p. ej. https://recetario.midominio.com
const DAILY_MAX = Number(Deno.env.get('AI_DAILY_MAX') ?? 10);
const MONTHLY_MAX = Number(Deno.env.get('AI_MONTHLY_MAX') ?? 200);
const CACHE_TTL_DAYS = 30;

const TAGS = ['training', 'diet', 'sick', 'quick', 'batch', 'freezer'] as const;

const Body = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('inspire'), prompt: z.string().trim().min(3).max(500), constraints: z.lazy(() => Constraints).optional() }),
  z.object({ mode: z.literal('import_text'), text: z.string().trim().min(20).max(8000) }),
  z.object({ mode: z.literal('import_url'), url: z.string().url().max(2000).refine((u) => u.startsWith('https://'), 'https only') }),
]);
const Constraints = z.object({
  tags: z.array(z.enum(TAGS)).max(6).optional(),
  maxMinutes: z.number().int().min(5).max(600).optional(),
  available: z.array(z.string().trim().max(50)).max(20).optional(),
}).strict();

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const ok = ALLOWED_ORIGIN !== '' && origin === ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': ok ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const normalize = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === 'string' ? x.trim().toLowerCase().replace(/\s+/g, ' ') : x));

function nextMidnightUtc() {
  const d = new Date(); d.setUTCHours(24, 0, 0, 0); return d.toISOString();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'method_not_allowed' });

  // 1. Auth (JWT del usuario)
  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: authErr } = await userClient.auth.getUser();
  if (authErr || !userData.user) return json(req, 401, { error: 'unauthorized' });
  const userId = userData.user.id;

  // 2. Validar entrada
  let parsed;
  try { parsed = Body.safeParse(await req.json()); } catch { return json(req, 400, { error: 'invalid_json' }); }
  if (!parsed.success) return json(req, 400, { error: 'invalid_input', details: parsed.error.issues.map((i) => i.path.join('.') + ': ' + i.message) });
  const input = parsed.data;

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); // solo en el servidor
  const { data: profile } = await admin.from('profiles').select('locale, active_goals, allergies').eq('user_id', userId).maybeSingle();
  const locale = profile?.locale ?? 'es';

  // 3. Caché (no gasta cuota)
  const key = await sha256(`${input.mode}|${normalize(input)}|${locale}`);
  const since = new Date(Date.now() - CACHE_TTL_DAYS * 864e5).toISOString();
  const { data: hit } = await admin.from('ai_cache').select('response').eq('key', key).eq('user_id', userId).gte('created_at', since).maybeSingle();
  if (hit) return json(req, 200, { recipe: hit.response, usage: null, cached: true });

  // import_url: pendiente (SSRF-guard + JSON-LD). Ver ssrf.ts.
  if (input.mode === 'import_url') return json(req, 501, { error: 'not_implemented', detail: 'import_url pendiente (ssrf.ts + extract-jsonld.ts)' });

  // Sin clave de IA: no se consume cuota
  if (!Deno.env.get('ANTHROPIC_API_KEY')) return json(req, 503, { error: 'ai_not_configured' });

  // 4. Cuota atómica diaria + tope mensual global
  const today = new Date().toISOString().slice(0, 10);
  const { data: quota, error: qErr } = await admin.rpc('consume_ai_quota', { p_user: userId, p_day: today, p_daily_max: DAILY_MAX, p_monthly_max: MONTHLY_MAX });
  if (qErr) { console.error('quota_error', qErr.code); return json(req, 500, { error: 'internal' }); }
  if (!quota.allowed) return json(req, 429, { error: quota.reason === 'monthly_limit' ? 'monthly_limit' : 'daily_limit', resets_at: nextMidnightUtc() });

  // 5-7. Claude con salida estructurada + validación
  try {
    const result = await callClaude({ mode: input.mode, input, profile: { locale, goals: profile?.active_goals ?? [] } });
    const recipe = RecipeDraft.parse({ ...result.recipe, status: 'ai_draft' });
    await admin.from('ai_cache').upsert({ key, user_id: userId, response: recipe, created_at: new Date().toISOString() });
    await admin.rpc('record_ai_usage', { p_user: userId, p_day: today, p_input: result.inputTokens, p_output: result.outputTokens, p_cost: result.costUsd });
    // Log solo de metadatos, nunca el texto del usuario
    console.log(JSON.stringify({ evt: 'ai_call', mode: input.mode, in: result.inputTokens, out: result.outputTokens }));
    return json(req, 200, { recipe, usage: { remaining_today: quota.remaining }, cached: false });
  } catch (e) {
    await admin.rpc('refund_ai_quota', { p_user: userId, p_day: today });
    if (e instanceof NotConfiguredError) return json(req, 503, { error: 'ai_not_configured' });
    console.error('model_error', e instanceof Error ? e.name : 'unknown');
    return json(req, 502, { error: 'model_failed' });
  }
});
