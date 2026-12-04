import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { AppText } from './AppText';

type Props = TextInputProps & { label?: string; error?: string };

/** Campo con etiqueta visible arriba (nunca solo placeholder). */
export function TextField({ label, error, style, multiline, ...rest }: Props) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="secondary" muted style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        multiline={multiline}
        {...rest}
        style={[
          styles.input,
          {
            color: c.text,
            backgroundColor: c.surface,
            borderColor: error ? c.danger : c.borderStrong,
          },
          multiline && styles.multiline,
          style,
        ]}
      />
      {error ? (
        <AppText variant="secondary" color={c.danger} style={styles.error} accessibilityLiveRegion="polite">
          {`⚠ ${error}`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: space.md },
  label: { marginBottom: 4 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 17,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  error: { marginTop: 4 },
});
