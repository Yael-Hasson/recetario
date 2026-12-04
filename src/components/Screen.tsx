import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_WIDTH, space, useColors } from '@/theme';

type Props = {
  children: ReactNode;
  scroll?: boolean;
  /** Contenido fijo debajo (zona del pulgar), fuera del scroll. */
  footer?: ReactNode;
  /** Contenido fijo arriba, fuera del scroll. */
  header?: ReactNode;
  topInset?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Contenedor de pantalla: fondo, safe area y columna centrada de 720 px máx. */
export function Screen({ children, scroll = true, footer, header, topInset = true, contentStyle }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: topInset ? insets.top : 0 }]}>
      {header ? <View style={styles.column}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.column}>{children}</View>
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.column, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={[styles.column, styles.footer]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg },
  scrollContent: { paddingVertical: space.lg, flexGrow: 1 },
  footer: { paddingVertical: space.sm },
});
