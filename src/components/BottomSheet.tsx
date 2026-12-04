import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { MAX_WIDTH, radius, space, useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Altura máxima como fracción de la pantalla. */
  closeLabel?: string;
};

/** Hoja inferior: sustituye a los modales centrados (se alcanza con el pulgar). */
export function BottomSheet({ visible, onClose, title, children, closeLabel }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal>
      <View style={[styles.backdrop, { backgroundColor: c.overlay }]}>
        <Pressable
          style={styles.flex}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <View
          aria-modal
          style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + space.md }]}
        >
          {title ? (
            <AppText variant="cardTitle" accessibilityRole="header" style={styles.title}>
              {title}
            </AppText>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
            {children}
          </ScrollView>
          <Button label={closeLabel ?? t('common.close')} variant="text" onPress={onClose} style={styles.close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    maxHeight: '85%',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  },
  title: { marginBottom: space.md },
  scroll: { flexGrow: 0 },
  close: { marginTop: space.sm },
});
