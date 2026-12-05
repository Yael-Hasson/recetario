import type { TKey } from '@/i18n';

type ErrLike = { message?: unknown; code?: unknown; status?: unknown; name?: unknown };

function parts(err: unknown): { msg: string; code: string; status: number | null; name: string } {
  const e = (typeof err === 'object' && err !== null ? err : {}) as ErrLike;
  return {
    msg: (typeof e.message === 'string' ? e.message : String(err ?? '')).toLowerCase(),
    code: typeof e.code === 'string' ? e.code.toLowerCase() : '',
    status: typeof e.status === 'number' ? e.status : null,
    name: typeof e.name === 'string' ? e.name : '',
  };
}

/** Fallo de red / sin conexión (fetch, Supabase AuthRetryableFetchError). */
export function isNetworkError(err: unknown): boolean {
  const { msg, name, status } = parts(err);
  return (
    name === 'AuthRetryableFetchError' ||
    status === 0 ||
    /failed to fetch|network request failed|networkerror|load failed|network error|timeout|timed out/.test(msg)
  );
}

/** Traduce un error de inicio de sesión a una clave i18n en español. */
export function authErrorKey(err: unknown): TKey {
  const { msg, code, status } = parts(err);
  if (isNetworkError(err)) return 'error.offline';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || status === 429 || /rate limit|too many/.test(msg))
    return 'auth.error.rateLimit';
  if (code === 'otp_disabled' || code === 'signup_disabled' || /signups? not allowed|user not found/.test(msg))
    return 'auth.error.noAccount';
  if (code === 'otp_expired' || /expired|invalid|token/.test(msg)) return 'auth.error.invalidCode';
  if (code === 'validation_failed' || /email/.test(msg)) return 'auth.error.invalidEmail';
  return 'auth.error.generic';
}

/** Clave i18n para errores de datos (lectura/escritura). */
export function dataErrorKey(err: unknown): TKey {
  return isNetworkError(err) ? 'error.offline' : 'error.generic';
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/** Deja solo dígitos (los códigos se pegan con espacios o guiones). */
export function normalizeOtp(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}

export function isCompleteOtp(input: string): boolean {
  return normalizeOtp(input).length === 6;
}
