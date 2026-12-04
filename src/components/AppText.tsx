import { Text, type TextProps, type TextStyle } from 'react-native';
import { useColors } from '@/theme';

export type TextVariant = 'title' | 'cardTitle' | 'body' | 'bodyStrong' | 'secondary';

const STYLES: Record<TextVariant, TextStyle> = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  cardTitle: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 26, fontWeight: '400' },
  bodyStrong: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  secondary: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
};

type Props = TextProps & { variant?: TextVariant; muted?: boolean; color?: string };

export function AppText({ variant = 'body', muted, color, style, ...rest }: Props) {
  const c = useColors();
  return <Text {...rest} style={[STYLES[variant], { color: color ?? (muted ? c.textMuted : c.text) }, style]} />;
}
