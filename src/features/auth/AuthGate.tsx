import { useEffect, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { InfoBanner, Screen, SkeletonList } from '@/components';
import { DataProvider } from '@/features/data/DataProvider';
import { t } from '@/i18n';
import { useAuth } from './AuthProvider';
import { LoginScreen } from './LoginScreen';

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  return online;
}

/**
 * Ruta protegida: con Supabase configurado exige sesión; si no, modo local.
 * Los datos se montan por usuario (la clave reinicia el estado al cambiar de cuenta).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { enabled, loading, session } = useAuth();
  const online = useOnline();

  if (!enabled) return <DataProvider>{children}</DataProvider>;
  if (loading) {
    return (
      <Screen>
        <SkeletonList />
      </Screen>
    );
  }
  if (!session) return <LoginScreen />;
  return (
    <DataProvider key={session.user.id}>
      {online ? null : (
        <View accessibilityLiveRegion="polite">
          <InfoBanner message={t('error.offline')} icon="cloud-offline" />
        </View>
      )}
      {children}
    </DataProvider>
  );
}
