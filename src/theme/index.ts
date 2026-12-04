import { useColorScheme } from 'react-native';

const light = {
  bg: '#FBF7F2',
  surface: '#FFFFFF',
  surface2: '#F1EAE0',
  border: '#D9CFC1',
  borderStrong: '#8C7F70',
  text: '#1F1A16',
  textMuted: '#5C5249',
  primary: '#B4361B',
  primaryPressed: '#8E2A14',
  onPrimary: '#FFFFFF',
  success: '#1E6B3A',
  warning: '#8A5A00',
  warningBg: '#FFF1CC',
  danger: '#B3261E',
  focus: '#0A5BD8',
  overlay: 'rgba(0,0,0,0.45)',
};

const dark: typeof light = {
  bg: '#14110F',
  surface: '#1F1B18',
  surface2: '#2A2521',
  border: '#3D3630',
  borderStrong: '#A39686',
  text: '#F5EFE8',
  textMuted: '#C2B8AC',
  primary: '#FF8A65',
  primaryPressed: '#FFA98F',
  onPrimary: '#14110F',
  success: '#6FD08C',
  warning: '#F2C46D',
  warningBg: '#3A2E10',
  danger: '#FF8F86',
  focus: '#7FB0FF',
  overlay: 'rgba(0,0,0,0.65)',
};

export type Colors = { [K in keyof typeof light]: string };

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { card: 12, pill: 999, sheet: 16 } as const;
export const MAX_WIDTH = 720;
