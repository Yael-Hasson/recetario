import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { AppText, Button, ErrorBanner, InfoBanner, Screen, TextField } from '@/components';
import { t } from '@/i18n';
import { authErrorKey, isCompleteOtp, isValidEmail, normalizeOtp } from '@/features/supabase/errors';
import { space } from '@/theme';
import { useAuth } from './AuthProvider';

/** Magic link por email. El campo de código de 6 dígitos sigue implementado; para recuperarlo pon SHOW_CODE_INPUT = true. */
const SHOW_CODE_INPUT = false;

export function LoginScreen() {
  const { sendLink, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!isValidEmail(email)) return setError(t('auth.error.invalidEmail'));
    setBusy(true);
    setError(null);
    try {
      await sendLink(email);
      setSent(true);
    } catch (e) {
      setError(t(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyCode(email, normalizeOtp(code));
    } catch (e) {
      setError(t(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('auth.title')}
      </AppText>
      <AppText muted style={styles.gap}>
        {t('auth.subtitle')}
      </AppText>
      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        editable={!busy}
        onSubmitEditing={() => void send()}
      />
      <Button
        label={sent ? t('auth.resend') : t('auth.send')}
        variant={sent ? 'secondary' : 'primary'}
        disabled={busy || email.trim() === ''}
        onPress={() => void send()}
      />
      {sent ? <InfoBanner message={t('auth.sent', { email: email.trim() })} icon="mail" /> : null}
      {sent && SHOW_CODE_INPUT ? (
        <>
          <TextField
            label={t('auth.code')}
            value={code}
            onChangeText={(v) => setCode(normalizeOtp(v))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            editable={!busy}
            onSubmitEditing={() => isCompleteOtp(code) && void verify()}
          />
          <Button label={t('auth.verify')} disabled={busy || !isCompleteOtp(code)} onPress={() => void verify()} />
        </>
      ) : null}
      {error ? <ErrorBanner message={error} /> : null}
      <AppText variant="secondary" muted style={styles.gap}>
        {t('auth.noSignup')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ gap: { marginVertical: space.md } });
