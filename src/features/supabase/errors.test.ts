import { describe, expect, it } from 'vitest';
import { authErrorKey, isCompleteOtp, isNetworkError, isValidEmail, normalizeOtp } from './errors';

describe('errores de Supabase', () => {
  it('detecta fallos de red', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkError({ name: 'AuthRetryableFetchError', message: 'x' })).toBe(true);
    expect(isNetworkError({ message: 'duplicate key' })).toBe(false);
  });
  it('traduce errores de login', () => {
    expect(authErrorKey(new TypeError('Failed to fetch'))).toBe('error.offline');
    expect(authErrorKey({ code: 'over_email_send_rate_limit', status: 429, message: 'x' })).toBe('auth.error.rateLimit');
    expect(authErrorKey({ message: 'Signups not allowed for otp' })).toBe('auth.error.noAccount');
    expect(authErrorKey({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe('auth.error.invalidCode');
    expect(authErrorKey({ message: 'algo raro' })).toBe('auth.error.generic');
  });
  it('valida email y código', () => {
    expect(isValidEmail(' a@b.co ')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
    expect(normalizeOtp('123 456-78')).toBe('123456');
    expect(isCompleteOtp('12345')).toBe(false);
    expect(isCompleteOtp('123 456')).toBe(true);
  });
});
