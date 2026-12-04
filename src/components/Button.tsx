import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { radius, useColors } from '@/theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'text' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  height?: number;
  pill?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  height = 56,
  pill = true,
  accessibilityLabel,
  style,
}: Props) {
  const c = useColors();
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { minHeight: height, borderRadius: pill ? radius.pill : radius.card },
        variant === 'primary' && { backgroundColor: pressed ? c.primaryPressed : c.primary },
        variant === 'secondary' && {
          borderWidth: 2,
          borderColor: pressed ? c.primaryPressed : c.primary,
          backgroundColor: 'transparent',
        },
        variant === 'danger' && { backgroundColor: c.danger },
        variant === 'text' && { backgroundColor: pressed ? c.surface2 : 'transparent' },
        isDisabled && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? c.onPrimary : c.primary} style={styles.spinner} />
      ) : null}
      <AppText
        variant="bodyStrong"
        color={variant === 'primary' || variant === 'danger' ? c.onPrimary : c.primary}
        style={styles.label}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  spinner: { marginRight: 8 },
  label: { textAlign: 'center' },
});
