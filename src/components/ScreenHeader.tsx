import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '@/i18n';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

type Props = {
  title?: string;
  right?: ReactNode;
  /** Sustituye la acción de volver (p. ej. confirmar descarte). */
  onBack?: () => void;
  backIcon?: 'arrow-back' | 'close';
};

export function ScreenHeader({ title, right, onBack, backIcon = 'arrow-back' }: Props) {
  const router = useRouter();
  const goBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={styles.row}>
      <IconButton icon={backIcon} label={backIcon === 'close' ? t('common.close') : t('common.back')} onPress={goBack} />
      <View style={styles.title}>
        {title ? (
          <AppText variant="bodyStrong" numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
        ) : null}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, marginLeft: -12, marginRight: -12 },
  title: { flex: 1, paddingHorizontal: 8 },
  right: { flexDirection: 'row' },
});
